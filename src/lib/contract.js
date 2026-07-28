import {
  Address,
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from '@stellar/stellar-sdk'

export const SOROBAN_RPC_URL =
  import.meta.env.VITE_SOROBAN_RPC_URL || 'https://soroban-testnet.stellar.org'
export const PAYMENT_TRACKER_CONTRACT_ID = (
  import.meta.env.VITE_PAYMENT_TRACKER_CONTRACT_ID || ''
).trim()

const POLL_INTERVAL_MS = 3000
const POLL_TIMEOUT_MS = 45000
const STROOPS_PER_XLM = 10000000n

const server = new rpc.Server(SOROBAN_RPC_URL)

export function isPaymentTrackerConfigured() {
  return /^C[A-Z0-9]{55}$/.test(PAYMENT_TRACKER_CONTRACT_ID)
}

function requireContractId() {
  if (!isPaymentTrackerConfigured()) {
    throw new Error(
      'Payment Tracker contract ID is not configured. Add VITE_PAYMENT_TRACKER_CONTRACT_ID to .env.'
    )
  }

  return PAYMENT_TRACKER_CONTRACT_ID
}

function sleep(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

export function xlmToStroops(amount) {
  const [wholeRaw, fractionRaw = ''] = String(amount).trim().split('.')
  const whole = BigInt(wholeRaw || '0')
  const fraction = BigInt((fractionRaw + '0000000').slice(0, 7))
  return whole * STROOPS_PER_XLM + fraction
}

export function formatStroops(stroops) {
  const value = BigInt(stroops || 0)
  const whole = value / STROOPS_PER_XLM
  const fraction = (value % STROOPS_PER_XLM).toString().padStart(7, '0')
  return `${whole}.${fraction}`.replace(/\.?0+$/, '')
}

function normalizeRecord(record = {}) {
  const amount = record.amount ?? record.amount_stroops ?? 0

  return {
    from: String(record.from || ''),
    to: String(record.to || ''),
    amountStroops: amount.toString(),
    memo: String(record.memo || ''),
    timestamp: Number(record.timestamp || 0),
  }
}

async function buildContractTransaction(sourcePublicKey, methodName, args = []) {
  const contractId = requireContractId()
  const sourceAccount = await server.getAccount(sourcePublicKey)
  const contract = new Contract(contractId)

  return new TransactionBuilder(sourceAccount, {
    fee: String(BASE_FEE),
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call(methodName, ...args))
    .setTimeout(60)
    .build()
}

async function pollTransaction(hash) {
  const startedAt = Date.now()

  while (Date.now() - startedAt < POLL_TIMEOUT_MS) {
    const response = await server.getTransaction(hash)

    if (response.status === 'SUCCESS') {
      return {
        status: 'success',
        hash: response.txHash || hash,
        ledger: response.ledger,
      }
    }

    if (response.status === 'FAILED') {
      throw new Error('The Soroban contract transaction failed on-chain.')
    }

    await sleep(POLL_INTERVAL_MS)
  }

  return {
    status: 'pending-timeout',
    hash,
    message:
      'The contract call is still pending. Check Stellar Expert for the final result.',
  }
}

export async function recordPaymentOnChain({
  from,
  to,
  amount,
  memo,
  signTransaction,
}) {
  const args = [
    nativeToScVal(Address.fromString(from), { type: 'address' }),
    nativeToScVal(Address.fromString(to), { type: 'address' }),
    nativeToScVal(xlmToStroops(amount), { type: 'i128' }),
    nativeToScVal(memo || '', { type: 'string' }),
  ]

  const transaction = await buildContractTransaction(from, 'record_payment', args)
  const preparedTransaction = await server.prepareTransaction(transaction)
  const signedXdr = await signTransaction(
    preparedTransaction.toXDR(),
    Networks.TESTNET,
    from
  )
  const signedTransaction = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET)
  const submitted = await server.sendTransaction(signedTransaction)

  if (submitted.status === 'ERROR' || submitted.status === 'TRY_AGAIN_LATER') {
    throw new Error(`Soroban RPC returned ${submitted.status}.`)
  }

  return pollTransaction(submitted.hash)
}

async function readContract(sourcePublicKey, methodName, args = []) {
  const transaction = await buildContractTransaction(sourcePublicKey, methodName, args)
  const simulation = await server.simulateTransaction(transaction)

  if (simulation.error) {
    throw new Error(simulation.error)
  }

  if (!simulation.result?.retval) {
    return null
  }

  return scValToNative(simulation.result.retval)
}

export async function getPayments(sourcePublicKey) {
  const payments = await readContract(sourcePublicKey, 'get_payments')
  return Array.isArray(payments) ? payments.map(normalizeRecord) : []
}

export async function getPaymentsBySender(sourcePublicKey, sender) {
  const payments = await readContract(sourcePublicKey, 'get_payments_by_sender', [
    nativeToScVal(Address.fromString(sender), { type: 'address' }),
  ])

  return Array.isArray(payments) ? payments.map(normalizeRecord) : []
}

export async function getInitialPaymentEventLedger() {
  const latest = await server.getLatestLedger()
  return Math.max(Number(latest.sequence || 1), 1)
}

export async function fetchPaymentTrackerEvents(startLedger) {
  const contractId = requireContractId()
  const latest = await server.getLatestLedger()
  const endLedger = Number(latest.sequence || startLedger)

  if (startLedger > endLedger) {
    return { events: [], nextLedger: startLedger }
  }

  const response = await server.getEvents({
    startLedger,
    endLedger,
    filters: [
      {
        type: 'contract',
        contractIds: [contractId],
      },
    ],
    limit: 25,
  })

  const events = (response.events || []).map((event) => {
    const topics = (event.topic || []).map((topic) => scValToNative(topic))
    const record = normalizeRecord(scValToNative(event.value))

    return {
      id: event.id,
      type: String(topics[0] || 'payment'),
      topics: topics.map((topic) => String(topic)),
      record,
      ledger: event.ledger,
      ledgerClosedAt: event.ledgerClosedAt,
      txHash: event.txHash,
    }
  })

  return {
    events,
    nextLedger: endLedger + 1,
  }
}
