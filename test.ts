import test from "node:test";
import assert from "node:assert/strict";

import {
  fetchData,
  type Rpc,
} from "./data.js";

import {
  parseRequest,
  formatUnits,
  supplyShare,
  run,
} from "./method.js";

const W = "0x" + "11".repeat(20);
const T = "0x" + "22".repeat(20);

const word = (n: bigint) =>
  "0x" + n.toString(16).padStart(64, "0");

function fixture(
  overrides: Record<string, unknown> = {}
): Rpc {
  return async (method, params) => {
    if (method in overrides) {
      return overrides[method];
    }

    switch (method) {
      case "eth_chainId":
        return "0x1";

      case "eth_getBlockByNumber":
        assert.equal(params[0], "finalized");
        return { number: "0x100" };

      case "eth_getCode":
        return "0x60";

      case "eth_call": {
        const q = params[0] as {
          to: string;
          data: string;
        };

        assert.equal(q.to, T);

        assert.ok(
          params[1] === "0xc0" ||
          params[1] === "0x100"
        );

        const before = params[1] === "0xc0";

        if (
          q.data === "0x70a08231" +
            W.slice(2).padStart(64, "0")
        ) {
          return word(
            before ? 10000000n : 15000000n
          );
        }

        if (q.data === "0x18160ddd") {
          return word(
            before ? 1000000000n : 1200000000n
          );
        }

        if (q.data === "0x313ce567") {
          return word(6n);
        }

        throw new Error("Unexpected call");
      }

      default:
        throw new Error("Unexpected method");
    }
  };
}

test("default lookback", () => {
  assert.equal(
    parseRequest(W + " " + T).lookback,
    64
  );
});

test("invalid request", () => {
  assert.throws(() => parseRequest(W));
});

test("oversized lookback", () => {
  assert.throws(() =>
    parseRequest(W + " " + T + " 129")
  );
});

test("zero lookback", () => {
  assert.throws(() =>
    parseRequest(W + " " + T + " 0")
  );
});

test("exact signed amount", () => {
  assert.equal(
    formatUnits(-1234567890123456789n, 6),
    "-1234567890123.456789"
  );
});

test("zero decimals", () => {
  assert.equal(formatUnits(9n, 0), "9");
});

test("supply proportion", () => {
  assert.equal(
    supplyShare(15n, 1200n),
    "1.250000%"
  );
});

test("zero supply", () => {
  assert.match(
    supplyShare(0n, 0n),
    /undefined/
  );
});

test("two snapshots", async () => {
  const d = await fetchData(
    W, T, 64, fixture()
  );

  assert.equal(d.before.block, 192n);
  assert.equal(d.after.block, 256n);

  assert.equal(
    d.after.balance - d.before.balance,
    5000000n
  );

  assert.equal(
    d.after.supply - d.before.supply,
    200000000n
  );
});

test("wrong chain", async () => {
  await assert.rejects(
    fetchData(W, T, 64, fixture({
      eth_chainId: "0xaa36a7",
    }))
  );
});

test("missing token", async () => {
  await assert.rejects(
    fetchData(W, T, 64, fixture({
      eth_getCode: "0x",
    }))
  );
});

test("invalid ABI word", async () => {
  await assert.rejects(
    fetchData(W, T, 64, fixture({
      eth_call: "0x01",
    }))
  );
});

test("historical state unavailable", async () => {
  const base = fixture();

  const call: Rpc = (m, p) => {
    if (
      m === "eth_call" &&
      p[1] === "0xc0"
    ) {
      throw new Error("Missing historical state");
    }

    return base(m, p);
  };

  await assert.rejects(
    fetchData(W, T, 64, call),
    /Missing historical state/
  );
});

test("report calculation", async () => {
  const r = await run(
    W + " " + T,
    fixture()
  );

  assert.match(
    r,
    /Wallet balance change: 5\.000000/
  );

  assert.match(
    r,
    /Share of reported supply after: 1\.250000%/
  );

  assert.match(r, /not PnL/);
});
