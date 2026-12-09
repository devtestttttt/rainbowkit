import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBrowserWalletList } from './getBrowserWalletList';

afterEach(() => vi.unstubAllGlobals());

const options = { appName: 'Discovery', projectId: '' };
function installed() {
  return getBrowserWalletList('')
    ?.flatMap((group) => group.wallets.map((wallet) => wallet(options)))
    .filter((wallet) => wallet.installed);
}

describe('legacy browser wallet options', () => {
  it('keeps distinct providers, uses their own display metadata, and ignores the MetaMask compatibility flag', () => {
    const icon = 'data:image/png;base64,AQ==';
    const first = { isMetaMask: true, info: { name: 'Cedar', icon } };
    const second = { isMetaMask: true, name: 'Larch' };
    vi.stubGlobal('ethereum', { providers: [first, first, second] });
    const wallets = installed();
    expect(wallets?.map((wallet) => wallet.name)).toEqual(['Cedar', 'Larch']);
    expect(wallets?.[0].iconUrl).toBe(icon);
    expect(wallets?.[0].id).not.toBe(wallets?.[1].id);
  });

  it('numbers only unnamed wallets and does not assign a brand based on isMetaMask', () => {
    vi.stubGlobal('ethereum', {
      providers: [
        { isMetaMask: true },
        { name: 'Cedar' },
        { isMetaMask: true },
      ],
    });
    expect(installed()?.map((wallet) => wallet.name)).toEqual([
      'Browser Wallet 1',
      'Cedar',
      'Browser Wallet 2',
    ]);
  });
});
