import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installTransport, loadViews } from '../support/ui-runtime';

let views;
beforeAll(async () => {
  views = await loadViews();
});

const quotes = () => [
  { market: 'Alpha', bid: 100, ask: 101, price: 100, bidSize: 3, askSize: 1 },
  { market: 'Beta', bid: 99, ask: 100, price: 99, bidSize: 1, askSize: 3 },
  { market: 'Gamma', bid: 98, ask: 99, price: 98, bidSize: 2, askSize: 2 },
];
const props = (extra = {}) => ({
  ticker: 'BTC-USDT',
  marketPrices: quotes(),
  depthSamples: [],
  handleChangeChannelSubscriptionClick: jest.fn(),
  ...extra,
});
const loaded = async () => {
  await screen.findByText('BTC-USDT', { selector: 'label' });
  await screen.findByText('Beta', { selector: 'label' });
};
const section = (name) => screen.getByRole('region', { name });
const names = (region, table) =>
  within(within(region).getByRole('table', table ? { name: table } : {}))
    .getAllByRole('row')
    .map((row) => within(row).queryAllByRole('cell')[0]?.textContent)
    .filter(Boolean)
    .map((text) => text.replace(/stale|disconnected/, ''));

test('the overview shows the ticker selector, prices on the left and top-of-book size on the right, with no arbitrage cards', async () => {
  const transport = installTransport();
  render(<views.MarketOverviewView {...props()} />);
  expect(
    screen.getByRole('heading', { name: 'BTC-USDT Market Overview' })
  ).toBeInTheDocument();
  await loaded();
  expect(screen.getByRole('button', { name: 'Markets' })).toBeInTheDocument();
  expect(screen.queryByPlaceholderText(/market/i)).not.toBeInTheDocument();
  expect(screen.queryByText('Best Arbitrage')).not.toBeInTheDocument();
  expect(
    screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))
  ).toEqual(['Market prices', 'Top-of-book size']);
  expect(transport.calls.map((call) => call.kind).sort()).toEqual([
    'available-tickers',
    'markets',
  ]);
});

test('both panels list every exchange in the same alphabetical order', async () => {
  installTransport();
  render(<views.MarketOverviewView {...props()} />);
  await loaded();
  expect(names(section('Market prices'))).toEqual(['Alpha', 'Beta', 'Gamma']);
  expect(names(section('Top-of-book size'), 'Size by exchange')).toEqual([
    'Alpha',
    'Beta',
    'Gamma',
  ]);
});

test('stale and disconnected quotes keep their row instead of jumping to the bottom', async () => {
  installTransport();
  const rows = quotes();
  rows[0] = { ...rows[0], stale: true };
  rows[1] = { ...rows[1], connected: false };
  render(<views.MarketOverviewView {...props({ marketPrices: rows })} />);
  await loaded();
  expect(names(section('Market prices'))).toEqual(['Alpha', 'Beta', 'Gamma']);
  expect(within(section('Market prices')).getByText('stale')).toBeInTheDocument();
  expect(within(section('Market prices')).getByText('disconnected')).toBeInTheDocument();
});

test('before the markets list loads nothing is filtered out', async () => {
  installTransport();
  render(<views.MarketOverviewView {...props()} />);
  expect(names(section('Market prices'))).toEqual(['Alpha', 'Beta', 'Gamma']);
  await loaded();
  expect(names(section('Market prices'))).toEqual(['Alpha', 'Beta', 'Gamma']);
});

test('unchecking a market removes it from prices, rows, totals and the trend alike', async () => {
  installTransport();
  const samples = Array.from({ length: 4 }, (_, index) => ({
    t: index * 1000,
    quotes: quotes(),
  }));
  render(<views.MarketOverviewView {...props({ depthSamples: samples })} />);
  await loaded();
  userEvent.click(screen.getByText('Beta', { selector: 'label' }));
  expect(names(section('Market prices'))).toEqual(['Alpha', 'Gamma']);
  expect(names(section('Top-of-book size'), 'Size by exchange')).toEqual([
    'Alpha',
    'Gamma',
  ]);
  expect(within(section('Top-of-book size')).getByText('2 of 2 exchanges with fresh sizes')).toBeInTheDocument();
  expect(within(section('Top-of-book size')).getByText(/now \+25%/)).toBeInTheDocument();
  userEvent.click(screen.getByText('Beta', { selector: 'label' }));
  expect(names(section('Market prices'))).toEqual(['Alpha', 'Beta', 'Gamma']);
  expect(within(section('Top-of-book size')).getByText(/now 0%/)).toBeInTheDocument();
});

test('deselecting every market leaves explicit empty panels', async () => {
  installTransport();
  render(<views.MarketOverviewView {...props()} />);
  await loaded();
  userEvent.click(screen.getByText('Select All', { selector: 'label' }));
  expect(
    within(section('Market prices')).queryAllByRole('row').length
  ).toBe(2);
  expect(
    within(section('Top-of-book size')).getByText(/No order-book sizes available for BTC-USDT yet/)
  ).toBeInTheDocument();
});

test('ticker buttons report the subscription through the supplied callback', async () => {
  installTransport();
  const handler = jest.fn();
  render(<views.MarketOverviewView {...props({ handleChangeChannelSubscriptionClick: handler })} />);
  await loaded();
  userEvent.click(screen.getByText('BTC-USD', { selector: 'label' }));
  expect(handler).toHaveBeenCalledWith({ channel: 'arbitrage', ticker: 'BTC-USD' });
});

test('missing prices still render both panels without crashing', async () => {
  installTransport();
  render(<views.MarketOverviewView {...props({ marketPrices: undefined })} />);
  await loaded();
  expect(
    within(section('Top-of-book size')).getByText(/No order-book sizes available/)
  ).toBeInTheDocument();
});
