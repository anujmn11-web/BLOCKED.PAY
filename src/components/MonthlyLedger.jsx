function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function MonthlyLedger({ summary, entries, publicKey }) {
  return (
    <section className="card ledger-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Monthly ledger</p>
          <h2>This month</h2>
        </div>
        <p className="helper-text">Local convenience only — not an on-chain record.</p>
      </div>

      <div className="ledger-summary">
        <div>
          <p className="eyebrow">Total spent</p>
          <p className="balance-value">{summary.total.toFixed(7)} XLM</p>
        </div>
        <div>
          <p className="eyebrow">Transactions</p>
          <p className="balance-value">{summary.count}</p>
        </div>
      </div>

      <div className="ledger-list">
        {!publicKey ? (
          <p className="helper-text">Connect a wallet to load this month’s entries.</p>
        ) : entries.length === 0 ? (
          <p className="helper-text">No transactions recorded yet for this wallet this month.</p>
        ) : (
          entries.map((entry) => (
            <article key={entry.hash} className="ledger-item">
              <div>
                <p className="mono">{entry.destination}</p>
                <p className="helper-text">
                  {entry.memo ? `${entry.memo} · ` : ''}
                  {formatDate(entry.timestamp)}
                </p>
              </div>
              <div className="ledger-amount">
                <p>{entry.amount} XLM</p>
                <p className="helper-text">{entry.hash.slice(0, 12)}…</p>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  )
}
