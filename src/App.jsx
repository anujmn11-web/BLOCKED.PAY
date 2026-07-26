import { useCallback, useEffect, useState } from 'react'
import './App.css'
import Header from './components/Header'
import MonthlyLedger from './components/MonthlyLedger'
import SendForm from './components/SendForm'
import WalletPanel from './components/WalletPanel'
import { connectWallet, disconnectWallet, signTransactionXdr } from './lib/freighter'
import {
  NETWORK_PASSPHRASE,
  buildPaymentTransaction,
  fetchXlmBalance,
  fundWithFriendbot,
  isValidStellarAddress,
  submitSignedTransaction,
} from './lib/stellar'
import { getCurrentMonthSummary, getEntries, recordSpend } from './lib/ledger'

function formatErrorMessage(error, fallback) {
  if (error?.response?.data?.extras?.result_codes?.operations?.length) {
    return error.response.data.extras.result_codes.operations.join(', ')
  }

  if (error?.message) {
    return error.message
  }

  return fallback
}

export default function App() {
  const [publicKey, setPublicKey] = useState('')
  const [balance, setBalance] = useState('0')
  const [balanceStatus, setBalanceStatus] = useState('idle')
  const [connecting, setConnecting] = useState(false)
  const [funding, setFunding] = useState(false)
  const [sending, setSending] = useState(false)
  const [walletMessage, setWalletMessage] = useState('')
  const [txState, setTxState] = useState({ status: 'idle' })
  const [ledgerEntries, setLedgerEntries] = useState([])
  const [ledgerSummary, setLedgerSummary] = useState({ total: 0, count: 0 })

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
      setWalletMessage(formatErrorMessage(error, 'Unable to refresh balance.'))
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

    try {
      const address = await connectWallet()
      setPublicKey(address)
    } catch (error) {
      setWalletMessage(formatErrorMessage(error, 'Unable to connect your wallet.'))
      setPublicKey('')
    } finally {
      setConnecting(false)
    }
  }

  const handleDisconnect = () => {
    disconnectWallet()
    setPublicKey('')
    setBalance('0')
    setBalanceStatus('idle')
    setWalletMessage('')
    setTxState({ status: 'idle' })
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
      setWalletMessage(formatErrorMessage(error, 'Friendbot funding failed.'))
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
    setTxState({ status: 'pending', message: 'Building, signing, and submitting the payment…' })

    try {
      const xdr = await buildPaymentTransaction(publicKey, destination, amount)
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
      setTxState({ status: 'success', hash: result.hash })
      await refreshBalance(publicKey)
    } catch (error) {
      setTxState({
        status: 'error',
        message: formatErrorMessage(error, 'The payment could not be completed.'),
      })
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
          />
          <MonthlyLedger
            publicKey={publicKey}
            summary={ledgerSummary}
            entries={ledgerEntries}
          />
        </div>
      </div>
    </div>
  )
}
