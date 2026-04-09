import { isExchangeAddress } from "./exchanges";

export interface AccountKey {
  pubkey: string;
  signer: boolean;
  writable: boolean;
}

export interface TokenBalance {
  accountIndex: number;
  mint: string;
  owner: string;
  uiTokenAmount: { uiAmount: number | null };
}

export interface TransactionMeta {
  preBalances: number[];
  postBalances: number[];
  preTokenBalances?: TokenBalance[];
  postTokenBalances?: TokenBalance[];
}

export interface TransactionDetail {
  meta: TransactionMeta;
  transaction: {
    message: {
      accountKeys: AccountKey[];
    };
  };
}

export interface SignatureInfo {
  signature: string;
  blockTime: number;
}

export interface AnalysisResult {
  buyers: string[];
  // buyer → ordered chain of funders [level1, level2, ..., level5]
  chainMap: Record<string, string[]>;
  // shared address → list of buyers that have it in their chain
  clusters: Record<string, string[]>;
  // holder → raw token amount
  holderAmounts: Record<string, number>;
  // raw total supply of the token
  totalSupply: number;
  totalBuyers: number;
  clusteredCount: number;
  errors: string[];
  partial: boolean; // true if analysis was stopped before completion
}

async function heliusRpc(
  apiKey: string,
  method: string,
  params: unknown[]
): Promise<unknown> {
  const url = `https://mainnet.helius-rpc.com/?api-key=${apiKey}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!response.ok) throw new Error(`RPC error: ${response.statusText}`);
  const data = await response.json();
  if (data.error) throw new Error(`RPC error: ${data.error.message}`);
  return data.result;
}

/**
 * Fetch current holders of a token using the Helius DAS getTokenAccounts API.
 * Paginates through results until maxWallets unique owner addresses are collected.
 */
export interface HolderInfo {
  owner: string;
  amount: number; // raw token amount
}

export async function getTokenHolders(
  apiKey: string,
  mint: string,
  maxWallets: number
): Promise<HolderInfo[]> {
  const seen = new Set<string>();
  const holders: HolderInfo[] = [];
  let page = 1;

  while (holders.length < maxWallets) {
    const url = `https://mainnet.helius-rpc.com/?api-key=${apiKey}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTokenAccounts",
        params: { mint, limit: 1000, page },
      }),
    });
    if (!response.ok) throw new Error(`Holders fetch error: ${response.statusText}`);
    const data = await response.json();
    if (data.error) throw new Error(`API error: ${data.error.message}`);

    const accounts: Array<{ owner: string; amount: number }> =
      data?.result?.token_accounts ?? [];

    if (accounts.length === 0) break;

    for (const acc of accounts) {
      if (acc.amount > 0 && acc.owner && acc.owner.length > 30 && !seen.has(acc.owner)) {
        seen.add(acc.owner);
        holders.push({ owner: acc.owner, amount: acc.amount });
        if (holders.length >= maxWallets) break;
      }
    }

    if (accounts.length < 1000) break;
    page++;
    await new Promise((r) => setTimeout(r, 100));
  }

  return holders;
}

export async function getTokenSupply(apiKey: string, mint: string): Promise<number> {
  const result = await heliusRpc(apiKey, "getTokenSupply", [mint]) as {
    value: { amount: string };
  };
  return Number(result?.value?.amount ?? 0);
}

export async function getSignaturesForAddress(
  apiKey: string,
  wallet: string,
  limit = 20
): Promise<SignatureInfo[]> {
  const result = await heliusRpc(apiKey, "getSignaturesForAddress", [
    wallet,
    { limit, commitment: "confirmed" },
  ]);
  return (result as SignatureInfo[]) || [];
}

export async function getTransactionDetail(
  apiKey: string,
  signature: string
): Promise<TransactionDetail | null> {
  const result = await heliusRpc(apiKey, "getTransaction", [
    signature,
    { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
  ]);
  return (result as TransactionDetail) || null;
}

/**
 * Paginate backwards through a wallet's history to find the very oldest signature.
 * Solana RPC returns signatures newest-first; we page through until the last page.
 */
async function getOldestSignature(
  apiKey: string,
  wallet: string
): Promise<string | null> {
  let before: string | undefined = undefined;
  let oldestSig: string | null = null;

  for (let page = 0; page < 2; page++) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const opts: Record<string, any> = { limit: 1000, commitment: "confirmed" };
    if (before) opts.before = before;

    const sigs = (await heliusRpc(apiKey, "getSignaturesForAddress", [
      wallet,
      opts,
    ])) as SignatureInfo[];

    if (!sigs || sigs.length === 0) break;

    oldestSig = sigs[sigs.length - 1]?.signature ?? null;

    // If we got fewer than 1000 results this is the last page — we have the oldest tx
    if (sigs.length < 1000) break;

    // Otherwise paginate further back
    before = oldestSig ?? undefined;
    await new Promise((r) => setTimeout(r, 50));
  }

  return oldestSig;
}

/**
 * Find the wallet that funded `wallet` for the very first time (oldest tx).
 *
 * Case 1 — SOL transfer: wallet received SOL (delta > 0) → funder is accountKeys[0].
 * Case 2 — Token activation: wallet received 0 SOL but appears as the owner of a
 *   token account whose balance increased → the fee payer (accountKeys[0]) is the
 *   entity that activated the wallet and is considered the funder.
 */
export async function findFirstFunder(
  apiKey: string,
  wallet: string
): Promise<string | null> {
  try {
    const sig = await getOldestSignature(apiKey, wallet);
    if (!sig) return null;

    const tx = await getTransactionDetail(apiKey, sig);
    if (!tx) return null;

    const meta = tx.meta || {};
    const preBalances = meta.preBalances || [];
    const postBalances = meta.postBalances || [];
    const accountKeys = tx.transaction?.message?.accountKeys || [];

    const getAddr = (acc: AccountKey | string): string =>
      typeof acc === "object" ? acc.pubkey : String(acc);

    const feePayer = accountKeys.length > 0 ? getAddr(accountKeys[0]) : null;

    // ── Case 1: wallet received SOL directly ────────────────────────────────
    for (let i = 0; i < accountKeys.length; i++) {
      const addr = getAddr(accountKeys[i]);
      if (addr === wallet && i < preBalances.length) {
        const delta = postBalances[i] - preBalances[i];
        if (delta > 0 && feePayer && feePayer !== wallet) {
          return feePayer;
        }
      }
    }

    // ── Case 2: wallet activated via token transfer ──────────────────────────
    // Check if the wallet is the owner of a token account that received tokens
    // for the first time in this transaction (preBalance null/0 → postBalance > 0).
    const preTokenBalances: TokenBalance[] = meta.preTokenBalances ?? [];
    const postTokenBalances: TokenBalance[] = meta.postTokenBalances ?? [];

    for (const post of postTokenBalances) {
      if (post.owner !== wallet) continue;
      const postAmount = post.uiTokenAmount?.uiAmount ?? 0;
      if (postAmount <= 0) continue;

      // Find the matching pre-balance entry (same accountIndex)
      const pre = preTokenBalances.find(
        (p) => p.accountIndex === post.accountIndex
      );
      const preAmount = pre?.uiTokenAmount?.uiAmount ?? 0;

      // Balance increased → wallet received tokens for the first time
      if (postAmount > preAmount && feePayer && feePayer !== wallet) {
        return feePayer;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Build a funding chain up to `maxDepth` levels for a wallet.
 * Returns an ordered array: [direct_funder, funder_of_funder, ...]
 * Stops early if a null is returned or a cycle is detected.
 */
export async function buildFundingChain(
  apiKey: string,
  wallet: string,
  maxDepth = 3
): Promise<string[]> {
  const chain: string[] = [];
  const seen = new Set<string>([wallet]);
  let current = wallet;

  for (let depth = 0; depth < maxDepth; depth++) {
    let funder: string | null = null;
    try {
      funder = await findFirstFunder(apiKey, current);
      // If null (possible rate-limit / transient error), retry once after a pause
      if (funder === null) {
        await new Promise((r) => setTimeout(r, 600));
        funder = await findFirstFunder(apiKey, current);
      }
    } catch {
      break;
    }

    if (!funder || seen.has(funder)) break;

    chain.push(funder);
    seen.add(funder);

    // Stop the chain here if we've reached a known exchange — no need to go further
    if (isExchangeAddress(funder)) break;

    current = funder;

    // Small delay to respect rate limits at each hop
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  return chain;
}

export type ProgressCallback = (pct: number, message: string) => void;

export class AnalysisCancelledError extends Error {
  constructor() {
    super("Analysis cancelled");
    this.name = "AnalysisCancelledError";
  }
}

export async function analyseToken(
  apiKey: string,
  tokenMint: string,
  maxWallets: number,
  onProgress: ProgressCallback,
  signal?: AbortSignal
): Promise<AnalysisResult> {
  function checkCancelled() {
    if (signal?.aborted) throw new AnalysisCancelledError();
  }
  const result: AnalysisResult = {
    buyers: [],
    chainMap: {},
    clusters: {},
    holderAmounts: {},
    totalSupply: 0,
    totalBuyers: 0,
    clusteredCount: 0,
    errors: [],
    partial: false,
  };

  checkCancelled();
  onProgress(0, "Fetching current token holders...");

  let holderInfos: HolderInfo[] = [];
  try {
    [holderInfos, result.totalSupply] = await Promise.all([
      getTokenHolders(apiKey, tokenMint, maxWallets),
      getTokenSupply(apiKey, tokenMint),
    ]);
  } catch {
    result.errors.push(
      "Failed to fetch holders. Check your API key and token address."
    );
    return result;
  }

  if (holderInfos.length === 0) {
    result.errors.push(
      "No holders found. Verify the token address and API key."
    );
    return result;
  }

  // Store amounts and extract address list
  for (const h of holderInfos) {
    result.holderAmounts[h.owner] = h.amount;
  }
  const holders = holderInfos.map((h) => h.owner);

  onProgress(10, `Found ${holders.length} holders. Building funding chains...`);

  result.buyers = holders;
  result.totalBuyers = holders.length;

  // ── Build funding chains (up to 5 levels) for each buyer ──────────────
  const chainMap: Record<string, string[]> = {};

  let cancelled = false;
  let completed = 0;
  const CONCURRENCY = 5;

  const processWallet = async (wallet: string): Promise<void> => {
    if (signal?.aborted) { cancelled = true; return; }
    try {
      const chain = await buildFundingChain(apiKey, wallet, 3);
      chainMap[wallet] = chain;
    } catch {
      chainMap[wallet] = [];
    }
    completed++;
    const pct = 10 + Math.floor((completed / holders.length) * 78);
    onProgress(pct, `Analyzed ${completed}/${holders.length} wallets…`);
  };

  for (let i = 0; i < holders.length; i += CONCURRENCY) {
    if (signal?.aborted) { cancelled = true; break; }
    const batch = holders.slice(i, i + CONCURRENCY);
    await Promise.all(batch.map(processWallet));
  }

  // ── Retry pass: re-attempt wallets with no funder found ───────────────
  // A second attempt with a longer initial delay helps recover from transient
  // rate-limit errors that may have caused false "Not identified" results.
  if (!cancelled) {
    const unidentified = Object.keys(chainMap).filter((w) => chainMap[w].length === 0);
    if (unidentified.length > 0) {
      onProgress(88, `Retrying ${unidentified.length} unidentified wallet(s)…`);
      // Wait before the retry batch to let the API recover
      await new Promise((r) => setTimeout(r, 800));
      let retryDone = 0;
      for (let i = 0; i < unidentified.length; i += CONCURRENCY) {
        if (signal?.aborted) { cancelled = true; break; }
        const batch = unidentified.slice(i, i + CONCURRENCY);
        await Promise.all(
          batch.map(async (w) => {
            try {
              const chain = await buildFundingChain(apiKey, w, 3);
              if (chain.length > 0) chainMap[w] = chain;
            } catch { /* keep empty */ }
            retryDone++;
            onProgress(
              88 + Math.floor((retryDone / unidentified.length) * 2),
              `Retry: ${retryDone}/${unidentified.length} wallets…`
            );
          })
        );
        // Small pause between retry batches
        if (i + CONCURRENCY < unidentified.length) {
          await new Promise((r) => setTimeout(r, 300));
        }
      }
    }
  }

  result.chainMap = chainMap;
  result.totalBuyers = Object.keys(chainMap).length;
  result.buyers = Object.keys(chainMap);

  result.partial = cancelled;

  if (cancelled) {
    onProgress(90, "Stopped — computing partial results…");
  } else {
    onProgress(90, "Detecting shared addresses across chains...");
  }

  // ── Cluster: for each group of buyers, keep only the deepest shared address ──
  // address → { buyers who have it, cumulative depth index }
  // Known exchange addresses are excluded — they fund thousands of unrelated
  // wallets and must never be treated as suspicious cluster mothers.
  const addressToBuyers: Record<string, string[]> = {};
  const addressCumDepth: Record<string, number> = {};

  for (const [buyer, chain] of Object.entries(chainMap)) {
    for (let lvl = 0; lvl < chain.length; lvl++) {
      const addr = chain[lvl];
      // Skip known exchange addresses — not suspicious
      if (isExchangeAddress(addr)) continue;
      if (!addressToBuyers[addr]) {
        addressToBuyers[addr] = [];
        addressCumDepth[addr] = 0;
      }
      addressToBuyers[addr].push(buyer);
      addressCumDepth[addr] += lvl; // deeper level = higher index
    }
  }

  // For each unique set of buyers, keep only the shared address with the
  // lowest average depth (= the closest/most direct common funder).
  const buyerKeyBest: Record<
    string,
    { addr: string; buyers: string[]; avgDepth: number }
  > = {};

  for (const [addr, buyers] of Object.entries(addressToBuyers)) {
    if (buyers.length < 2) continue;
    const sorted = [...buyers].sort();
    const key = sorted.join("|");
    const avgDepth = addressCumDepth[addr] / buyers.length;
    if (!buyerKeyBest[key] || avgDepth < buyerKeyBest[key].avgDepth) {
      buyerKeyBest[key] = { addr, buyers: sorted, avgDepth };
    }
  }

  const suspiciousClusters: Record<string, string[]> = {};
  for (const { addr, buyers } of Object.values(buyerKeyBest)) {
    suspiciousClusters[addr] = buyers;
  }

  result.clusters = suspiciousClusters;

  // Unique buyers that appear in at least one cluster
  const clusteredWallets = new Set<string>();
  for (const buyerList of Object.values(suspiciousClusters)) {
    buyerList.forEach((w) => clusteredWallets.add(w));
  }

  result.clusteredCount = clusteredWallets.size;

  onProgress(100, "Analysis complete!");

  return result;
}
