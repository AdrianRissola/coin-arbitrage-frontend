import React from 'react';
import {
  render,
  screen,
  within,
  queryAllByAttribute,
} from '@testing-library/react';
import MarketsArbitrage from '../../../components/MarketsArbitrage';
import helper from '../../../helper';
import { pairMap } from '../support/ui-fixtures';
import { expectRenderFailure } from '../support/ui-runtime';

const headers = (container) =>
  queryAllByAttribute('class', container, 'card-header').map(
    (node) => node.textContent
  );

test('market pair cards sort keys while the unconditional best card uses insertion order', () => {
  const { container } = render(<MarketsArbitrage arbitrages={pairMap()} />);
  expect(headers(container)).toEqual([
    'Best Arbitrage',
    'Alpha-Beta',
    'Alpha-Gamma',
    'Beta-Gamma',
  ]);
  expect(
    within(screen.getAllByRole('table')[0]).getByText('56.3% USDT')
  ).toBeInTheDocument();
});

test('best card is not recalculated from the highest percentage in a supplied map', () => {
  const data = pairMap();
  render(
    <MarketsArbitrage
      arbitrages={{
        'Beta-Gamma': data['Beta-Gamma'],
        'Alpha-Gamma': data['Alpha-Gamma'],
      }}
      marketFilter="missing"
    />
  );
  expect(screen.getAllByRole('table')).toHaveLength(1);
  expect(screen.getByText('25% USDT')).toBeInTheDocument();
});

test.each([
  [{ marketFilter: 'bEtA' }, ['Best Arbitrage', 'Alpha-Beta', 'Beta-Gamma']],
  [{ marketsFilter: ['Alpha', 'Gamma'] }, ['Best Arbitrage', 'Alpha-Gamma']],
  [{ marketsFilter: [] }, ['Best Arbitrage']],
  [
    { minProfitFilter: 20 },
    ['Best Arbitrage', 'Alpha-Beta', 'Alpha-Gamma', 'Beta-Gamma'],
  ],
  [{ minProfitFilter: '25.01' }, ['Best Arbitrage', 'Alpha-Gamma']],
  [{ minProfitFilter: 100 }, ['Best Arbitrage']],
])(
  'market filter combination %j preserves best-card bypass and pair inclusion',
  (filters, expected) => {
    const { container } = render(
      <MarketsArbitrage arbitrages={pairMap()} {...filters} />
    );
    expect(headers(container)).toEqual(expected);
  }
);

test('the real unavailable helper becomes a non-profitable message card rather than invented error UI', () => {
  const { container } = render(
    <MarketsArbitrage
      arbitrages={helper.arbitrageNotAvailable('BTC-USDT')}
      marketsFilter={[]}
    />
  );
  expect(headers(container)).toEqual(['Arbitrage not available for: BTC-USDT']);
  expect(screen.getAllByText('Non Profitable')).toHaveLength(1);
});

test.each([null, {}])(
  'missing/empty market map %p retains its existing render failure',
  (data) => {
    expectRenderFailure(
      <MarketsArbitrage arbitrages={data} />,
      /arbitrage_not_available|transactions/
    );
  }
);
