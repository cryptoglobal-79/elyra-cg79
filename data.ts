export type Rpc = (
  method: string,
  params: unknown[]
) => Promise<unknown>;

export const ADDRESS = /^0x[0-9a-f]{40}$/i;

const WORD = /^0x[0-9a-f]{64}$/i;

const quantity = (n: bigint) =>
  "0x" + n.toString(16);

function uint(
  value: unknown,
  word = false
): bigint {
  if (
    typeof value !== "string" ||
    !(word ? WORD : /^0x[0-9a-f]+$/i).test(value)
  ) {
    throw new Error("Invalid RPC numeric response");
  }

  return BigInt(value);
}

export const rpc: Rpc = async (method, params) => {
  const response = await fetch(
    process.env.RPC_URL ||
      "https://ethereum-rpc.publicnode.com",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method,
        params,
      }),
      signal: AbortSignal.timeout(15000),
    }
  );

  if (!response.ok) {
    throw new Error("RPC HTTP " + response.status);
  }

  const body = await response.json();

  if (body.error || body.result === undefined) {
    throw new Error("RPC failed: " + method);
  }

  return body.result;
};

async function snapshot(
  wallet: string,
  token: string,
  block: bigint,
  call: Rpc
) {
  const tag = quantity(block);

  const code = await call(
    "eth_getCode",
    [token, tag]
  );

  if (
    typeof code !== "string" ||
    !/^0x(?:[0-9a-f]{2})+$/i.test(code)
  ) {
    throw new Error(
      "Token contract missing at block " + block
    );
  }

  const query = async (data: string) =>
    uint(
      await call("eth_call", [
        { to: token, data },
        tag,
      ]),
      true
    );

  const [balance, supply, decimalWord] =
    await Promise.all([
      query(
        "0x70a08231" +
          wallet.slice(2).padStart(64, "0")
      ),
      query("0x18160ddd"),
      query("0x313ce567"),
    ]);

  if (decimalWord > 36n) {
    throw new Error("Unsupported token decimals");
  }

  if (balance > supply) {
    throw new Error("Balance exceeds reported supply");
  }

  return {
    block,
    balance,
    supply,
    decimals: Number(decimalWord),
  };
}

export async function fetchData(
  wallet: string,
  token: string,
  lookback: number,
  call: Rpc = rpc
) {
  if (
    !ADDRESS.test(wallet) ||
    !ADDRESS.test(token) ||
    !Number.isInteger(lookback) ||
    lookback < 1 ||
    lookback > 128
  ) {
    throw new Error("Invalid wallet, token or lookback");
  }

  wallet = wallet.toLowerCase();
  token = token.toLowerCase();

  if (uint(await call("eth_chainId", [])) !== 1n) {
    throw new Error("Ethereum mainnet required");
  }

  const block = await call(
    "eth_getBlockByNumber",
    ["finalized", false]
  ) as { number?: string } | null;

  const end = uint(block?.number);

  if (end < BigInt(lookback)) {
    throw new Error("Insufficient block history");
  }

  const start = end - BigInt(lookback);

  const [before, after] = await Promise.all([
    snapshot(wallet, token, start, call),
    snapshot(wallet, token, end, call),
  ]);

  if (before.decimals !== after.decimals) {
    throw new Error("Token decimals changed");
  }

  return {
    wallet,
    token,
    before,
    after,
  };
}
