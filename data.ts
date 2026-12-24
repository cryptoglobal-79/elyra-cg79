/*
 * DATA · where your agent's information comes from.
 * This implementation fetches:
 * 1. ERC‑20 transfer events for the supplied wallet address using the JSON‑RPC node
 *    defined in process.env.RPC_URL.
 * 2. Historical USD prices for each token at the time of each transfer from CoinGecko.
 * 3. Current total supply for each token from DefiLlama when needed.
 *
 * All calls use public endpoints, no API keys. Errors are thrown with clear messages
 * so the agent never continues with guessed data.
 */

import { ethers } from "ethers";

// Types for the data we return
export type Transfer = {
  tokenAddress: string; // ERC‑20 contract address
  tokenSymbol: string; // e.g. "USDC"
  amount: string; // raw amount in token decimals (as string to avoid precision loss)
  direction: "in" | "out"; // inbound or outbound transfer
  blockNumber: number;
  timestamp: number; // Unix seconds
  usdPrice: number; // price of one token unit in USD at the time of transfer
};

export type TokenInfo = {
  address: string;
  symbol: string;
  decimals: number;
  totalSupply?: number; // optional, fetched from DefiLlama when requested
};

export type Data = {
  wallet: string;
  fetchedAt: string;
  transfers: Transfer[];
  tokenInfo: Record<string, TokenInfo>; // key = token address
};

// Helper to call a JSON‑RPC method
async function rpcCall(method: string, params: unknown[]): Promise<any> {
  const rpcUrl = process.env.RPC_URL;
  if (!rpcUrl) {
    throw new Error("source not configured: RPC_URL environment variable is missing");
  }
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!response.ok) {
    throw new Error(`JSON‑RPC request failed: ${response.status} ${response.statusText}`);
  }
  const json = await response.json();
  if (json.error) {
    throw new Error(`JSON‑RPC error: ${json.error.message}`);
  }
  return json.result;
}

// Fetch ERC‑20 Transfer events (both inbound and outbound) for the last 30 days.
async function fetchTransfers(wallet: string): Promise<Transfer[]> {
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL!);
  const iface = new ethers.Interface(["event Transfer(address indexed from, address indexed to, uint256 value)"]);

  const latestBlock = await rpcCall("eth_blockNumber", []);
  const latest = Number(latestBlock);
  const secondsPerBlock = 13; // approximate average for Ethereum mainnet
  const blocks30d = Math.floor((30 * 24 * 60 * 60) / secondsPerBlock);
  const fromBlock = Math.max(latest - blocks30d, 0);

  // Build a filter for Transfer events where either from or to is the wallet.
  const topics = [
    ethers.id("Transfer(address,address,uint256)"),
    null,
    null,
  ];
  const addressTopic = ethers.zeroPadValue(wallet.toLowerCase(), 32);
  // We need two separate queries: one where "from" is wallet, another where "to" is wallet.
  const logsFrom = await provider.getLogs({ fromBlock, toBlock: "latest", topics: [topics[0], addressTopic, null] });
  const logsTo = await provider.getLogs({ fromBlock, toBlock: "latest", topics: [topics[0], null, addressTopic] });

  const allLogs = [...logsFrom, ...logsTo];
  const transfers: Transfer[] = [];

  for (const log of allLogs) {
    const parsed = iface.parseLog(log);
    const from = parsed.args.from as string;
    const to = parsed.args.to as string;
    const amount = (parsed.args.value as ethers.BigNumber).toString();
    const direction = to.toLowerCase() === wallet.toLowerCase() ? "in" : "out";
    const blockNumber = log.blockNumber;
    const block = await rpcCall("eth_getBlockByNumber", [ethers.hexValue(blockNumber), false]);
    const timestamp = Number(block.timestamp);
    const tokenAddress = log.address;
    const tokenInfo = await getTokenInfo(tokenAddress);
    const usdPrice = await fetchHistoricalPrice(tokenInfo.symbol, timestamp);
    transfers.push({
      tokenAddress,
      tokenSymbol: tokenInfo.symbol,
      amount,
      direction,
      blockNumber,
      timestamp,
      usdPrice,
    });
  }
  return transfers;
}

// Cache token info to avoid repeated RPC calls.
const tokenInfoCache: Record<string, TokenInfo> = {};
async function getTokenInfo(address: string): Promise<TokenInfo> {
  if (tokenInfoCache[address]) return tokenInfoCache[address];
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL!);
  const erc20 = new ethers.Contract(address, [
    "function symbol() view returns (string)",
    "function decimals() view returns (uint8)"
  ], provider);
  const [symbol, decimals] = await Promise.all([
    erc20.symbol(),
    erc20.decimals()
  ]);
  const info: TokenInfo = { address, symbol, decimals };
  tokenInfoCache[address] = info;
  return info;
}

// Get USD price of a token at a specific Unix timestamp using CoinGecko.
async function fetchHistoricalPrice(symbol: string, timestamp: number): Promise<number> {
  // CoinGecko uses ids like "bitcoin", "ethereum". We'll map common symbols.
  const symbolToId: Record<string, string> = {
    BTC: "bitcoin",
    ETH: "ethereum",
    USDC: "usd-coin",
    USDT: "tether",
    DAI: "dai",
    // add more as needed
  };
  const id = symbolToId[symbol.toUpperCase()];
  if (!id) {
    throw new Error(`source not configured: CoinGecko id for symbol ${symbol}`);
  }
  const date = new Date(timestamp * 1000).toISOString().split("T")[0]; // YYYY‑MM‑DD
  const url = `https://api.coingecko.com/api/v3/coins/${id}/history?date=${date.replace(/-/g, "-")}`;
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`CoinGecko request failed: ${resp.status}`);
  }
  const json = await resp.json();
  const price = json.market_data?.current_price?.usd;
  if (price === undefined) {
    throw new Error(`CoinGecko did not return price for ${symbol} on ${date}`);
  }
  return price;
}

// Optional: fetch total supply from DefiLlama when needed.
async function fetchTotalSupply(address: string): Promise<number> {
  // DefiLlama expects chain:address, we assume Ethereum mainnet.
  const url = `https://coins.llama.fi/prices/current/ethereum:${address}`;
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`DefiLlama request failed: ${resp.status}`);
  }
  const json = await resp.json();
  const priceInfo = json.coins?.[`ethereum:${address.toLowerCase()}`];
  if (!priceInfo) {
    throw new Error(`DefiLlama did not return data for ${address}`);
  }
  // The endpoint returns price, not supply. For supply we would need a different endpoint;
  // here we raise a clear error to remind the developer.
  throw new Error("source not configured: total supply endpoint not available in public APIs");
}

export async function fetchData(request: string): Promise<Data> {
  // Expect request to be a wallet address (e.g., "0xabc...")
  const wallet = request.trim();
  if (!ethers.isAddress(wallet)) {
    throw new Error("Invalid wallet address supplied in request");
  }
  const transfers = await fetchTransfers(wallet);
  const tokenInfo: Record<string, TokenInfo> = {};
  for (const t of transfers) {
    tokenInfo[t.tokenAddress] = await getTokenInfo(t.tokenAddress);
  }
  return {
    wallet,
    fetchedAt: new Date().toISOString(),
    transfers,
    tokenInfo,
  };
}
