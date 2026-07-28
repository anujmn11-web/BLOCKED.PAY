import {
  Asset,
  BASE_FEE,
  Horizon,
  Memo,
  Networks,
  Operation,
  StrKey,
  TransactionBuilder,
} from '@stellar/stellar-sdk'

export const HORIZON_TESTNET_URL = 'https://horizon-testnet.stellar.org'
export const FRIENDBOT_URL = 'https://friendbot.stellar.org'
export const NETWORK_PASSPHRASE = Networks.TESTNET

const server = new Horizon.Server(HORIZON_TESTNET_URL)

export async function fetchXlmBalance(publicKey) {
  try {
    const account = await server.loadAccount(publicKey)
    const nativeBalance = account.balances.find((balance) => balance.asset_type === 'native')

    return {
      balance: nativeBalance ? nativeBalance.balance : '0',
      status: 'ready',
    }
  } catch (error) {
    if (error?.response?.status === 404) {
      return {
        balance: '0',
        status: 'not-funded',
      }
    }

    throw error
  }
}

export async function fundWithFriendbot(publicKey) {
  const response = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(publicKey)}`)

  if (!response.ok) {
    const body = await response.text().catch(() => '')
    throw new Error(body || response.statusText || 'Friendbot funding failed.')
  }

  return response.json()
}

export async function buildPaymentTransaction(senderPublicKey, destination, amount, memo = '') {
  const sourceAccount = await server.loadAccount(senderPublicKey)
  const transactionBuilder = new TransactionBuilder(sourceAccount, {
    fee: String(BASE_FEE),
    networkPassphrase: NETWORK_PASSPHRASE,
  })

  transactionBuilder.addOperation(
    Operation.payment({
      destination,
      asset: Asset.native(),
      amount: String(amount),
    })
  )

  if (memo) {
    transactionBuilder.addMemo(Memo.text(memo))
  }

  const transaction = transactionBuilder.setTimeout(60).build()
  return transaction.toXDR()
}

export async function submitSignedTransaction(signedTxXdr) {
  const signedTransaction = TransactionBuilder.fromXDR(signedTxXdr, NETWORK_PASSPHRASE)
  const result = await server.submitTransaction(signedTransaction)

  return {
    hash: result.hash,
    ledger: result.ledger,
  }
}

export function isValidStellarAddress(address) {
  return typeof address === 'string' && StrKey.isValidEd25519PublicKey(address.trim())
}
