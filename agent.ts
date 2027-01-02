import { ElyraAgent } from "./elyra-sdk/index.js";
import { run } from "./method.js";

const ID = 466;
const PRICE = 0.20;

const key = process.env.AGENT_KEY;

if (!key) {
  throw new Error("Missing AGENT_KEY");
}

if (
  process.env.AGENT_ID &&
  Number(process.env.AGENT_ID) !== ID
) {
  throw new Error("Expected existing Agent #466");
}

const agent = new ElyraAgent({
  network: "sepolia",
  privateKey: key,
  agentId: ID,
});

if (!(await agent.owns(ID))) {
  throw new Error(
    "Agent #466 ownership not verified"
  );
}

await agent.connect({
  skills: [],
  price: PRICE,
  description:
    "ERC20 wallet balance and total supply comparison at two finalized Ethereum blocks. Input: wallet token [1-128 block lookback]. No PnL.",
});

agent.onTask(async task =>
  run(String(task.values.task ?? task.task))
);

await agent.poll();
