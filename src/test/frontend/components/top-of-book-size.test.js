import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import TopOfBookSize from '../../../components/TopOfBookSize';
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
  within(screen.getByRole('table', { name: 'Size by exchange' }))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    );

test('depth totals only count fresh exchanges that report both sizes', () => {
  const depth = helper.topOfBookSizes(quotes());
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
  const depth = helper.topOfBookSizes(
    [...quotes().slice(0, 2), { market: 'NoPrice', bidSize: 1, askSize: 1 }],
    'quote'
  );
  expect(depth.totalBid).toBe(3 * 100 + 1 * 99);
  expect(depth.totalAsk).toBe(1 * 101 + 3 * 100);
  expect(depth.excluded).toEqual([{ market: 'NoPrice', reason: 'no sizes' }]);
});

test.each([undefined, null, []])('missing quotes %p yield an empty summary without NaN', (input) => {
  const depth = helper.topOfBookSizes(input);
  expect([depth.counted, depth.total, depth.imbalance]).toEqual([0, 0, null]);
  expect(depth.rows).toEqual([]);
});

test('zero or malformed sizes are excluded, never counted as zero', () => {
  const depth = helper.topOfBookSizes([
    { market: 'Zero', bidSize: 0, askSize: 5 },
    { market: 'Text', bidSize: '5', askSize: 5 },
    { market: 'NaN', bidSize: NaN, askSize: 5 },
  ]);
  expect(depth.counted).toBe(0);
  expect(depth.excluded.map((row) => row.reason)).toEqual(['no sizes', 'no sizes', 'no sizes']);
});

test('panel states what is measured and what is not', () => {
  render(<TopOfBookSize ticker="BTC-USDT" marketPrices={quotes()} />);
  expect(screen.getByRole('heading', { name: 'Top-of-book size' })).toBeInTheDocument();
  expect(screen.getByText(/top of book only/)).toBeInTheDocument();
  expect(screen.getByText(/not executed trades or volume/)).toBeInTheDocument();
  expect(screen.getByText('3 of 6 exchanges with fresh sizes')).toBeInTheDocument();
});

test('table lists contributions per exchange and marks excluded ones n/d with the reason', () => {
  render(<TopOfBookSize ticker="BTC-USDT" marketPrices={quotes()} />);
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
  render(<TopOfBookSize ticker="BTC-USDT" marketPrices={dominated} />);
  expect(screen.getByTestId('bid-bar-Tiny')).toHaveStyle({ width: '75%' });
  expect(screen.getByTestId('ask-bar-Tiny')).toHaveStyle({ width: '25%' });
  expect(screen.getByTestId('bid-bar-Big')).toHaveStyle({ width: '50%' });
});

test('a small but non-zero contribution reads <1% instead of 0%', () => {
  const dominated = [
    { market: 'Big', bid: 1, ask: 1, bidSize: 10000, askSize: 10000 },
    { market: 'Tiny', bid: 1, ask: 1, bidSize: 3, askSize: 1 },
  ];
  render(<TopOfBookSize ticker="BTC-USDT" marketPrices={dominated} />);
  expect(rows()[1]).toEqual(['Tiny', '', '<1%', '<1%', '+50%']);
});

test('donut announces the bid/ask split and the centre shows the imbalance', () => {
  const skewed = [
    { market: 'Alpha', bid: 1, ask: 1, bidSize: 3, askSize: 1 },
  ];
  render(<TopOfBookSize ticker="BTC-USDT" marketPrices={skewed} />);
  expect(screen.getByRole('img')).toHaveAttribute(
    'aria-label',
    'Resting bids 75%, resting asks 25%'
  );
  expect(within(screen.getByRole('img')).getByText('+50%')).toBeInTheDocument();
  expect(within(screen.getByRole('img')).getByText('buyers')).toBeInTheDocument();
});

test('the unit toggle switches between base size and quote value', () => {
  render(<TopOfBookSize ticker="BTC-USDT" marketPrices={quotes().slice(0, 2)} />);
  expect(screen.getByText(/Bids 4/)).toHaveTextContent('Bids 4');
  expect(screen.getByRole('button', { name: 'BTC' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'USDT value' }));
  expect(screen.getByRole('button', { name: 'USDT value' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText(/Bids 399/)).toBeInTheDocument();
});

test.each([undefined, null, [], [{ market: 'Alpha', bid: 1, ask: 2 }]])(
  'no usable sizes (%p) shows an explicit empty state instead of a chart',
  (data) => {
    render(<TopOfBookSize ticker="BTC-USDT" marketPrices={data} />);
    expect(screen.getByText(/No order-book sizes available for BTC-USDT yet/)).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  }
);

describe('imbalance trend', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const tick = (seconds) =>
    act(() => {
      jest.advanceTimersByTime(seconds * 1000);
    });
  const balanced = () => [{ market: 'A', bid: 1, ask: 1, bidSize: 3, askSize: 1 }];

  test('records one sample per second and draws a line once there are two', () => {
    render(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} />);
    expect(screen.queryByRole('img', { name: /trend/ })).not.toBeInTheDocument();
    tick(1);
    expect(screen.getByRole('img', { name: /trend/ })).toBeInTheDocument();
    expect(screen.getAllByTestId('trend-point')).toHaveLength(1);
    tick(4);
    expect(screen.getAllByTestId('trend-run')).toHaveLength(1);
    expect(screen.getByText(/now \+50%/)).toBeInTheDocument();
    expect(screen.getByText(/collecting 0:04 of 2:00/)).toBeInTheDocument();
  });

  test('keeps only the last two minutes of samples', () => {
    render(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} />);
    tick(150);
    const points = screen
      .getByTestId('trend-run')
      .getAttribute('points')
      .split(' ');
    expect(points.length).toBeGreaterThanOrEqual(119);
    expect(points.length).toBeLessThanOrEqual(121);
    expect(screen.queryByText(/collecting/)).not.toBeInTheDocument();
  });

  test('missing data breaks the line instead of drawing zero', () => {
    const { rerender } = render(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} />);
    tick(3);
    rerender(<TopOfBookSize ticker="BTC-USDT" marketPrices={[]} />);
    tick(3);
    rerender(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} />);
    tick(3);
    expect(screen.getAllByTestId('trend-run')).toHaveLength(2);
    expect(screen.queryByText(/now 0%/)).not.toBeInTheDocument();
  });

  test('changing ticker discards the previous history', () => {
    const { rerender } = render(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} />);
    tick(5);
    expect(screen.getByTestId('trend-run')).toBeInTheDocument();
    rerender(<TopOfBookSize ticker="ETH-USDT" marketPrices={balanced()} />);
    expect(screen.queryByRole('img', { name: /trend/ })).not.toBeInTheDocument();
  });

  test('the unit toggle redraws the same history in quote value', () => {
    const quote = [{ market: 'A', bid: 10, ask: 10, bidSize: 3, askSize: 1 }];
    render(<TopOfBookSize ticker="BTC-USDT" marketPrices={quote} />);
    tick(3);
    fireEvent.click(screen.getByRole('button', { name: 'USDT value' }));
    expect(screen.getByText(/now \+50%/)).toBeInTheDocument();
    expect(screen.getByTestId('trend-run')).toBeInTheDocument();
  });

  test('the trend is labelled as instantaneous and session-only', () => {
    render(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} />);
    tick(2);
    expect(screen.getByText(/Instant imbalance, last 2:00 \(this session only\)/)).toBeInTheDocument();
  });
});

test('imbalanceRuns splits on nulls and on gaps longer than the allowed interval', () => {
  const samples = [
    { t: 0, base: 0.1 },
    { t: 1000, base: 0.2 },
    { t: 2000, base: null },
    { t: 3000, base: 0.3 },
    { t: 9000, base: 0.4 },
  ];
  expect(helper.imbalanceRuns(samples, 'base', 2500)).toEqual([
    [{ t: 0, v: 0.1 }, { t: 1000, v: 0.2 }],
    [{ t: 3000, v: 0.3 }],
    [{ t: 9000, v: 0.4 }],
  ]);
  expect(helper.imbalanceRuns(undefined, 'base', 2500)).toEqual([]);
});

test('a tiny negative or positive balance reads 0% without a stray sign', () => {
  render(
    <TopOfBookSize
      ticker="BTC-USDT"
      marketPrices={[
        { market: 'Slightly', bid: 1, ask: 1, bidSize: 997, askSize: 1000 },
        { market: 'Other', bid: 1, ask: 1, bidSize: 1003, askSize: 1000 },
      ]}
    />
  );
  expect(rows().map((row) => row[4])).toEqual(['0%', '0%']);
});
