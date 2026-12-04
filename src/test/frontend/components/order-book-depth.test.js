import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import OrderBookDepth from '../../../components/OrderBookDepth';
import helper from '../../../helper';

const quotes = () => [
  { market: 'Alpha', bid: 100, ask: 101, bidSize: 3, askSize: 1 },
  { market: 'Gamma', bid: 99, ask: 100, bidSize: 1, askSize: 3 },
  { market: 'Delta', bid: 98, ask: 99, bidSize: 4, askSize: 4 },
  { market: 'NoSizes', bid: 98, ask: 99 },
  { market: 'Old', bid: 98, ask: 99, bidSize: 50, askSize: 50, stale: true },
  { market: 'Gone', bid: 98, ask: 99, bidSize: 50, askSize: 50, connected: false },
];
const rows = () =>
  within(screen.getByRole('table', { name: 'Depth by exchange' }))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    );

test('depth totals only count fresh exchanges that report both sizes', () => {
  const depth = helper.orderBookDepth(quotes());
  expect(depth.totalBid).toBe(8);
  expect(depth.totalAsk).toBe(8);
  expect(depth.imbalance).toBe(0);
  expect([depth.counted, depth.total]).toEqual([3, 6]);
  expect(depth.rows.map((row) => row.market)).toEqual(['Delta', 'Alpha', 'Gamma']);
  expect(depth.rows[1].bidShare).toBeCloseTo(3 / 8);
  expect(depth.rows[1].askShare).toBeCloseTo(1 / 8);
  expect(depth.excluded).toEqual([
    { market: 'Gone', reason: 'disconnected' },
    { market: 'NoSizes', reason: 'no sizes' },
    { market: 'Old', reason: 'stale' },
  ]);
});

test('quote unit weights each side by its own price and excludes rows missing a price', () => {
  const depth = helper.orderBookDepth(
    [...quotes().slice(0, 2), { market: 'NoPrice', bidSize: 1, askSize: 1 }],
    'quote'
  );
  expect(depth.totalBid).toBe(3 * 100 + 1 * 99);
  expect(depth.totalAsk).toBe(1 * 101 + 3 * 100);
  expect(depth.excluded).toEqual([{ market: 'NoPrice', reason: 'no sizes' }]);
});

test.each([undefined, null, []])('missing quotes %p yield an empty summary without NaN', (input) => {
  const depth = helper.orderBookDepth(input);
  expect([depth.counted, depth.total, depth.imbalance]).toEqual([0, 0, null]);
  expect(depth.rows).toEqual([]);
});

test('zero or malformed sizes are excluded, never counted as zero', () => {
  const depth = helper.orderBookDepth([
    { market: 'Zero', bidSize: 0, askSize: 5 },
    { market: 'Text', bidSize: '5', askSize: 5 },
    { market: 'NaN', bidSize: NaN, askSize: 5 },
  ]);
  expect(depth.counted).toBe(0);
  expect(depth.excluded.map((row) => row.reason)).toEqual(['no sizes', 'no sizes', 'no sizes']);
});

test('panel states what is measured and what is not', () => {
  render(<OrderBookDepth ticker="BTC-USDT" marketPrices={quotes()} />);
  expect(screen.getByRole('heading', { name: 'Order book depth' })).toBeInTheDocument();
  expect(screen.getByText(/top of book only/)).toBeInTheDocument();
  expect(screen.getByText(/not executed trades or volume/)).toBeInTheDocument();
  expect(screen.getByText('3 of 6 exchanges with fresh sizes')).toBeInTheDocument();
});

test('table lists contributions per exchange and marks excluded ones n/d with the reason', () => {
  render(<OrderBookDepth ticker="BTC-USDT" marketPrices={quotes()} />);
  expect(rows()).toEqual([
    ['Delta', '', '50%', '50%', '0%'],
    ['Alpha', '', '38%', '13%', '+50%'],
    ['Gamma', '', '13%', '38%', '−50%'],
    ['Gone', 'n/d — disconnected'],
    ['NoSizes', 'n/d — no sizes'],
    ['Old', 'n/d — stale'],
  ]);
});

test('each bar splits that exchange into its own bid/ask proportion so small exchanges stay visible', () => {
  const dominated = [
    { market: 'Big', bid: 1, ask: 1, bidSize: 10000, askSize: 10000 },
    { market: 'Tiny', bid: 1, ask: 1, bidSize: 3, askSize: 1 },
  ];
  render(<OrderBookDepth ticker="BTC-USDT" marketPrices={dominated} />);
  expect(screen.getByTestId('bid-bar-Tiny')).toHaveStyle({ width: '75%' });
  expect(screen.getByTestId('ask-bar-Tiny')).toHaveStyle({ width: '25%' });
  expect(screen.getByTestId('bid-bar-Big')).toHaveStyle({ width: '50%' });
});

test('a small but non-zero contribution reads <1% instead of 0%', () => {
  const dominated = [
    { market: 'Big', bid: 1, ask: 1, bidSize: 10000, askSize: 10000 },
    { market: 'Tiny', bid: 1, ask: 1, bidSize: 3, askSize: 1 },
  ];
  render(<OrderBookDepth ticker="BTC-USDT" marketPrices={dominated} />);
  expect(rows()[1]).toEqual(['Tiny', '', '<1%', '<1%', '+50%']);
});

test('donut announces the bid/ask split and the centre shows the imbalance', () => {
  const skewed = [
    { market: 'Alpha', bid: 1, ask: 1, bidSize: 3, askSize: 1 },
  ];
  render(<OrderBookDepth ticker="BTC-USDT" marketPrices={skewed} />);
  expect(screen.getByRole('img')).toHaveAttribute(
    'aria-label',
    'Resting bids 75%, resting asks 25%'
  );
  expect(within(screen.getByRole('img')).getByText('+50%')).toBeInTheDocument();
  expect(within(screen.getByRole('img')).getByText('buyers')).toBeInTheDocument();
});

test('the unit toggle switches between base size and quote value', () => {
  render(<OrderBookDepth ticker="BTC-USDT" marketPrices={quotes().slice(0, 2)} />);
  expect(screen.getByText(/Bids 4/)).toHaveTextContent('Bids 4');
  expect(screen.getByRole('button', { name: 'BTC' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'USDT value' }));
  expect(screen.getByRole('button', { name: 'USDT value' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText(/Bids 399/)).toBeInTheDocument();
});

test.each([undefined, null, [], [{ market: 'Alpha', bid: 1, ask: 2 }]])(
  'no usable sizes (%p) shows an explicit empty state instead of a chart',
  (data) => {
    render(<OrderBookDepth ticker="BTC-USDT" marketPrices={data} />);
    expect(screen.getByText(/No order-book sizes available for BTC-USDT yet/)).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  }
);
