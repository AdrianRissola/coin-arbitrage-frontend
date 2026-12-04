import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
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

test('rows keep a fixed alphabetical order with n/d exchanges in place, not moved to the bottom', () => {
  render(<TopOfBookSize ticker="BTC-USDT" marketPrices={quotes()} />);
  expect(rows()).toEqual([
    ['Alpha', '', '38%', '13%', '+50%'],
    ['Delta', '', '50%', '50%', '0%'],
    ['Gamma', '', '13%', '38%', '−50%'],
    ['Gone', 'n/d — disconnected'],
    ['NoSizes', 'n/d — no sizes'],
    ['Old', 'n/d — stale'],
  ]);
});

test('a row keeps its position when its sizes disappear', () => {
  const { rerender } = render(<TopOfBookSize ticker="BTC-USDT" marketPrices={quotes()} />);
  const before = rows().map((row) => row[0]);
  const lost = quotes().map((quote) => (quote.market === 'Alpha' ? { market: 'Alpha', bid: 100, ask: 101 } : quote));
  rerender(<TopOfBookSize ticker="BTC-USDT" marketPrices={lost} />);
  expect(rows().map((row) => row[0])).toEqual(before);
  expect(rows()[0]).toEqual(['Alpha', 'n/d — no sizes']);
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

test.each([undefined, null, []])(
  'no quotes (%p) shows an explicit empty state with no chart or table',
  (data) => {
    render(<TopOfBookSize ticker="BTC-USDT" marketPrices={data} />);
    expect(screen.getByText(/No order-book sizes available for BTC-USDT yet/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Resting/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  }
);

test('quotes without sizes show the empty state plus every exchange as n/d', () => {
  render(<TopOfBookSize ticker="BTC-USDT" marketPrices={[{ market: 'Alpha', bid: 1, ask: 2 }]} />);
  expect(screen.getByText(/No order-book sizes available for BTC-USDT yet \(1 exchange excluded\)/)).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: /Resting/ })).not.toBeInTheDocument();
  expect(rows()).toEqual([['Alpha', 'n/d — no sizes']]);
});

test('the summary and trend areas reserve the same height with or without data', () => {
  const { rerender } = render(<TopOfBookSize ticker="BTC-USDT" marketPrices={quotes()} />);
  expect(screen.getByTestId('size-summary')).toHaveStyle({ minHeight: '205px' });
  expect(screen.getByTestId('trend-placeholder')).toHaveStyle({ height: '70px' });
  rerender(<TopOfBookSize ticker="BTC-USDT" marketPrices={[]} />);
  expect(screen.getByTestId('size-summary')).toHaveStyle({ minHeight: '205px' });
  expect(screen.getByTestId('trend-placeholder')).toHaveStyle({ height: '70px' });
});

test('allowedMarkets removes unselected exchanges from rows and totals', () => {
  render(<TopOfBookSize ticker="BTC-USDT" marketPrices={quotes()} allowedMarkets={['Alpha', 'Gamma']} />);
  expect(rows().map((row) => row[0])).toEqual(['Alpha', 'Gamma']);
  expect(screen.getByText('2 of 2 exchanges with fresh sizes')).toBeInTheDocument();
  expect(screen.getByText(/Bids 4/)).toBeInTheDocument();
});

describe('imbalance trend', () => {
  const balanced = () => [{ market: 'A', bid: 1, ask: 1, bidSize: 3, askSize: 1 }];
  const history = (count, quotes = balanced(), start = 0) =>
    Array.from({ length: count }, (_, index) => ({ t: start + index * 1000, quotes }));
  const renderTrend = (extra = {}) =>
    render(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} samples={history(6)} {...extra} />);

  test('without history it shows a placeholder, not a chart', () => {
    render(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} samples={[]} />);
    expect(screen.getByTestId('trend-placeholder')).toHaveTextContent('Waiting for data…');
    expect(screen.queryByRole('img', { name: /trend/ })).not.toBeInTheDocument();
  });

  test('a single sample draws a point and several draw one line', () => {
    const { rerender } = render(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} samples={history(1)} />);
    expect(screen.getAllByTestId('trend-point')).toHaveLength(1);
    rerender(<TopOfBookSize ticker="BTC-USDT" marketPrices={balanced()} samples={history(6)} />);
    expect(screen.getAllByTestId('trend-run')).toHaveLength(1);
    expect(screen.getByText(/now \+50%/)).toBeInTheDocument();
    expect(screen.getByText(/collecting 0:05 of 2:00/)).toBeInTheDocument();
  });

  test('a full window drops the collecting hint', () => {
    renderTrend({ samples: history(121) });
    expect(screen.queryByText(/collecting/)).not.toBeInTheDocument();
  });

  test('missing data breaks the line instead of drawing zero', () => {
    const samples = [
      ...history(3, balanced(), 0),
      ...history(3, [], 3000),
      ...history(3, balanced(), 6000),
    ];
    renderTrend({ samples });
    expect(screen.getAllByTestId('trend-run')).toHaveLength(2);
    expect(screen.queryByText(/now 0%/)).not.toBeInTheDocument();
  });

  test('a long pause in the stream also breaks the line', () => {
    const samples = [...history(3, balanced(), 0), ...history(3, balanced(), 60000)];
    renderTrend({ samples });
    expect(screen.getAllByTestId('trend-run')).toHaveLength(2);
  });

  test('the unit toggle re-derives the same history in quote value', () => {
    const quote = [{ market: 'A', bid: 10, ask: 10, bidSize: 3, askSize: 1 }];
    render(<TopOfBookSize ticker="BTC-USDT" marketPrices={quote} samples={history(4, quote)} />);
    fireEvent.click(screen.getByRole('button', { name: 'USDT value' }));
    expect(screen.getByText(/now \+50%/)).toBeInTheDocument();
    expect(screen.getByTestId('trend-run')).toBeInTheDocument();
  });

  test('the market filter re-derives the whole history retroactively', () => {
    const quotes = [
      { market: 'A', bid: 1, ask: 1, bidSize: 3, askSize: 1 },
      { market: 'B', bid: 1, ask: 1, bidSize: 1, askSize: 3 },
    ];
    const { rerender } = render(
      <TopOfBookSize ticker="BTC-USDT" marketPrices={quotes} samples={history(4, quotes)} />
    );
    expect(screen.getByText(/now 0%/)).toBeInTheDocument();
    rerender(
      <TopOfBookSize ticker="BTC-USDT" marketPrices={quotes} samples={history(4, quotes)} allowedMarkets={['A']} />
    );
    expect(screen.getByText(/now \+50%/)).toBeInTheDocument();
  });

  test('the trend is labelled as instantaneous and session-only', () => {
    renderTrend();
    expect(screen.getByText(/Instant imbalance, last 2:00 \(this session only\)/)).toBeInTheDocument();
  });
});

describe('depth history helper', () => {
  const quotes = [{ market: 'A', bidSize: 1, askSize: 1 }];

  test('appends one sample per interval and ignores bursts', () => {
    let state = helper.initialDepthHistory;
    state = helper.appendDepthSample(state, 'BTC-USDT', quotes, 1000);
    const same = helper.appendDepthSample(state, 'BTC-USDT', quotes, 1500);
    expect(same).toBe(state);
    state = helper.appendDepthSample(state, 'BTC-USDT', quotes, 2000);
    expect(state.samples.map((sample) => sample.t)).toEqual([1000, 2000]);
  });

  test('prunes samples older than two minutes', () => {
    let state = helper.initialDepthHistory;
    [0, 1000, 60000, 121000, 122000].forEach((now) => {
      state = helper.appendDepthSample(state, 'BTC-USDT', quotes, now);
    });
    expect(state.samples.map((sample) => sample.t)).toEqual([60000, 121000, 122000]);
  });

  test('a different ticker starts a new history', () => {
    let state = helper.appendDepthSample(helper.initialDepthHistory, 'BTC-USDT', quotes, 1000);
    state = helper.appendDepthSample(state, 'ETH-USDT', quotes, 2000);
    expect(state.ticker).toBe('ETH-USDT');
    expect(state.samples.map((sample) => sample.t)).toEqual([2000]);
  });

  test('topOfBookSizes only counts allowed exchanges', () => {
    const depth = helper.topOfBookSizes(
      [
        { market: 'A', bidSize: 3, askSize: 1 },
        { market: 'B', bidSize: 1, askSize: 3 },
      ],
      'base',
      ['A']
    );
    expect([depth.counted, depth.total, depth.totalBid, depth.totalAsk]).toEqual([1, 1, 3, 1]);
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
