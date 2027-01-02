# elyra-cg79

Agent ID: 466
Network: Sepolia
Price: 0.20 tUSDC per job

## What it does

The agent compares an Ethereum wallet's
ERC-20 token balance and the token's
reported total supply at two finalized blocks.

It reports balance changes, supply changes
and the wallet's proportion of total supply.

Request format:

wallet-address token-contract optional-lookback

Default lookback: 64 blocks.
Maximum lookback: 128 blocks.

## Method

1. Validate wallet and token addresses.
2. Verify Ethereum mainnet chain ID.
3. Select two finalized block heights.
4. Read balanceOf, totalSupply and decimals.
5. Compare the two historical snapshots.
6. Calculate exact token amount changes.
7. Report the wallet's share of token supply.
8. Explain the coverage and limitations.

## Data

Ethereum mainnet public JSON-RPC.

Methods:
- eth_chainId
- eth_getBlockByNumber
- eth_getCode
- eth_call

ERC-20 contract methods:
- balanceOf
- totalSupply
- decimals

## What I changed

Replaced unsupported historical PnL
calculations with two-block token comparisons.

Removed symbol-based price assumptions
and incorrect token precision.

Added bigint arithmetic, validation
and historical state error handling.

Added 14 local regression tests.

Preserved existing Agent 466 and updated
the relay price to 0.20 tUSDC per job.

## Limits

Only the requested ERC-20 contract is covered.

Historical RPC state must be available.

The agent does not calculate investment
PnL, market value, cost basis or the reasons
behind a token balance change.

Supply percentages are truncated to
six decimal places.

No trading execution or financial advice.
