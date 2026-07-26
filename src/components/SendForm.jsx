import { useMemo, useState } from 'react'

function shortAddress(value) {
  if (!value) return ''
  return `${value.slice(0, 8)}…${value.slice(-4)}`
}

export default function SendForm({
  publicKey,
  balance,
  onSend,
  sending,
  txState,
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

    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setLocalError('Enter a valid positive amount.')
      return
    }

    if (parsedAmount > Number(balance)) {
      setLocalError('The amount exceeds your current balance.')
      return
    }

    await onSend(destination.trim(), String(parsedAmount), memo.trim())
  }

  return (
    <section className="card form-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Send payment</p>
          <h2>Testnet transfer</h2>
        </div>
        <p className="helper-text">No secret key is ever requested in the UI.</p>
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
          {sending ? 'Submitting…' : 'Send payment'}
        </button>
      </form>

      {txState.status === 'pending' ? (
        <div className="status-box pending">
          <p>{txState.message || 'Building and submitting your transaction…'}</p>
        </div>
      ) : null}

      {txState.status === 'success' ? (
        <div className="status-box success">
          <p>Payment confirmed.</p>
          <a
            href={`https://stellar.expert/explorer/testnet/tx/${txState.hash}`}
            target="_blank"
            rel="noreferrer"
          >
            View transaction on Stellar Expert
          </a>
        </div>
      ) : null}

      {txState.status === 'error' ? (
        <div className="status-box error">
          <p>{txState.message || 'The payment could not be completed.'}</p>
        </div>
      ) : null}

      <div className="meta-info">
        <span>Connected wallet:</span>
        <span className="mono">{publicKey ? shortAddress(publicKey) : 'Not connected'}</span>
      </div>
    </section>
  )
}
