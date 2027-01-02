# Verification Results

Project: elyra-cg79
Agent ID: 466
Version: 0.1.0
Date: 2027-01-02

## Local regression tests

Command:
node --import tsx test.ts

Total tests: 14
Passed: 14
Failed: 0

## TypeScript validation

Status: PASS

Command:
tsc --noEmit --module nodenext --moduleResolution nodenext --target es2022 --skipLibCheck *.ts

## Test coverage

- Default lookback
- Invalid request
- Oversized lookback
- Zero lookback
- Exact signed amount formatting
- Zero-decimal formatting
- Supply proportion calculation
- Zero-supply handling
- Two finalized block snapshots
- Wrong-network rejection
- Missing-contract rejection
- Invalid ABI response
- Missing historical state handling
- Report calculation

## Mock fixture results

Starting block: 192
Ending block: 256
Lookback: 64 blocks
Token decimals: 6

Wallet balance before: 10.000000
Wallet balance after: 15.000000
Balance change: 5.000000

Token supply before: 1000.000000
Token supply after: 1200.000000
Supply change: 200.000000

Wallet supply share before: 1.000000%
Wallet supply share after: 1.250000%

## Verification limits

These tests use deterministic mock RPC
responses rather than live wallet data.

Live RPC integration, deployment and
relay price confirmation remain pending.

No successful Elyra test job or paid
client job is claimed.
