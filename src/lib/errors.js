export const ErrorCategory = {
  WALLET_NOT_FOUND: 'wallet-not-found',
  USER_REJECTED: 'user-rejected',
  INSUFFICIENT_BALANCE: 'insufficient-balance',
  NETWORK_RPC: 'network-rpc',
  INVALID_ADDRESS: 'invalid-address',
  DESTINATION_NOT_FOUND: 'destination-not-found',
  UNKNOWN: 'unknown',
}

const CATEGORY_MESSAGES = {
  [ErrorCategory.WALLET_NOT_FOUND]:
    'That wallet is not installed or is not available in this browser. Choose another wallet or install the selected wallet extension.',
  [ErrorCategory.USER_REJECTED]:
    'The request was cancelled in your wallet. Nothing was submitted to the network.',
  [ErrorCategory.INSUFFICIENT_BALANCE]:
    'This wallet does not have enough XLM to cover the amount, fees, and the Stellar minimum reserve.',
  [ErrorCategory.NETWORK_RPC]:
    'The Stellar network service could not be reached. Check your connection and try again in a moment.',
  [ErrorCategory.INVALID_ADDRESS]:
    'The destination address is invalid. Stellar public keys must start with G and contain exactly 56 valid characters.',
  [ErrorCategory.DESTINATION_NOT_FOUND]:
    'The destination account does not exist on Stellar Testnet yet. Fund the destination address with Friendbot first.',
  [ErrorCategory.UNKNOWN]:
    'Something went wrong. Please try again, or check the transaction in Stellar Expert if it was already submitted.',
}

function collectText(error) {
  const parts = []

  if (!error) return ''

  if (typeof error === 'string') {
    parts.push(error)
  } else {
    if (error.name) parts.push(error.name)
    if (error.message) parts.push(error.message)
    if (error.code) parts.push(String(error.code))
    if (error.status) parts.push(String(error.status))
    if (error.statusText) parts.push(error.statusText)
    if (error.error) parts.push(String(error.error))

    const resultCodes = error?.response?.data?.extras?.result_codes
    if (resultCodes) {
      if (resultCodes.transaction) parts.push(String(resultCodes.transaction))
      if (Array.isArray(resultCodes.operations)) {
        parts.push(resultCodes.operations.join(' '))
      }
    }

    const responseData = error?.response?.data
    if (responseData?.title) parts.push(responseData.title)
    if (responseData?.detail) parts.push(responseData.detail)
    if (responseData?.message) parts.push(responseData.message)

    if (!parts.length && typeof error === 'object') {
      try {
        parts.push(
          JSON.stringify(error, (_key, value) =>
            typeof value === 'bigint' ? value.toString() : value
          )
        )
      } catch (_) {
        parts.push(String(error))
      }
    }
  }

  return parts.filter(Boolean).join(' ').toLowerCase()
}

export function classifyError(error, fallbackMessage) {
  const text = collectText(error)

  let category = ErrorCategory.UNKNOWN

  if (/not installed|not available|not found in browser|unsupported|cannot be detected/.test(text)) {
    category = ErrorCategory.WALLET_NOT_FOUND
  } else if (/reject|declin|cancel|denied|dismiss/.test(text)) {
    category = ErrorCategory.USER_REJECTED
  } else if (
    /insufficient|underfunded|below minimum reserve|minimum reserve|op_underfunded|tx_insufficient_balance/.test(
      text
    )
  ) {
    category = ErrorCategory.INSUFFICIENT_BALANCE
  } else if (
    /timeout|timed out|failed to fetch|network|unreachable|rpc|horizon|soroban|econn|etimedout|503|504/.test(
      text
    )
  ) {
    category = ErrorCategory.NETWORK_RPC
  } else if (
    /op_no_destination|destination account does not exist|no_destination/.test(text)
  ) {
    category = ErrorCategory.DESTINATION_NOT_FOUND
  } else if (
    /invalid|checksum|strkey|public key|encoding|base32/.test(text)
  ) {
    category = ErrorCategory.INVALID_ADDRESS
  }

  return {
    category,
    message:
      category === ErrorCategory.UNKNOWN && fallbackMessage
        ? fallbackMessage
        : CATEGORY_MESSAGES[category],
  }
}

export function getErrorMessage(error, fallbackMessage) {
  return classifyError(error, fallbackMessage).message
}
