import {
  getAddress,
  isConnected,
  requestAccess,
  signTransaction as signFreighterTransaction,
} from '@stellar/freighter-api'

const isEmbeddedBrowser = () => {
  if (typeof navigator === 'undefined') return false
  return /Code\/|Electron|HeadlessChrome/i.test(navigator.userAgent)
}

export async function checkFreighterInstalled() {
  if (typeof window === 'undefined') {
    return {
      installed: false,
      message: 'Freighter wallet detection requires a browser environment.',
    }
  }

  if (window.freighter) {
    return { installed: true, message: '' }
  }

  if (isEmbeddedBrowser()) {
    return {
      installed: false,
      message:
        'Freighter cannot be detected in the embedded VS Code browser. Open the app in a supported browser like Chrome or Edge with Freighter installed and switched to Test Net.',
    }
  }

  return {
    installed: true,
    message: '',
  }
}

export async function connectWallet() {
  const { installed, message } = await checkFreighterInstalled()
  if (!installed) {
    throw new Error(message || 'Freighter wallet is not installed.')
  }

  try {
    const accessResult = await requestAccess()
    if (accessResult?.error) {
      throw new Error(accessResult.error)
    }

    const addressResult = await getAddress()
    if (addressResult?.error) {
      throw new Error(addressResult.error)
    }

    if (!addressResult.address) {
      throw new Error('No public address was returned by Freighter.')
    }

    return addressResult.address
  } catch (error) {
    throw new Error(error?.message || 'Unable to connect Freighter wallet.')
  }
}

export async function signTransactionXdr(xdr, networkPassphrase, address) {
  // Ensure the site has permission first - `requestAccess()` will prompt the
  // user to allow the site if needed. Calling this before signing prevents
  // Freighter from opening a confirm dialog that disallows signing because
  // the site hasn't been allowed yet.
  try {
    try {
      await requestAccess()
    } catch (_) {
      // ignore; requestAccess may return an error if the user dismisses the prompt
    }

    const result = await signFreighterTransaction(xdr, {
      networkPassphrase,
      address,
    })

    if (result?.error) {
      throw new Error(result.error)
    }

    if (!result?.signedTxXdr) {
      throw new Error('The transaction could not be signed.')
    }

    return result.signedTxXdr
  } catch (error) {
    throw new Error(error?.message || 'The payment could not be signed.')
  }
}

export function disconnectWallet() {
  // Freighter does not expose a true server-side disconnect API. This is an app-side
  // state reset only, which is why the UI can still appear disconnected immediately.
  return true
}
