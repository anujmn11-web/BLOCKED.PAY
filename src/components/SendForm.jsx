import { useMemo, useState } from 'react'
import { isValidStellarAddress } from '../lib/stellar'

function shortAddress(value) {
  if (!value) return ''
  return `${value.slice(0, 8)}...${value.slice(-4)}`
}

function TransactionStatus({ title, state }) {
  if (!state || state.status === 'idle') return null

  const explorerLink = state.hash
    ? `https://stellar.expert/explorer/testnet/tx/${state.hash}`
    : ''

  return (
    <div className={`status-box ${state.status}`}>
      <p>
        <strong>{title}</strong>
      </p>
      <p>{state.message || 'Waiting for the network to respond.'}</p>
      {state.hash ? (
        <a href={explorerLink} target="_blank" rel="noreferrer">
          {shortAddress(state.hash)} on Stellar Expert
        </a>
      ) : null}
    </div>
  )
}

export default function SendForm({
  publicKey,
  balance,
  onSend,
  sending,
  txState,
  contractTxState,
  contractConfigured,
  balanceStatus,
}) {
  const [destination, setDestination] = useState('')
  const [amount, setAmount] = useState('')
  const [memo, setMemo] = useState('')
  const [localError, setLocalError] = useState('')

  const canSend = useMemo(() => {
    return Boolean(publicKey) && balanceStatus === 'ready' && Number(balance) > 0
  }, [balance, balanceStatus, publicKey])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLocalError('')

    if (!publicKey) {
      setLocalError('Connect your wallet before sending a payment.')
      return
    }

    if (!destination.trim()) {
      setLocalError('Enter a Stellar destination address.')
      return
    }

    if (!isValidStellarAddress(destination.trim())) {
      setLocalError('Please enter a valid 56-character Stellar public key starting with G.')
      return
    }

    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setLocalError('Enter a valid positive amount.')
      return
    }

    if (!/^\d+(\.\d{1,7})?$/.test(amount.trim())) {
      setLocalError('Enter an XLM amount with no more than 7 decimal places.')
      return
    }

    if (parsedAmount > Number(balance)) {
      setLocalError('The amount exceeds your current balance.')
      return
    }

    await onSend(destination.trim(), amount.trim(), memo.trim())
  }

  return (
    <section className="card form-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Send payment</p>
          <h2>Testnet transfer</h2>
        </div>
        <p className="helper-text">
          {contractConfigured
            ? 'Successful payments are also logged by the Payment Tracker contract.'
            : 'The XLM payment flow works before the contract is deployed.'}
        </p>
      </div>

      <form className="form-stack" onSubmit={handleSubmit}>
        <label className="field">
          <span>Destination address</span>
          <input
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            placeholder="G..."
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span>Amount (XLM)</span>
          <input
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0.10"
            inputMode="decimal"
          />
        </label>

        <label className="field">
          <span>Memo (optional)</span>
          <input
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
            placeholder="For testing"
            maxLength={28}
          />
        </label>

        {localError ? <p className="error-text">{localError}</p> : null}

        <button className="primary-btn" type="submit" disabled={sending || !canSend}>
          {sending ? 'Submitting...' : 'Send payment'}
        </button>
      </form>

      <TransactionStatus title="XLM payment" state={txState} />
      <TransactionStatus title="Contract record" state={contractTxState} />

      <div className="meta-info">
        <span>Connected wallet:</span>
        <span className="mono">{publicKey ? shortAddress(publicKey) : 'Not connected'}</span>
      </div>
    </section>
  )
}
