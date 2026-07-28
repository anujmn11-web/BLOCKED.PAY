# Payment Tracker — Soroban Smart Contract

A Soroban smart contract written in Rust that logs XLM payments on the Stellar Testnet.
It is called by the **BLOCKED.PAY** frontend after every successful XLM payment.

---

## Contract interface

| Function | Mutating | Description |
|---|---|---|
| `record_payment(from, to, amount, memo)` | ✅ | Requires `from` auth, stores the record, emits an event |
| `get_payments()` | ❌ (read-only sim) | Returns all stored `PaymentRecord` items |
| `get_payments_by_sender(sender)` | ❌ (read-only sim) | Returns records filtered by sender address |

### `PaymentRecord` struct
```rust
pub struct PaymentRecord {
    pub from:      Address,
    pub to:        Address,
    pub amount:    i128,   // stroops — 1 XLM = 10_000_000
    pub memo:      String,
    pub timestamp: u64,    // ledger close timestamp (unix seconds)
}
```

---

## Prerequisites

```bash
# Rust + WASM target
rustup target add wasm32-unknown-unknown

# Stellar CLI
cargo install --locked stellar-cli --features opt
```

---

## Build

```bash
cd contracts/payment_tracker
stellar contract build
# Produces: target/wasm32-unknown-unknown/release/payment_tracker.wasm
```

Or without the Stellar CLI:
```bash
cargo build --target wasm32-unknown-unknown --release
```

---

## Test

```bash
cd contracts/payment_tracker
cargo test
```

Expected output:
```
running 1 test
test tests::test_record_and_read_payment ... ok

test result: ok. 1 passed; 0 failed
```

---

## Deploy to Testnet

```bash
# 1. Generate a deployer keypair and fund it via Friendbot
stellar keys generate deployer --network testnet --fund

# 2. Deploy the contract
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/payment_tracker.wasm \
  --source deployer \
  --network testnet
```

The command prints a contract ID that starts with **C** followed by 55 alphanumeric characters.

Copy it into the frontend's `.env` file:

```bash
# In BLOCKED.PAY/.env
VITE_PAYMENT_TRACKER_CONTRACT_ID=C<YOUR_CONTRACT_ID>
```

---

## Deployed contract

| Network | Contract ID |
|---------|-------------|
| Testnet | *(paste here after deploy)* |

---

## Events emitted

`record_payment` emits one event per call:

- **Topics**: `["pay_rec", <from: Address>, <to: Address>]`
- **Data**: full `PaymentRecord` struct

The frontend's 5-second polling loop picks these up via `server.getEvents()` with `type: "contract"` filter.
