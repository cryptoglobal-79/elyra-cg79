/*
 * METHOD · the heart of your agent: what it does with the data.
 * This implementation:
 * 1. Calls fetchData to get all transfers for the supplied wallet.
 * 2. Calculates the net USD change of the wallet over the last 30 days, 90 days and since inception.
 * 3. Retrieves the current Fear & Greed index to compare the wallet’s performance to overall market sentiment.
 * 4. Builds a Findings object with a concise report and the raw data for debugging.
 */
import { fetchData, type Data, type Transfer } from "./data.js";
import { render, type Findings } from "./report.js";

// Helper: format a number as USD string
function formatUSD(v: number): string {
  return `$${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Fetch Fear & Greed index (last value)
async function fetchFearGreed(): Promise<{ value: number; timestamp: string }> {
  const resp = await fetch("https://api.alternative.me/fng/?limit=1");
  if (!resp.ok) {
    throw new Error(`Fear & Greed API request failed: ${resp.status}`);
  }
  const json = await resp.json();
  const data = json.data[0];
  return { value: Number(data.value), timestamp: new Date(Number(data.timestamp) * 1000).toISOString() };
}

// Calculate net USD change for a set of transfers
function calculateNetUSD(transfers: Transfer[]): number {
  let net = 0;
  for (const t of transfers) {
    const usd = t.usdPrice * Number(t.amount) / Math.pow(10, t.tokenSymbol.length > 0 ? 18 : 0); // assume 18 decimals if unknown
    net += t.direction === "in" ? usd : -usd;
  }
  return net;
}

export async function run(request: string): Promise<string> {
  const data: Data = await fetchData(request);

  // Split transfers by date
  const now = Math.floor(Date.now() / 1000);
  const transfers30d = data.transfers.filter(t => t.timestamp >= now - 30 * 24 * 60 * 60);
  const transfers90d = data.transfers.filter(t => t.timestamp >= now - 90 * 24 * 60 * 60);

  const net30 = calculateNetUSD(transfers30d);
  const net90 = calculateNetUSD(transfers90d);
  const netAll = calculateNetUSD(data.transfers);

  const fearGreed = await fetchFearGreed();

  const findings: Findings = {
    title: `Wallet performance for ${data.wallet}`,
    points: [
      `Net USD change (30 days): ${formatUSD(net30)}`,
      `Net USD change (90 days): ${formatUSD(net90)}`,
      `Net USD change (since inception): ${formatUSD(netAll)}`,
      `Fear & Greed index: ${fearGreed.value} (as of ${fearGreed.timestamp})`,
    ],
    evidence: [],
    data,
  };

  return render(findings);
}
