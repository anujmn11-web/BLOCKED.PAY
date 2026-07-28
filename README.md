# BLOCKED.PAY — Stellar Payment Tracker

A **Level 2** client-side Stellar Testnet dApp built with React + Vite.

Connect any Stellar wallet, send XLM payments, and watch every transfer
automatically logged on-chain by a Soroban **Payment Tracker** smart contract —
with a live activity feed that updates every five seconds.

---

## Features

### Level 1 (preserved)
- Connect a Stellar wallet and view the XLM balance
- Send a testnet XLM payment (with memo) to any Stellar address
- localStorage monthly spend ledger for the current calendar month
- Friendbot funding for fresh Testnet accounts

### Level 2 (new)
- **Multi-wallet support** via `@creit.tech/stellar-wallets-kit` — Freighter, xBull,
  Albedo, Lobstr, Hana, Rabet and more from a single wallet-picker modal
- **4-category error classification** — wallet not found, user rejected,
  insufficient balance, and network/RPC errors, each with a plain-language message
- **Soroban Payment Tracker contract** deployed on Testnet — every successful XLM
  payment is also recorded on-chain via `record_payment()`
- **Real-time activity feed** — polls `getEvents()` every 5 s and renders new
  contract events without a page refresh
- **Dual transaction status** — XLM payment and contract call tracked separately,
  each with a Stellar Expert explorer link

---

## Screenshots

> **Wallet picker** — the multi-wallet modal shown after clicking "Connect Wallet":
>
> *(add a screenshot here after running `npm run dev`)*

---

## Deployed contract

| Network | Contract ID |
|---------|-------------|
| Testnet | *(paste after `stellar contract deploy`)* |

**Example contract call tx hash:** *(paste after a real call — verifiable on [Stellar Expert Testnet](https://stellar.expert/explorer/testnet))*

---

## Prerequisites

- Node.js 18+
- A Stellar wallet browser extension (Freighter, xBull, Albedo, Lobstr…) set to **Test Net**
- For contract development: Rust + `wasm32-unknown-unknown` target + Stellar CLI

---

## Frontend setup

```bash
# 1. Install dependencies
npm install

# 2. Copy and fill in environment variables
cp .env.example .env
# Edit .env — paste your deployed contract ID as VITE_PAYMENT_TRACKER_CONTRACT_ID
# (leave it blank to run without on-chain tracking — Level 1 still works)

# 3. Start the dev server
npm run dev
```

Open the URL printed by Vite (typically `http://localhost:5173`).

### Build for production

```bash
npm run build
```

---

## Smart contract setup

The Payment Tracker contract lives in `contracts/payment_tracker/`.

### Prerequisites

```bash
rustup target add wasm32-unknown-unknown
cargo install --locked stellar-cli --features opt
```

### Build

```bash
cd contracts/payment_tracker
stellar contract build
# → target/wasm32-unknown-unknown/release/payment_tracker.wasm
```

### Run unit tests

```bash
cd contracts/payment_tracker
cargo test
# Expected: 1 test passes (records a payment and reads it back)
```

### Deploy to Testnet

```bash
# Generate a deployer key and fund it via Friendbot
stellar keys generate deployer --network testnet --fund

# Deploy
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/payment_tracker.wasm \
  --source deployer \
  --network testnet
```

Copy the printed contract ID (starts with `C`) into `.env`:

```ini
VITE_PAYMENT_TRACKER_CONTRACT_ID=C<your-contract-id>
```

Restart the dev server — the Activity Feed and dual transaction status will now show live data.

---

## Project structure

```
BLOCKED.PAY/
├── contracts/
│   └── payment_tracker/          ← Soroban contract (Rust)
│       ├── Cargo.toml
│       ├── src/lib.rs            ← PaymentRecord, record_payment, get_payments, tests
│       └── README.md             ← contract-specific docs
├── src/
│   ├── components/
│   │   ├── ActivityFeed.jsx      ← live event feed
│   │   ├── Header.jsx
│   │   ├── MonthlyLedger.jsx     ← localStorage ledger
│   │   ├── SendForm.jsx          ← payment form + dual tx status
│   │   └── WalletPanel.jsx       ← wallet connect/disconnect/balance
│   ├── lib/
│   │   ├── contract.js           ← Soroban RPC calls, event polling
│   │   ├── errors.js             ← 4-category error classification
│   │   ├── ledger.js             ← localStorage monthly ledger helpers
│   │   ├── stellar.js            ← Horizon balance, Friendbot, tx building
│   │   └── wallet.js             ← StellarWalletsKit — connect/sign/disconnect
│   ├── App.jsx                   ← application root + polling loop
│   └── App.css                   ← all styles (no Tailwind)
├── .env.example                  ← environment variable template
├── .gitignore
├── index.html
├── package.json
└── vite.config.js
```

---

## Wallet support

| Wallet | Browser | Mobile |
|--------|---------|--------|
| Freighter | ✅ | — |
| xBull | ✅ | ✅ |
| Albedo | ✅ | — |
| Lobstr | ✅ | ✅ |
| Hana | ✅ | — |
| Rabet | ✅ | — |

Powered by [`@creit.tech/stellar-wallets-kit`](https://github.com/Creit-Tech/Stellar-Wallets-Kit).

---

## Error categories

| Category | Trigger | Message |
|----------|---------|---------|
| Wallet not found | Extension not installed / not available | Clear install prompt |
| User rejected | User dismissed the wallet prompt | "Nothing was submitted" |
| Insufficient balance | `op_underfunded` / below minimum reserve | Reserve explanation |
| Network / RPC | Timeout, fetch failure, 503/504 | "Check your connection" |

---

## Acknowledgements

Built on [Stellar](https://stellar.org) Testnet using:
- [`@stellar/stellar-sdk`](https://github.com/stellar/js-stellar-sdk)
- [`@creit.tech/stellar-wallets-kit`](https://github.com/Creit-Tech/Stellar-Wallets-Kit)
- [`soroban-sdk`](https://github.com/stellar/rs-soroban-sdk)
- [React](https://react.dev) + [Vite](https://vitejs.dev)
