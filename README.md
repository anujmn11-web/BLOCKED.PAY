# Wallet Balance Checker

A client-side Stellar Testnet dApp for connecting a Freighter wallet, checking the XLM balance, sending a testnet payment, and tracking a local monthly spend ledger for the current calendar month.

## Prerequisites
- Install the Freighter browser extension and switch it to Test Net.
- Node.js 18+ is recommended.

## Local development
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the Vite dev server:
   ```bash
   npm run dev
   ```
3. Open the local Vite URL in your browser.

## Funding a fresh Testnet account
If your wallet is not funded yet, use the Friendbot flow in the app or visit:

```text
https://friendbot.stellar.org?addr=<YOUR_PUBLIC_KEY>
```

## Build
```bash
npm run build
```

## Project structure
- src/lib/freighter.js — Freighter wallet connection, disconnect, and signing helpers
- src/lib/stellar.js — Horizon balance lookup, Friendbot funding, transaction building, and submission helpers
- src/lib/ledger.js — localStorage-backed monthly spend ledger helpers
- src/components — presentation components for the header, wallet card, payment form, and ledger
