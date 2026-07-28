import { useCallback, useEffect, useState } from 'react'
import './App.css'
import ActivityFeed from './components/ActivityFeed'
import Header from './components/Header'
import MonthlyLedger from './components/MonthlyLedger'
import SendForm from './components/SendForm'
import WalletPanel from './components/WalletPanel'
import {
  fetchPaymentTrackerEvents,
  getInitialPaymentEventLedger,
  isPaymentTrackerConfigured,
  recordPaymentOnChain,
} from './lib/contract'
import { getErrorMessage } from './lib/errors'
import { getCurrentMonthSummary, getEntries, recordSpend } from './lib/ledger'
import {
  NETWORK_PASSPHRASE,
  buildPaymentTransaction,
  fetchXlmBalance,
  fundWithFriendbot,
  isValidStellarAddress,
  submitSignedTransaction,
} from './lib/stellar'
import {
  connectWallet,
  disconnectWallet,
  signTransactionXdr,
} from './lib/wallet'

const PAYMENT_TRACKER_ENABLED = isPaymentTrackerConfigured()

function mergeActivityEvents(existing, incoming) {
  const byId = new Map()

  ;[...incoming, ...existing].forEach((event) => {
    if (event?.id && !byId.has(event.id)) {
      byId.set(event.id, event)
    }
  })

  return Array.from(byId.values())
    .sort((left, right) => Number(right.ledger || 0) - Number(left.ledger || 0))
    .slice(0, 20)
}

export default function App() {
  const [publicKey, setPublicKey] = useState('')
  const [walletName, setWalletName] = useState('')
  const [balance, setBalance] = useState('0')
  const [balanceStatus, setBalanceStatus] = useState('idle')
  const [connecting, setConnecting] = useState(false)
  const [funding, setFunding] = useState(false)
  const [sending, setSending] = useState(false)
  const [walletMessage, setWalletMessage] = useState('')
  const [txState, setTxState] = useState({ status: 'idle' })
  const [contractTxState, setContractTxState] = useState({ status: 'idle' })
  const [ledgerEntries, setLedgerEntries] = useState([])
  const [ledgerSummary, setLedgerSummary] = useState({ total: 0, count: 0 })
  const [activityEvents, setActivityEvents] = useState([])
  const [activityStatus, setActivityStatus] = useState(
    PAYMENT_TRACKER_ENABLED ? 'idle' : 'disabled'
  )
  const [activityError, setActivityError] = useState('')

  const applyLedgerState = useCallback((key) => {
    if (!key) {
      setLedgerEntries([])
      setLedgerSummary({ total: 0, count: 0 })
      return
    }

    setLedgerEntries(getEntries(key))
    setLedgerSummary(getCurrentMonthSummary(key))
  }, [])

  const refreshBalance = useCallback(async (key) => {
    if (!key) {
      setBalance('0')
      setBalanceStatus('idle')
      return
    }

    setBalanceStatus('loading')
    try {
      const result = await fetchXlmBalance(key)
      setBalance(result.balance)
      setBalanceStatus(result.status)
      setWalletMessage('')
    } catch (error) {
      setBalance('0')
      setBalanceStatus('error')
      setWalletMessage(getErrorMessage(error, 'Unable to refresh balance.'))
    }
  }, [])

  useEffect(() => {
    if (!PAYMENT_TRACKER_ENABLED) {
      setActivityStatus('disabled')
      setActivityError('')
      setActivityEvents([])
      return undefined
    }

    let cancelled = false
    let timerId
    let nextLedger

    const tick = async () => {
      if (cancelled) return

      setActivityStatus((current) => (current === 'idle' ? 'loading' : 'syncing'))

      try {
        const startLedger = nextLedger ?? (await getInitialPaymentEventLedger())
        const result = await fetchPaymentTrackerEvents(startLedger)

        if (cancelled) return

        nextLedger = result.nextLedger
        if (result.events.length) {
          setActivityEvents((events) => mergeActivityEvents(events, result.events))
        }
        setActivityError('')
        setActivityStatus('ready')
      } catch (error) {
        if (!cancelled) {
          setActivityError(getErrorMessage(error, 'Unable to sync contract events.'))
          setActivityStatus('error')
        }
      } finally {
        if (!cancelled) {
          timerId = window.setTimeout(tick, 5000)
        }
      }
    }

    tick()

    return () => {
      cancelled = true
      if (timerId) {
        window.clearTimeout(timerId)
      }
    }
  }, [])

  useEffect(() => {
    if (publicKey) {
      refreshBalance(publicKey)
      applyLedgerState(publicKey)
    } else {
      setBalance('0')
      setBalanceStatus('idle')
      applyLedgerState('')
    }
  }, [publicKey, refreshBalance, applyLedgerState])

  const handleConnect = async () => {
    setConnecting(true)
    setWalletMessage('')
    setTxState({ status: 'idle' })
    setContractTxState({ status: 'idle' })

    try {
      const { address, walletName: selectedWalletName } = await connectWallet()
      setPublicKey(address)
      setWalletName(selectedWalletName)
    } catch (error) {
      setWalletMessage(getErrorMessage(error, 'Unable to connect your wallet.'))
      setPublicKey('')
      setWalletName('')
    } finally {
      setConnecting(false)
    }
  }

  const handleDisconnect = async () => {
    try {
      await disconnectWallet()
    } catch (error) {
      setWalletMessage(getErrorMessage(error, 'Unable to disconnect your wallet.'))
    }

    setPublicKey('')
    setWalletName('')
    setBalance('0')
    setBalanceStatus('idle')
    setWalletMessage('')
    setTxState({ status: 'idle' })
    setContractTxState({ status: 'idle' })
    applyLedgerState('')
  }

  const handleFund = async () => {
    if (!publicKey) return

    setFunding(true)
    setWalletMessage('')

    try {
      await fundWithFriendbot(publicKey)
      await refreshBalance(publicKey)
    } catch (error) {
      setWalletMessage(getErrorMessage(error, 'Friendbot funding failed.'))
    } finally {
      setFunding(false)
    }
  }

  const handleSend = async (destination, amount, memo) => {
    if (!publicKey) {
      setWalletMessage('Connect your wallet before sending a payment.')
      return
    }

    if (!isValidStellarAddress(destination)) {
      setTxState({
        status: 'error',
        message: 'Please provide a valid Stellar public key for the destination.',
      })
      return
    }

    setSending(true)
    setTxState({
      status: 'pending',
      message: 'Building, signing, and submitting the XLM payment.',
    })
    setContractTxState(
      PAYMENT_TRACKER_ENABLED
        ? { status: 'idle' }
        : {
            status: 'skipped',
            message:
              'Payment Tracker contract is not configured. The XLM payment can still succeed.',
          }
    )

    try {
      const xdr = await buildPaymentTransaction(publicKey, destination, amount, memo)
      const signedXdr = await signTransactionXdr(xdr, NETWORK_PASSPHRASE, publicKey)
      const result = await submitSignedTransaction(signedXdr)

      recordSpend(publicKey, {
        amount,
        destination,
        hash: result.hash,
        memo,
        timestamp: new Date().toISOString(),
      })

      applyLedgerState(publicKey)
      setTxState({ status: 'success', hash: result.hash, message: 'Payment confirmed.' })
      await refreshBalance(publicKey)

      if (PAYMENT_TRACKER_ENABLED) {
        setContractTxState({
          status: 'pending',
          message: 'Recording the payment in the on-chain Payment Tracker.',
        })

        try {
          const contractResult = await recordPaymentOnChain({
            from: publicKey,
            to: destination,
            amount,
            memo,
            signTransaction: signTransactionXdr,
          })

          if (contractResult.status === 'pending-timeout') {
            setContractTxState({
              status: 'pending-timeout',
              hash: contractResult.hash,
              message: contractResult.message,
            })
          } else {
            setContractTxState({
              status: 'success',
              hash: contractResult.hash,
              message: 'Payment recorded in the on-chain tracker.',
            })
          }
        } catch (error) {
          setContractTxState({
            status: 'error',
            message: getErrorMessage(error, 'The contract record could not be completed.'),
          })
        }
      }
    } catch (error) {
      setTxState({
        status: 'error',
        message: getErrorMessage(error, 'The payment could not be completed.'),
      })
      setContractTxState({ status: 'idle' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="app-shell">
      <div className="app-frame">
        <Header />
        <WalletPanel
          publicKey={publicKey}
          walletName={walletName}
          balance={balance}
          balanceStatus={balanceStatus}
          onConnect={handleConnect}
          onDisconnect={handleDisconnect}
          onFund={handleFund}
          connecting={connecting}
          funding={funding}
          error={walletMessage}
        />
        <div className="grid-layout">
          <SendForm
            publicKey={publicKey}
            balance={balance}
            balanceStatus={balanceStatus}
            onSend={handleSend}
            sending={sending}
            txState={txState}
            contractTxState={contractTxState}
            contractConfigured={PAYMENT_TRACKER_ENABLED}
          />
          <MonthlyLedger
            publicKey={publicKey}
            summary={ledgerSummary}
            entries={ledgerEntries}
          />
        </div>
        <ActivityFeed
          configured={PAYMENT_TRACKER_ENABLED}
          events={activityEvents}
          status={activityStatus}
          error={activityError}
        />
      </div>
    </div>
  )
}
