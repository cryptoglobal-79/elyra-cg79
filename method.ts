import {
  ADDRESS,
  fetchData,
  rpc,
  type Rpc,
} from "./data.js";

import { render } from "./report.js";

export function parseRequest(request: string) {
  const parts = request.trim().split(/\s+/);

  const [wallet, token, n = "64"] = parts;

  const lookback = Number(n);

  if (
    parts.length < 2 ||
    parts.length > 3 ||
    !ADDRESS.test(wallet) ||
    !ADDRESS.test(token) ||
    !/^\d+$/.test(n) ||
    !Number.isInteger(lookback) ||
    lookback < 1 ||
    lookback > 128
  ) {
    throw new Error(
      "Use: <wallet> <ERC20 contract> [1-128 block lookback]"
    );
  }

  return { wallet, token, lookback };
}

export function formatUnits(
  value: bigint,
  decimals: number
): string {
  const negative = value < 0n;

  const digits = (negative ? -value : value)
    .toString()
    .padStart(decimals + 1, "0");

  return (
    (negative ? "-" : "") +
    (decimals === 0
      ? digits
      : digits.slice(0, -decimals) +
        "." +
        digits.slice(-decimals))
  );
}

export function supplyShare(
  balance: bigint,
  supply: bigint
): string {
  if (supply === 0n) {
    return "undefined (zero supply)";
  }

  return (
    formatUnits(
      balance * 100000000n / supply,
      6
    ) + "%"
  );
}

export async function run(
  request: string,
  call: Rpc = rpc
): Promise<string> {
  const { wallet, token, lookback } =
    parseRequest(request);

  const d = await fetchData(
    wallet,
    token,
    lookback,
    call
  );

  const a = d.before;
  const b = d.after;

  const fmt = (v: bigint) =>
    formatUnits(v, b.decimals);

  return render({
    title: "ERC-20 balance and supply comparison",

    points: [
      "Wallet: " + d.wallet,
      "Token: " + d.token,
      "Ethereum finalized blocks: " +
        a.block + " to " + b.block,
      "Decimals: " + b.decimals,

      "Wallet balance before: " + fmt(a.balance),
      "Wallet balance after: " + fmt(b.balance),

      "Wallet balance change: " +
        fmt(b.balance - a.balance),

      "Total supply before: " + fmt(a.supply),
      "Total supply after: " + fmt(b.supply),

      "Supply change: " +
        fmt(b.supply - a.supply),

      "Share of reported supply before: " +
        supplyShare(a.balance, a.supply),

      "Share of reported supply after: " +
        supplyShare(b.balance, b.supply),
    ],

    evidence: [
      "Ethereum mainnet JSON-RPC: finalized block and explicit historical block tags.",
      "ERC-20 balanceOf, totalSupply and decimals calls; exact integer arithmetic.",
      "Supply percentages truncated to six decimal places.",
      "Balance changes are not PnL. No cost basis, USD price or transfer attribution.",
    ],
  });
}
