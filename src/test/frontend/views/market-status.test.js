import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clone, markets } from '../support/ui-fixtures';
import {
  deferred,
  installTransport,
  loadViews,
  resolveResponse,
} from '../support/ui-runtime';

let views;
beforeAll(async () => {
  views = await loadViews();
});

test('status metadata begins at count zero, then renders sorted links and real connection counts', async () => {
  const pending = deferred();
  installTransport({ markets: [{ deferred: pending }] });
  render(
    <views.MarketStatusView
      marketStatus={{
        connectedMarkets: ['alpha.invalid'],
        disconnectedMarkets: ['beta.invalid - test close'],
      }}
    />
  );
  expect(
    screen.getByRole('columnheader', { name: 'Market (0)' })
  ).toBeInTheDocument();
  expect(screen.getByText(/Connected: 1/)).toHaveTextContent('Disconnected: 1');
  await resolveResponse(pending, clone(markets).reverse());
  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Alpha',
    'Beta',
    'Gamma',
  ]);
  expect(screen.getByRole('link', { name: 'Alpha' })).toHaveAttribute(
    'href',
    'https://alpha.invalid/'
  );
  expect(screen.getByRole('link', { name: 'Alpha' })).toHaveAttribute(
    'rel',
    'noopener noreferrer'
  );
});

test('market metadata expansion changes the existing row button and clipping styles', async () => {
  installTransport();
  render(<views.MarketStatusView darkMode />);
  await screen.findByRole('link', { name: 'Alpha' });
  const row = screen
    .getAllByRole('row')
    .find((candidate) =>
      within(candidate).queryByRole('link', { name: 'Alpha' })
    );
  const clipped = within(row).getByText('BTC-USDT,BTC-USD,ETH-USDT,ETH-USD');
  expect(clipped).toHaveStyle({ height: '1.2rem', overflow: 'hidden' });
  userEvent.click(within(row).getByRole('button', { name: '+' }));
  expect(within(row).getByRole('button', { name: '-' })).toBeInTheDocument();
  expect(clipped).not.toHaveStyle({ height: '1.2rem' });
  userEvent.click(within(row).getByRole('button', { name: '-' }));
  expect(clipped).toHaveStyle({ height: '1.2rem' });
});

test('empty market metadata retains zero rows and default zero connection counts without a spinner', async () => {
  const pending = deferred();
  installTransport({ markets: [{ deferred: pending }] });
  render(<views.MarketStatusView />);
  await resolveResponse(pending, []);
  expect(
    screen.getByRole('columnheader', { name: 'Market (0)' })
  ).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(screen.getByText(/Connected: 0/)).toHaveTextContent('Disconnected: 0');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
