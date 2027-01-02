# Historical Token Balance and Supply Comparison

## Problem

A wallet balance change alone does not
prove whether an investment gained or lost
money.

Token supply can also change over time,
affecting the wallet's relative ownership.

## Solution

Provide two comparable ERC-20 snapshots
using explicit finalized Ethereum blocks.

## Intended users

Wallet owners, blockchain researchers
and developers inspecting token balances
and supply changes.

## Deliverables

- Wallet and token contract addresses
- Starting and ending block heights
- Token decimals
- Starting and ending token balances
- Net balance change
- Starting and ending total supply
- Net supply change
- Wallet proportion of total supply
- Evidence and data limitations

## Future development

Add configurable historical intervals,
additional RPC provider verification
and independently validated token events.

These future features are not yet implemented.
