import {
  Networks as WalletKitNetworks,
  StellarWalletsKit,
} from '@creit.tech/stellar-wallets-kit'
import { defaultModules } from '@creit.tech/stellar-wallets-kit/modules/utils'

let initialized = false

export const WALLET_KIT_NETWORK = WalletKitNetworks.TESTNET

function ensureWalletKit() {
  if (initialized) return

  StellarWalletsKit.init({
    modules: defaultModules(),
    network: WALLET_KIT_NETWORK,
    authModal: {
      showInstallLabel: true,
      hideUnsupportedWallets: false,
    },
  })

  initialized = true
}

export function getSelectedWalletName() {
  ensureWalletKit()

  try {
    return StellarWalletsKit.selectedModule?.productName || 'Selected wallet'
  } catch (_) {
    return ''
  }
}

export async function connectWallet() {
  ensureWalletKit()

  const { address } = await StellarWalletsKit.authModal()

  if (!address) {
    throw new Error('No public address was returned by the selected wallet.')
  }

  return {
    address,
    walletName: getSelectedWalletName(),
  }
}

export async function disconnectWallet() {
  ensureWalletKit()
  await StellarWalletsKit.disconnect()
}

export async function signTransactionXdr(xdr, networkPassphrase, address) {
  ensureWalletKit()

  const result = await StellarWalletsKit.signTransaction(xdr, {
    networkPassphrase,
    address,
  })

  if (!result?.signedTxXdr) {
    throw new Error('The selected wallet did not return a signed transaction.')
  }

  return result.signedTxXdr
}
