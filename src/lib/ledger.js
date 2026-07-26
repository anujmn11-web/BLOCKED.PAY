const STORAGE_PREFIX = 'wallet-balance-checker-ledger'

function storageKey(address) {
  return `${STORAGE_PREFIX}:${address}`
}

export function recordSpend(address, entry) {
  if (!address) return

  const existing = JSON.parse(localStorage.getItem(storageKey(address)) || '[]')
  const nextEntries = [...existing, entry]
  localStorage.setItem(storageKey(address), JSON.stringify(nextEntries))
}

export function getEntries(address) {
  if (!address) return []
  const entries = JSON.parse(localStorage.getItem(storageKey(address)) || '[]')
  return entries.sort((left, right) => new Date(right.timestamp) - new Date(left.timestamp))
}

export function getCurrentMonthSummary(address) {
  const entries = getEntries(address)
  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

  const currentMonthEntries = entries.filter((entry) => new Date(entry.timestamp) >= startOfMonth)
  const total = currentMonthEntries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0)

  return {
    total,
    count: currentMonthEntries.length,
  }
}
