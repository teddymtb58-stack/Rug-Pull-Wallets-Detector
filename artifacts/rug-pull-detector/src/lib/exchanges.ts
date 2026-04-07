/**
 * Known centralized exchange (CEX) hot wallet addresses on Solana.
 * These addresses fund thousands of unrelated wallets and must NOT
 * be flagged as suspicious cluster "mother" addresses.
 *
 * To add a new exchange, append an entry to EXCHANGE_ADDRESSES below.
 */

export interface ExchangeInfo {
  name: string;
  address: string;
}

export const EXCHANGE_ADDRESSES: ExchangeInfo[] = [
  // ── Binance ──────────────────────────────────────────────────────────────
  { name: "Binance", address: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM" },
  { name: "Binance", address: "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvhA" },
  { name: "Binance", address: "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9" },
  { name: "Binance", address: "2ojv9BAiHUrvsm9gxDe7fJSzbNZSJcxZvf8dqmWGHG8" },
  { name: "Binance", address: "EhYXq3ANp5nAerUpbSgd7VK2RRcxK1zNuSQ755G5Mtxx" },
  { name: "Binance", address: "HVh6wHNBAsG3pq1Bj5oCzRjoWKVogEDHwUHkRz3ekFgt" },
  { name: "Binance", address: "GJRs4FwHtemZ5ZE9x3FNvJ8TMwitKTh21yxdRPqn7as9" },
  { name: "Binance", address: "AC5RDfQFmDS1deWZos921JfqscXdByf8BKHs5ACWjtW2" },
  { name: "OKX", address: "5VCwKtCXgCJ6kit5FybXjvriW3xELsFDhYrPSqtJNmcD" },
  { name: "Binance", address: "7DvHqHiK3CSSzWSP5TRoFYVgxHsz9yoMD7xnDv4VaAkE" },
  { name: "Binance", address: "GK2zqSssXLA2rwVZk347RYhh25pr5jgfo7jGYAjH37dQ" },

  // ── Coinbase ──────────────────────────────────────────────────────────────
  { name: "Coinbase", address: "H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS" },
  { name: "Coinbase", address: "GJRs4FwHtemZ5ZE9x3FNvJ8TMwitKTh21yxdRPqn7as" },
  { name: "Coinbase", address: "CoinbaseWalletBots11111111111111111111111111" },
  { name: "Coinbase", address: "pqx3fvvh6b1utj4r5jdxgp7jmvkgt8klmhzfnkje5w" },
  { name: "Coinbase", address: "2AQdpHJ2JpcEgPiATUXjQxA8QmafFegfQwSLWSprPicm" },
  { name: "Coinbase", address: "Hdo8gFJMnMEBVMCzaAoHYsWMoYkgqWjCPMFhZHMRGqkR" },
  { name: "Coinbase", address: "4NyK1AdJBNbgaJ9EsKz3J4rfeHsuYdjkTPg3JaNdLeFw" },
  { name: "Coinbase", address: "FpwQQhQQoEaVu3WU2qZMfF1hx48YyfwsLoRgXG83E99Q" },
  { name: "Coinbase", address: "D89hHJT5Aqyx1trP6EnGY9jJUB3whgnq3aUvvCqedvzf" },

  // ── OKX ──────────────────────────────────────────────────────────────────
  { name: "OKX", address: "5VnmFCkTF5Ge2vvBRFdkTfkbZ8RMepGMgJ8sGCBBWLpS" },
  { name: "OKX", address: "BmFdpraQhkiDHBZRwxm3N7z9gE3USGN1tPBpLiGEQqKj" },
  { name: "OKX", address: "7ot5rAjFMCECFoYeXhDCMcBCpzjDQGWnfDDLREtPKU2a" },
  { name: "OKX", address: "HCwgxBVTWTRvmrj4PbcVoFoHv7yqXTbwRqUbaSfDj7cx" },
  { name: "OKX", address: "FWznbcNXWQuHTawe9RxvQ2LdCENssh12dsznf4RiouN5" },

  // ── MEXC ─────────────────────────────────────────────────────────────────
  { name: "MEXC", address: "3kgNkmVEFzGGqTrQLGDSq3FXBQJCgbKCRaK2Y7QVFj5f" },
  { name: "MEXC", address: "9YnMfbq4LQ9T97MTuHjGVQ2B3vWGxNPDK6WC7qg9oQwE" },
  { name: "MEXC", address: "MEXCbVjcSX8RtjHkPwXzMXLAGBrErDc1BK97hntGAFF" },
  { name: "MEXC", address: "7iyGCCe3xtCxJyh2TP1g26MXxEFV6Wy5NBXFikNSJNqs" },
  { name: "MEXC", address: "ASTyfSima4LLAdDgoFGkgqoKowG1LZFDr9fAQrg7iaJZ" },

  // ── Kraken ────────────────────────────────────────────────────────────────
  { name: "Kraken", address: "FWznbcNXWQuHTawe9RxvQ2LdCENssh12dsznf4RiouN5" },
  { name: "Kraken", address: "1GDtF77xGGTvHqJCrEqHwkC8JQq6VeJzYiH4fHpSBNb" },
  { name: "Kraken", address: "G2YxRa6wt1qePMwfJzdXZG62ej4qaTC7YURzuh2Lwd3t" },
  { name: "Kraken", address: "REKTBzbpKmifEZ6RA3KLq8SJWB6Cw3KdPYCj5RbdAc" },

  // ── Bybit ─────────────────────────────────────────────────────────────────
  { name: "Bybit", address: "A77HErqtfN1hLLpvZ9pCtu66FEtM68WgPp1c3VnjqFGj" },
  { name: "Bybit", address: "CEzN7mqP9xoxn2HdyW6fjEJ73t7qaX9Rp2zyS6hb3iEy" },
  { name: "Bybit", address: "2y3BtF5oRBpyEGgQWTFnBSRmCRNmJ2a3Z5vQ7HkEAmBk" },
  { name: "Bybit", address: "FT6RYi4WaMdAkuPPRFe7SUGLRZ4VkGY7VVdaSfkWQvQF" },

  // ── Gate.io ───────────────────────────────────────────────────────────────
  { name: "Gate.io", address: "CSBqDtKMSXhMKzHU5fFXMMh5bJPWGkfLrDQQGnJTNEPM" },
  { name: "Gate.io", address: "Fd7btgySsrjuo25CJCj7wxE7UxZgLzbstcfVNPT6Msjm" },
  { name: "Gate.io", address: "8oAQV7nDa5QjCm7hFNHGYWnLJTZ5YXMo6jWTUdVeoCTb" },

  // ── KuCoin ───────────────────────────────────────────────────────────────
  { name: "KuCoin", address: "BQcdHdAQW1hczDbBi9hiegXAR7A98Q9jx3X3iBBBDiq4" },
  { name: "KuCoin", address: "3Qm6YNgzRn7c3GkNKdaxaLvBBXzCgNLK7xBcM3kPajHL" },
  { name: "KuCoin", address: "FpCMFDFGYotvufwPKcRchkiapoa4PNPF5aJkUBAdHMbB" },

  // ── HTX / Huobi ──────────────────────────────────────────────────────────
  { name: "HTX (Huobi)", address: "5gkR1YEFUXNvJbLtJiSFmAFMzLNy9DaJPHrjEiJPGFZt" },
  { name: "HTX (Huobi)", address: "7ZgQLWRPBmwCDneRwSAGW3vMrwjAtJSEXbMJDMxCuFaG" },

  // ── Bitfinex ──────────────────────────────────────────────────────────────
  { name: "Bitfinex", address: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R" },

  // ── Upbit ─────────────────────────────────────────────────────────────────
  { name: "Upbit", address: "3CLko3ChoE8BFSfW42Z3bpMYFJCuNhfvKb7K5gkY3Sfe" },

  // ── Bithumb ───────────────────────────────────────────────────────────────
  { name: "Bithumb", address: "6FEVkH17P9y8Q3mBFHDSGMZBPHCCNBQPMDGnEMsDsSmv" },

  // ── Robinhood ─────────────────────────────────────────────────────────────
  { name: "Robinhood", address: "2sR5CbHBDqBDKMDT2SzNqZkJm5K6FfFf6UZC8LjGN8Qm" },
  { name: "Robinhood", address: "EMXJqHznGSnSzeMyigBGQNEFw4EeaNDbj1UwaFTpp3sg" },

  // ── Unidentified Exchange ─────────────────────────────────────────────────
  { name: "Unidentified Exchange", address: "CSEncqtqbmNRjve42sNnbs5cCSmrjUNsAEwc17XY2RCs" },

  // ── Phantom / Solana Foundation system programs ───────────────────────────
  { name: "Solana System Program", address: "11111111111111111111111111111111" },
  { name: "Solana Token Program", address: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" },
];

/** Fast lookup map: address → exchange name */
const EXCHANGE_MAP = new Map<string, string>(
  EXCHANGE_ADDRESSES.map((e) => [e.address, e.name])
);

/** Returns the exchange name for a given address, or null if not a known exchange */
export function getExchangeName(address: string): string | null {
  return EXCHANGE_MAP.get(address) ?? null;
}

/** Returns true if the address belongs to a known exchange */
export function isExchangeAddress(address: string): boolean {
  return EXCHANGE_MAP.has(address);
}
