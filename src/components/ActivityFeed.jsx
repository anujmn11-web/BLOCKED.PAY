import { formatStroops } from '../lib/contract'

function shortAddress(value) {
  if (!value) return 'Unknown'
  return `${value.slice(0, 8)}...${value.slice(-4)}`
}

function formatTime(value, fallbackTimestamp) {
  const date = value
    ? new Date(value)
    : fallbackTimestamp
      ? new Date(fallbackTimestamp * 1000)
      : null

  if (!date || Number.isNaN(date.getTime())) {
    return 'Pending ledger time'
  }

  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function ActivityFeed({ configured, events, status, error }) {
  return (
    <section className="card activity-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Live updates</p>
          <h2>Payment Tracker activity</h2>
        </div>
        <span
          className={`status-pill ${
            configured && status !== 'error' ? 'success' : status === 'error' ? 'error' : 'warning'
          }`}
        >
          {!configured
            ? 'Contract not configured'
            : status === 'loading' || status === 'syncing'
              ? 'Syncing'
              : status === 'error'
                ? 'RPC issue'
                : 'Listening'}
        </span>
      </div>

      {!configured ? (
        <p className="helper-text">
          Add VITE_PAYMENT_TRACKER_CONTRACT_ID to .env after deployment to enable
          on-chain event polling.
        </p>
      ) : error ? (
        <p className="error-text">{error}</p>
      ) : events.length === 0 ? (
        <p className="helper-text">
          Waiting for contract events. New payment records will appear here after
          the next polling tick.
        </p>
      ) : (
        <div className="activity-list">
          {events.map((event) => (
            <article key={event.id} className="activity-item">
              <div>
                <p className="activity-title">
                  {formatStroops(event.record.amountStroops)} XLM recorded
                </p>
                <p className="helper-text">
                  {shortAddress(event.record.from)} to {shortAddress(event.record.to)}
                  {event.record.memo ? ` - ${event.record.memo}` : ''}
                </p>
                <p className="helper-text">
                  Ledger {event.ledger} - {formatTime(event.ledgerClosedAt, event.record.timestamp)}
                </p>
              </div>
              {event.txHash ? (
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${event.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View
                </a>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
