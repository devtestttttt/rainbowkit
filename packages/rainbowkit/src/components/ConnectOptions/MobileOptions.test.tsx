import { act, screen, waitFor } from '@testing-library/react';
import user from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { mainnet } from 'wagmi/chains';
import { renderWithProviders } from '../../../test';
import type { WalletConnector } from '../../wallets/useWalletConnectors';
import { MobileOptions, WalletButton } from './MobileOptions';

const connectMock = vi.fn(() => Promise.reject(new Error('rejected')));

const failingWallet: WalletConnector = {
  id: 'mock',
  name: 'Mock',
  iconUrl: '',
  iconBackground: '#fff',
  ready: true,
  connect: connectMock,
  recent: false,
} as unknown as WalletConnector;

describe('<WalletButton />', () => {
  it('catches rejected connect() calls', async () => {
    const unhandled = vi.fn();
    window.addEventListener('unhandledrejection', unhandled);

    renderWithProviders(
      <WalletButton wallet={failingWallet} onClose={() => {}} />,
      {
        chains: [mainnet],
      },
    );

    const button = screen.getByTestId('rk-wallet-option-mock');
    await user.click(button);

    await waitFor(() => {
      expect(connectMock).toHaveBeenCalled();
      expect(unhandled).not.toHaveBeenCalled();
    });

    window.removeEventListener('unhandledrejection', unhandled);
  });
});

describe('<MobileOptions />', () => {
  it('shows newly announced wallets with their own names and icons', async () => {
    await act(async () => {
      renderWithProviders(<MobileOptions onClose={() => {}} />, {
        chains: [mainnet],
      });
    });
    for (const name of ['Cedar', 'Larch']) {
      const rdns = `example.${name.toLowerCase()}`;
      const icon = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg"><title>${name}</title></svg>`)}`;
      await act(async () => {
        window.dispatchEvent(
          new CustomEvent('eip6963:announceProvider', {
            detail: {
              info: { name, rdns, icon, uuid: crypto.randomUUID() },
              provider: {
                request: vi.fn(),
                on: vi.fn(),
                removeListener: vi.fn(),
              },
            },
          }),
        );
      });
      const button = await screen.findByRole('button', { name });
      await waitFor(() =>
        expect(button.querySelector('img')).toHaveAttribute('src', icon),
      );
    }
  });
});
