import { useState, useCallback, useRef } from "react";
import { analyseToken, AnalysisCancelledError, AnalysisResult } from "@/lib/helius";
import { getExchangeName } from "@/lib/exchanges";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Download, Loader2, Search, ShieldAlert, ArrowRight, Square, Building2 } from "lucide-react";
import { SiSolana } from "react-icons/si";

function SolscanLink({ addr, className = "" }: { addr: string; className?: string }) {
  return (
    <a
      href={`https://solscan.io/account/${addr}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`hover:underline hover:opacity-80 transition-opacity cursor-pointer ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {addr}
    </a>
  );
}

/** Renders an address with an optional exchange badge prefix if it's a known CEX */
function AddressWithLabel({ addr, className = "" }: { addr: string; className?: string }) {
  const exchangeName = getExchangeName(addr);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {exchangeName && (
        <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-violet-400 whitespace-nowrap">
          <Building2 size={9} />
          {exchangeName}
        </span>
      )}
      <SolscanLink addr={addr} className={className} />
    </span>
  );
}

interface MetricCardProps {
  value: string | number;
  label: string;
  valueClass?: string;
}
function MetricCard({ value, label, valueClass }: MetricCardProps) {
  return (
    <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 text-center">
      <div className={`font-mono text-3xl font-bold leading-tight ${valueClass ?? "text-foreground"}`}>{value}</div>
      <div className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
    </div>
  );
}

interface ClusterRowProps {
  sharedAddr: string;
  wallets: string[];
  totalBuyers: number;
  chainMap: Record<string, string[]>;
  holderAmounts: Record<string, number>;
  totalSupply: number;
}
function ClusterRow({ sharedAddr, wallets, totalBuyers, chainMap, holderAmounts, totalSupply }: ClusterRowProps) {
  const [expanded, setExpanded] = useState(false);
  const pct = Math.round((wallets.length / totalBuyers) * 1000) / 10;
  const isDanger = pct >= 20;
  const isWarning = pct >= 10 && pct < 20;

  function holdingPct(wallet: string): string {
    if (!totalSupply) return "";
    const amount = holderAmounts[wallet] ?? 0;
    const p = (amount / totalSupply) * 100;
    return p < 0.01 ? "<0.01%" : `${p.toFixed(2)}%`;
  }

  return (
    <div
      className={`rounded-r-xl border-l-[3px] bg-[hsl(var(--card))] px-4 py-3 mb-2 ${
        isDanger ? "border-l-red-400" : isWarning ? "border-l-yellow-400" : "border-l-blue-500"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Shared Address</span>
          <code className="font-mono text-xs text-blue-400 break-all"><AddressWithLabel addr={sharedAddr} /></code>
        </div>
        <div className="flex items-center gap-3">
          <span className={`font-mono text-sm font-bold ${isDanger ? "text-red-400" : isWarning ? "text-yellow-400" : "text-blue-400"}`}>
            {wallets.length} wallets · {pct}%
          </span>
          <button
            data-testid={`cluster-expand-${sharedAddr.slice(0, 8)}`}
            onClick={() => setExpanded(!expanded)}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2">
          {wallets.map((wallet) => {
            const chain = chainMap[wallet] ?? [];
            const sharedIdx = chain.indexOf(sharedAddr);
            return (
              <div key={wallet} className="rounded-lg bg-[hsl(var(--muted))] px-3 py-2">
                <div className="flex flex-wrap items-center gap-1 font-mono text-[11px]">
                  {/* Buyer */}
                  <span className="text-foreground font-bold break-all"><AddressWithLabel addr={wallet} /></span>
                  {holdingPct(wallet) && (
                    <span className="ml-1 rounded-full bg-blue-500/15 border border-blue-500/30 px-1.5 py-0.5 text-[10px] font-mono text-blue-400 whitespace-nowrap">
                      {holdingPct(wallet)}
                    </span>
                  )}
                  {/* Chain up to shared address */}
                  {chain.slice(0, sharedIdx + 1).map((addr, i) => (
                    <span key={addr} className="flex items-center gap-1">
                      <ArrowRight size={10} className="text-muted-foreground" />
                      <span className={`break-all ${addr === sharedAddr ? "text-yellow-400 font-bold" : "text-muted-foreground"}`}>
                        Funder {i + 1}: <AddressWithLabel addr={addr} />
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Detector() {
  const [apiKey, setApiKey] = useState("");
  const [tokenMint, setTokenMint] = useState("");
  const [maxWallets, setMaxWallets] = useState(1000);
  const [maxWalletsInput, setMaxWalletsInput] = useState("1000");
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [showHelp, setShowHelp] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const handleAnalyse = useCallback(async () => {
    if (!apiKey.trim()) {
      setErrors(["Please enter your Helius API key."]);
      return;
    }
    if (!tokenMint.trim() || tokenMint.trim().length < 30) {
      setErrors(["Token address appears to be invalid (too short)."]);
      return;
    }

    setErrors([]);
    setResult(null);
    setLoading(true);
    setProgress(0);
    setProgressMsg("Starting...");

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const data = await analyseToken(
        apiKey.trim(),
        tokenMint.trim(),
        maxWallets,
        (pct, msg) => {
          setProgress(pct);
          setProgressMsg(msg);
        },
        controller.signal
      );
      if (data.errors.length > 0) {
        setErrors(data.errors);
      } else {
        setResult(data);
      }
    } catch (e: unknown) {
      if (e instanceof AnalysisCancelledError) {
        setProgressMsg("Analysis stopped.");
        setProgress(0);
      } else {
        setErrors([e instanceof Error ? e.message : "An unexpected error occurred."]);
      }
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  }, [apiKey, tokenMint, maxWallets]);

  const handleDownloadCsv = useCallback(() => {
    if (!result) return;
    const rows = Object.entries(result.chainMap).map(([wallet, chain]) => {
      const inCluster = Object.values(result.clusters).some((ws) => ws.includes(wallet));
      const sharedAddrs = Object.entries(result.clusters)
        .filter(([, ws]) => ws.includes(wallet))
        .map(([addr]) => addr)
        .join("|");
      return [
        wallet,
        chain[0] ?? "Not identified",
        chain.join(" > ") || "—",
        inCluster ? "Yes" : "No",
        sharedAddrs || "—",
      ];
    });

    const csv = [
      ["Holder Wallet", "Direct Funder (F1)", "Full Chain", "In Cluster", "Shared Address(es)"],
      ...rows,
    ]
      .map((r) => r.map((c) => `"${c}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rugpull_${tokenMint.slice(0, 8)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [result, tokenMint]);

  const sortedClusters = result
    ? Object.entries(result.clusters).sort((a, b) => b[1].length - a[1].length)
    : [];

  return (
    <div className="min-h-screen bg-[hsl(var(--background))] text-[hsl(var(--foreground))]">
      <div className="mx-auto max-w-5xl px-4 py-10">

        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-2">
            <SiSolana className="text-blue-400 text-sm" />
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-blue-400">
              Solana On-Chain Intelligence
            </span>
          </div>
          <h1 className="font-mono text-3xl font-bold text-foreground leading-tight">
            Rug Pull Detector
          </h1>
          <p className="mt-2 text-sm text-muted-foreground max-w-xl">
            For each current holder wallet, traces up to 4 levels of funding history and detects any address shared between multiple holders — the fingerprint of coordinated manipulation.
          </p>
        </div>

        {/* Form */}
        <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6 mb-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium uppercase tracking-widest text-muted-foreground" htmlFor="api-key">
                Helius API Key
              </label>
              <input
                id="api-key"
                data-testid="input-api-key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Get free at helius.dev"
                className="rounded-lg border border-[hsl(var(--input))] bg-[hsl(var(--muted))] px-3 py-2 text-sm font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium uppercase tracking-widest text-muted-foreground" htmlFor="token-mint">
                Token Mint Address
              </label>
              <input
                id="token-mint"
                data-testid="input-token-mint"
                type="text"
                value={tokenMint}
                onChange={(e) => setTokenMint(e.target.value)}
                placeholder="EPjFWdd5AufqSSqeM2..."
                className="rounded-lg border border-[hsl(var(--input))] bg-[hsl(var(--muted))] px-3 py-2 text-sm font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium uppercase tracking-widest text-muted-foreground" htmlFor="max-wallets">
                Max Wallets Analyzed
              </label>
              <input
                id="max-wallets"
                data-testid="input-max-wallets"
                type="number"
                value={maxWalletsInput}
                onChange={(e) => setMaxWalletsInput(e.target.value)}
                onBlur={(e) => {
                  const n = Math.max(5, Math.min(1000, Number(e.target.value) || 1000));
                  setMaxWallets(n);
                  setMaxWalletsInput(String(n));
                }}
                min={5}
                max={1000}
                step={5}
                className="rounded-lg border border-[hsl(var(--input))] bg-[hsl(var(--muted))] px-3 py-2 text-sm font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              data-testid="button-analyse"
              onClick={handleAnalyse}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              {loading ? "Analyzing..." : "Analyze Token"}
            </button>

            {loading && (
              <button
                data-testid="button-stop"
                onClick={handleStop}
                className="flex items-center gap-2 rounded-lg border border-red-400/40 bg-red-400/10 hover:bg-red-400/20 px-4 py-2.5 text-sm font-semibold text-red-400 transition-colors"
              >
                <Square size={14} />
                Stop
              </button>
            )}

            <button
              data-testid="button-help-toggle"
              onClick={() => setShowHelp(!showHelp)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {showHelp ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              How to get started?
            </button>
          </div>

          {showHelp && (
            <div className="mt-4 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))] p-4 text-sm space-y-3">
              <div>
                <p className="font-semibold text-foreground mb-1">Helius API Key (free)</p>
                <p className="text-muted-foreground">Go to <a href="https://helius.dev" target="_blank" rel="noopener noreferrer" className="text-blue-400 underline">helius.dev</a> → Create account → Dashboard → API Keys → Create Key</p>
              </div>
              <div>
                <p className="font-semibold text-foreground mb-1">Token Mint Address</p>
                <p className="text-muted-foreground">Find it on <a href="https://birdeye.so" target="_blank" rel="noopener noreferrer" className="text-blue-400 underline">Birdeye</a> or <a href="https://dexscreener.com" target="_blank" rel="noopener noreferrer" className="text-blue-400 underline">Dexscreener</a> — it's the contract address of the token on Solana.</p>
              </div>
              <div>
                <p className="font-semibold text-foreground mb-1">How the detection works</p>
                <p className="text-muted-foreground">For each current holder wallet, the tool traces up to 4 levels of SOL funding (holder → funder → funder of funder → …). If the same address appears in multiple holders' chains, they are flagged as a cluster.</p>
                <p className="text-muted-foreground mt-1">The funder search looks through the first 2,000 signatures of each wallet's history. If the wallet's initial funding transaction is beyond that limit, it will be marked as "Not identified".</p>
                <p className="text-muted-foreground mt-1">Known centralized exchange addresses (Binance, Coinbase, OKX, MEXC, Kraken, Bybit, etc.) are automatically excluded from cluster detection.</p>
              </div>
            </div>
          )}
        </div>

        {/* Errors */}
        {errors.length > 0 && (
          <div className="mb-6 space-y-2">
            {errors.map((err, i) => (
              <div key={i} data-testid={`error-${i}`} className="flex items-start gap-2 rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-400">
                <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
                {err}
              </div>
            ))}
          </div>
        )}

        {/* Progress */}
        {loading && (
          <div className="mb-6 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-mono text-muted-foreground">{progressMsg}</span>
              <span className="text-sm font-mono text-blue-400">{progress}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[hsl(var(--muted))]">
              <div
                className="h-1.5 rounded-full bg-blue-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-6">
            {/* Partial analysis banner */}
            {result.partial && (
              <div className="flex items-center gap-2 rounded-xl border border-yellow-400/30 bg-yellow-400/10 px-4 py-3 text-sm text-yellow-400">
                <AlertTriangle size={15} className="flex-shrink-0" />
                Analyse arrêtée manuellement — résultats partiels sur {result.totalBuyers} holders analysés.
              </div>
            )}
            {/* Metrics */}
            <div className="grid grid-cols-3 gap-3">
              <MetricCard value={result.totalBuyers} label="Holder Wallets" />
              <MetricCard value={sortedClusters.length} label="Clusters Found" />
              <MetricCard value={result.clusteredCount} label="Grouped Wallets" />
            </div>

            {/* Clusters */}
            <div>
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[hsl(var(--border))]">
                <ShieldAlert size={14} className="text-blue-400" />
                <span className="font-mono text-xs uppercase tracking-widest text-blue-400">
                  Suspicious Wallet Clusters
                </span>
                {sortedClusters.length > 0 && (
                  <span className="text-xs text-muted-foreground ml-1">— click a cluster to see chains</span>
                )}
              </div>

              {sortedClusters.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-400" data-testid="no-clusters-message">
                  <CheckCircle2 size={16} />
                  No suspicious clusters detected among the analyzed wallets.
                </div>
              ) : (
                <div className="space-y-2">
                  {sortedClusters.map(([sharedAddr, wallets]) => (
                    <ClusterRow
                      key={sharedAddr}
                      sharedAddr={sharedAddr}
                      wallets={wallets}
                      totalBuyers={result.totalBuyers}
                      chainMap={result.chainMap}
                      holderAmounts={result.holderAmounts}
                      totalSupply={result.totalSupply}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Wallet Table */}
            <div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-[hsl(var(--border))]">
                <span className="font-mono text-xs uppercase tracking-widest text-blue-400">
                  Wallet Details & Funding Chains
                </span>
                <div className="flex items-center gap-2">
                  <button
                    data-testid="button-toggle-table"
                    onClick={() => setShowTable(!showTable)}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                  >
                    {showTable ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    {showTable ? "Hide" : "Show"} Table
                  </button>
                  <button
                    data-testid="button-download-csv"
                    onClick={handleDownloadCsv}
                    className="flex items-center gap-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Download size={12} />
                    Export CSV
                  </button>
                </div>
              </div>

              {showTable && (
                <div className="overflow-x-auto rounded-xl border border-[hsl(var(--border))]">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]">
                        <th className="px-4 py-3 text-left font-mono uppercase tracking-widest text-muted-foreground">Holder Wallet</th>
                        <th className="px-4 py-3 text-left font-mono uppercase tracking-widest text-muted-foreground">Funding Chain (Funder 1 → 4)</th>
                        <th className="px-4 py-3 text-left font-mono uppercase tracking-widest text-muted-foreground">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(result.chainMap).map(([wallet, chain], idx) => {
                        const inCluster = Object.values(result.clusters).some((ws) => ws.includes(wallet));
                        const sharedAddrs = new Set(
                          Object.entries(result.clusters)
                            .filter(([, ws]) => ws.includes(wallet))
                            .map(([addr]) => addr)
                        );
                        return (
                          <tr
                            key={wallet}
                            data-testid={`table-row-${idx}`}
                            className="border-b border-[hsl(var(--border))] last:border-0 bg-[hsl(var(--card))] hover:bg-[hsl(var(--accent))] transition-colors"
                          >
                            <td className="px-4 py-2.5 font-mono text-[11px] text-foreground break-all"><AddressWithLabel addr={wallet} /></td>
                            <td className="px-4 py-2.5">
                              {chain.length === 0 ? (
                                <span className="text-muted-foreground font-mono text-[11px]">Not identified</span>
                              ) : (
                                <div className="flex flex-wrap items-center gap-1">
                                  {chain.map((addr, i) => (
                                    <span key={addr} className="flex items-center gap-1">
                                      {i > 0 && <ArrowRight size={9} className="text-muted-foreground" />}
                                      <span
                                        className={`font-mono text-[11px] break-all ${
                                          sharedAddrs.has(addr) ? "text-yellow-400 font-bold" : "text-muted-foreground"
                                        }`}
                                      >
                                        Funder {i + 1}: <AddressWithLabel addr={addr} />
                                      </span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-2.5">
                              {inCluster ? (
                                <span className="rounded-full bg-red-400/10 border border-red-400/30 px-2 py-0.5 font-mono text-[10px] text-red-400">Suspicious</span>
                              ) : (
                                <span className="rounded-full bg-emerald-400/10 border border-emerald-400/30 px-2 py-0.5 font-mono text-[10px] text-emerald-400">Clean</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Disclaimer */}
            <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-4 py-3 text-xs text-muted-foreground">
              <span className="text-foreground font-semibold">Disclaimer:</span> This tool is an alert indicator, not proof of fraud. A cluster may exist for legitimate reasons (centralized exchange, official market maker). Always cross-reference with other signals before making decisions.
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-12 border-t border-[hsl(var(--border))] pt-4 text-center font-mono text-[11px] text-muted-foreground">
          On-chain data via Helius API · Solana Mainnet · Educational tool, not financial advice
        </div>
      </div>
    </div>
  );
}
