function formatBalance(balance) {
  const value = Number(balance)
  if (!Number.isFinite(value)) {
    return '0.000000'
  }

  return value.toLocaleString(undefined, {
    maximumFractionDigits: 7,
    minimumFractionDigits: 0,
  })
}

export default function WalletPanel({
  publicKey,
  balance,
  balanceStatus,
  onConnect,
  onDisconnect,
  onFund,
  connecting,
  funding,
  error,
}) {
  if (!publicKey) {
    return (
      <section className="card panel">
        <div className="panel-top">
          <div>
            <p className="eyebrow">Wallet</p>
            <h2>Connect your Freighter wallet</h2>
          </div>
          <button className="primary-btn" onClick={onConnect} disabled={connecting}>
            {connecting ? 'Connecting…' : 'Connect Wallet'}
          </button>
        </div>
        <p className="helper-text">
          The app targets Stellar Testnet only. Freighter must be installed and set to
          Test Net.
        </p>
        {error ? <p className="error-text">{error}</p> : null}
      </section>
    )
  }

  return (
    <section className="card panel connected">
      <div className="panel-top">
        <div>
          <p className="eyebrow">Connected wallet</p>
          <h2 className="mono">{publicKey}</h2>
        </div>
        <button className="secondary-btn" onClick={onDisconnect}>
          Disconnect
        </button>
      </div>

      <div className="balance-row">
        <div>
          <p className="eyebrow">Balance</p>
          <p className="balance-value">{formatBalance(balance)} XLM</p>
        </div>
        <div className="balance-status">
          {balanceStatus === 'loading' ? (
            <span>Refreshing…</span>
          ) : balanceStatus === 'not-funded' ? (
            <span className="status-pill warning">Not funded yet</span>
          ) : balanceStatus === 'error' ? (
            <span className="status-pill error">Unable to refresh</span>
          ) : (
            <span className="status-pill success">Ready</span>
          )}
        </div>
      </div>

      {balanceStatus === 'not-funded' ? (
        <div className="funding-row">
          <p className="helper-text">
            This account has no Testnet balance yet. Fund it with Friendbot to start
            sending payments.
          </p>
          <button className="secondary-btn" onClick={onFund} disabled={funding}>
            {funding ? 'Funding…' : 'Fund with Friendbot'}
          </button>
        </div>
      ) : null}

      {error ? <p className="error-text">{error}</p> : null}
    </section>
  )
}
