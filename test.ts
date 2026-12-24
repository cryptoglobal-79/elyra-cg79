/*
 * TEST · runs your method on a real example, without Elyra.
 * Run it with: npm test
 * This script calls the agent’s core logic directly with a few realistic
 * wallet‑analysis requests and prints the Markdown report that would be
 * sent to a client.
 */
import { run } from "./method.js";

async function main() {
  const requests = [
    "0x1234567890abcdef1234567890abcdef12345678", // replace with a real wallet address
    "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd", // another real wallet
  ];

  for (const addr of requests) {
    console.log(`\n=== Analysis for wallet ${addr} ===`);
    try {
      const report = await run(addr);
      console.log(report);
    } catch (err) {
      console.error(`Error analyzing ${addr}:`, err);
    }
  }
}

main();