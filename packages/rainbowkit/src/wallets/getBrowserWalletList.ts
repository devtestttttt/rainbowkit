import type { EIP1193Provider } from 'viem';
import { createConnector } from 'wagmi';
import { injected } from 'wagmi/connectors';
import type { Wallet, WalletList } from './Wallet';
import {
  base,
  injectedWallet,
  rabbyWallet,
  rainbowWallet,
  safeWallet,
  walletConnectWallet,
} from './walletConnectors';

type WalletDisplayInfo = { name?: unknown; icon?: unknown };
type ExtensionProvider = EIP1193Provider &
  WalletDisplayInfo & {
    info?: WalletDisplayInfo;
    providerInfo?: WalletDisplayInfo;
    isOkxWallet?: true;
    isOKExWallet?: true;
    isRabby?: true;
    isTokenPocket?: true;
    isBitKeep?: true;
    isBitgetWallet?: true;
    providers?: ExtensionProvider[];
  };

// Old injectors sometimes attach display metadata directly to the provider.
// Use it only for presentation. Connection targets stay bound to their objects.
function legacyDisplay(provider: ExtensionProvider) {
  const sources = [provider.info, provider.providerInfo, provider];
  const name = sources
    .map((s) => s?.name)
    .find(
      (value): value is string => typeof value === 'string' && !!value.trim(),
    );
  const icon = sources
    .map((s) => s?.icon)
    .find(
      (value): value is string =>
        typeof value === 'string' &&
        /^(?:data:image\/(?:png|jpeg|gif|webp|avif|svg\+xml|x-icon)(?:;[^,]*)?,|(?:https|chrome-extension|moz-extension|safari-web-extension):\/\/)/i.test(
          value,
        ),
    );
  return { provider, name: name?.trim(), icon };
}

function extension(
  id: string,
  name: string,
  rdns: string | undefined,
  downloadUrl: string | undefined,
  provider: ExtensionProvider | undefined,
  iconUrl: Wallet['iconUrl'],
): () => Wallet {
  return () => ({
    id,
    name,
    rdns,
    iconUrl,
    iconBackground: '#fff',
    installed: !!provider,
    downloadUrls: downloadUrl
      ? { browserExtension: downloadUrl, mobile: downloadUrl }
      : undefined,
    createConnector: (details) =>
      createConnector((config) => ({
        ...injected({ target: { id, name, provider: () => provider } })(config),
        // The picker can match this fallback to a later EIP-6963 announcement.
        legacyProvider: provider,
        ...details,
      })),
  });
}

// EIP-6963 wallets are discovered by wagmi. These entries also support legacy
// injection and show installation links when no extension is available.
export function getBrowserWalletList(
  projectId: string,
): WalletList | undefined {
  const { ethereum, okxwallet, tokenpocket, bitkeep, bitgetWallet } = (
    typeof window === 'undefined' ? {} : window
  ) as {
    ethereum?: ExtensionProvider;
    okxwallet?: ExtensionProvider;
    tokenpocket?: { ethereum?: ExtensionProvider };
    bitkeep?: { ethereum?: ExtensionProvider };
    bitgetWallet?: { ethereum?: ExtensionProvider };
  };
  const providers = ethereum?.providers?.length
    ? ethereum.providers
    : ethereum
      ? [ethereum]
      : [];
  const okx =
    okxwallet ?? providers.find((p) => p.isOkxWallet || p.isOKExWallet);
  const tokenPocket =
    tokenpocket?.ethereum ?? providers.find((p) => p.isTokenPocket);
  const bitget =
    bitgetWallet?.ethereum ??
    bitkeep?.ethereum ??
    providers.find((p) => p.isBitKeep || p.isBitgetWallet);
  if (projectId && !providers.length && !okx && !tokenPocket && !bitget)
    return undefined;
  const knownBrand = (p: ExtensionProvider) =>
    p === okx ||
    p === tokenPocket ||
    p === bitget ||
    p.isOkxWallet ||
    p.isOKExWallet ||
    p.isTokenPocket ||
    p.isBitKeep ||
    p.isBitgetWallet ||
    p.isRabby;
  const legacy = [...new Set(providers)]
    .filter((p) => !knownBrand(p))
    .map(legacyDisplay);
  const browserWallet = injectedWallet();
  const unnamed = legacy.filter((wallet) => !wallet.name);
  const legacyWallets = legacy.map((wallet, index) =>
    extension(
      index === 0 ? browserWallet.id : `${browserWallet.id}-${index + 1}`,
      wallet.name ??
        (unnamed.length > 1
          ? `${browserWallet.name} ${unnamed.indexOf(wallet) + 1}`
          : browserWallet.name),
      undefined,
      undefined,
      wallet.provider,
      wallet.icon ?? browserWallet.iconUrl,
    ),
  );
  const wallets = [
    ...(tokenPocket
      ? [
          extension(
            'tokenPocket',
            'TokenPocket',
            'pro.tokenpocket',
            undefined,
            tokenPocket,
            async () =>
              (
                await import(
                  './walletConnectors/tokenPocketWallet/tokenPocketWallet.svg'
                )
              ).default,
          ),
        ]
      : []),
    ...(bitget
      ? [
          extension(
            'bitget',
            'Bitget Wallet',
            'com.bitget.web3',
            undefined,
            bitget,
            async () =>
              (await import('./walletConnectors/bitgetWallet/bitgetWallet.svg'))
                .default,
          ),
        ]
      : []),
    ...legacyWallets,
    ...(!legacy.length
      ? [
          extension(
            'metaMask',
            'MetaMask',
            'io.metamask',
            'https://metamask.io/download/',
            undefined,
            async () =>
              (
                await import(
                  './walletConnectors/metaMaskWallet/metaMaskWallet.svg'
                )
              ).default,
          ),
        ]
      : []),
    extension(
      'okx',
      'OKX Wallet',
      'com.okex.wallet',
      'https://web3.okx.com/download',
      okx,
      async () =>
        (await import('./walletConnectors/okxWallet/okxWallet.svg')).default,
    ),
    rabbyWallet,
    ...(projectId
      ? [safeWallet, rainbowWallet, base, walletConnectWallet]
      : []),
  ];
  return [{ groupName: 'Popular', wallets }];
}
