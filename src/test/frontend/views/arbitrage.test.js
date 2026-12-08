import React from 'react';
import {
  render,
  screen,
  within,
  queryAllByAttribute,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pairMap, prices } from '../support/ui-fixtures';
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
const props = () => ({
  ticker: 'BTC-USDT',
  arbitrages: pairMap(),
  marketPrices: prices(),
  handleChangeChannelSubscriptionClick: jest.fn(),
});
const selectLabel = (name) =>
  userEvent.click(screen.getByText(name, { selector: 'label' }));
const tickerNames = () =>
  screen
    .getAllByRole('radio')
    .filter((radio) => radio.name === 'btnradioTciker')
    .map((radio) => radio.id);
const headers = (container) =>
  queryAllByAttribute('class', container, 'card-header').map(
    (node) => node.textContent
  );

test('real view resolves metadata into filters, ticker choices, cards and a price table', async () => {
  const transport = installTransport();
  const { container } = render(<views.ArbitrageView {...props()} />);
  await screen.findByText('Alpha-Gamma');
  expect(
    screen.getByRole('heading', { name: 'BTC-USDT Arbitrage' })
  ).toBeInTheDocument();
  expect(tickerNames()).toEqual(['BTC-USD', 'BTC-USDT']);
  expect(headers(container)).toEqual([
    'Best Arbitrage',
    'Alpha-Beta',
    'Alpha-Gamma',
    'Beta-Gamma',
  ]);
  expect(
    screen.getByRole('region', { name: 'Arbitrage opportunities' })
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole('complementary', { name: 'Market prices' }))
      .getByRole('table')
  ).toBeInTheDocument();
  expect(screen.getAllByRole('table')).toHaveLength(5);
  expect(
    screen.queryByRole('complementary', { name: 'Top-of-book size' })
  ).not.toBeInTheDocument();
  expect(transport.calls.map((call) => call.kind).sort()).toEqual([
    'available-tickers',
    'markets',
  ]);
});

const flagged = (arbitrage) => ({
  ...arbitrage,
  sampler: {
    recorded: false,
    reasons: [{ type: 'belowFloor', pct: 0.04, floorPct: 0.05 }],
  },
});

test('the sampler toggle counts flagged spreads, hides them and re-chooses the best card', async () => {
  installTransport();
  const arbitrages = pairMap();
  arbitrages['Alpha-Gamma'] = flagged(arbitrages['Alpha-Gamma']);
  const { container } = render(
    <views.ArbitrageView {...props()} arbitrages={arbitrages} />
  );
  await screen.findByText('Alpha-Gamma');
  const toggle = screen.getByLabelText('Hide unrecorded by sampler (1)');
  expect(toggle).not.toBeChecked();
  expect(headers(container)).toEqual([
    'Best Arbitrage',
    'Alpha-Beta',
    'Alpha-Gamma',
    'Beta-Gamma',
  ]);
  expect(screen.getAllByText('not recorded by sampler')).toHaveLength(2);
  userEvent.click(toggle);
  expect(headers(container)).toEqual(['Best Arbitrage', 'Alpha-Beta', 'Beta-Gamma']);
  expect(screen.queryByText('not recorded by sampler')).not.toBeInTheDocument();
  userEvent.click(toggle);
  expect(headers(container)).toHaveLength(4);
});

test('hiding every flagged spread leaves an explicit empty best card', async () => {
  installTransport();
  const arbitrages = Object.fromEntries(
    Object.entries(pairMap()).map(([key, value]) => [key, flagged(value)])
  );
  const { container } = render(
    <views.ArbitrageView {...props()} arbitrages={arbitrages} />
  );
  await screen.findByText('Alpha-Gamma');
  userEvent.click(screen.getByLabelText('Hide unrecorded by sampler (3)'));
  expect(headers(container)).toEqual([
    'No arbitrage the sampler would record for: BTC-USDT',
  ]);
  expect(screen.getByText(/3 spread\(s\) are hidden/)).toBeInTheDocument();
  expect(screen.queryByText('Non Profitable')).not.toBeInTheDocument();
  expect(screen.queryByText('NotAvailable')).not.toBeInTheDocument();
  userEvent.click(screen.getByLabelText('Hide unrecorded by sampler (3)'));
  expect(headers(container)[0]).toBe('Best Arbitrage');
});

test('market and exact percentage boundaries affect pair cards but never filter away best', async () => {
  installTransport();
  const { container } = render(<views.ArbitrageView {...props()} />);
  await screen.findByText('Alpha-Gamma');
  userEvent.type(screen.getByRole('textbox'), 'beta');
  expect(headers(container)).toEqual([
    'Best Arbitrage',
    'Alpha-Beta',
    'Beta-Gamma',
  ]);
  userEvent.clear(screen.getByRole('spinbutton'));
  userEvent.type(screen.getByRole('spinbutton'), '36');
  expect(headers(container)).toEqual(['Best Arbitrage']);
  userEvent.clear(screen.getByRole('textbox'));
  expect(headers(container)).toEqual(['Best Arbitrage', 'Alpha-Gamma']);
  userEvent.clear(screen.getByRole('spinbutton'));
  userEvent.type(screen.getByRole('spinbutton'), '56.26');
  expect(headers(container)).toEqual(['Best Arbitrage']);
});

test('base/quote choices change real ticker buttons while subscription remains a parent callback', async () => {
  installTransport();
  const data = props();
  render(<views.ArbitrageView {...data} />);
  await screen.findByText('ETH', { selector: 'label' });
  selectLabel('ETH');
  expect(tickerNames()).toEqual(['ETH-USD', 'ETH-USDT']);
  selectLabel('ETH-USD');
  expect(data.handleChangeChannelSubscriptionClick).toHaveBeenLastCalledWith({
    channel: 'arbitrage',
    ticker: 'ETH-USD',
  });
  expect(
    screen.getByRole('heading', { name: 'BTC-USDT Arbitrage' })
  ).toBeInTheDocument();
  selectLabel('USD');
  expect(tickerNames()).toEqual(['BTC-USD', 'ETH-USD']);
});

test('scroll controls target the current ticker strip through the existing browser API', async () => {
  installTransport();
  const { container } = render(<views.ArbitrageView {...props()} />);
  await screen.findByText('ETH', { selector: 'label' });
  const strip = queryAllByAttribute('id', container, 'BTCscroll')[0];
  strip.scrollBy = jest.fn();
  const buttons = within(
    queryAllByAttribute('class', container, 'cover')[0]
  ).getAllByRole('button');
  userEvent.click(buttons[0]);
  userEvent.click(buttons[1]);
  expect(strip.scrollBy.mock.calls).toEqual([
    [-200, 0],
    [200, 0],
  ]);
});

test('empty metadata leaves supplied arbitrage/prices visible without inventing ticker options', async () => {
  const tickers = deferred();
  const markets = deferred();
  const transport = installTransport({
    tickers: [{ deferred: tickers }],
    markets: [{ deferred: markets }],
  });
  render(<views.ArbitrageView {...props()} />);
  await resolveResponse(tickers, []);
  await resolveResponse(markets, []);
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  expect(screen.getByText('Best Arbitrage')).toBeInTheDocument();
  expect(transport.calls).toHaveLength(2);
});
