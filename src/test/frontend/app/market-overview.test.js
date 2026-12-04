import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { prepareApps } from '../support/app-runtime';
import { clone } from '../support/ui-fixtures';
import requests from '../../fixtures/contracts/v1/requests.json';
import arbitrage from '../../fixtures/contracts/v1/ws-arbitrage.json';

let createApp;
beforeAll(async () => {
  createApp = await prepareApps();
});

const sizedFrame = (sizes = [[3, 1], [1, 3], [2, 2]], ticker = 'BTC-USDT') => {
  const frame = clone(arbitrage);
  frame.ticker = ticker;
  frame.marketPrices['BTC-USDT'] = frame.marketPrices['BTC-USDT'].map((row, index) => ({
    ...row,
    bidSize: sizes[index][0],
    askSize: sizes[index][1],
  }));
  return frame;
};
const settled = async () => {
  await screen.findByText('BTC-USDT', { selector: 'label' });
  await screen.findByText('Alpha', { selector: 'label' });
};
const overviewLink = () => screen.getByRole('link', { name: 'Market overview' });
const sent = (app) => app.socket.sent.map(JSON.parse);

test('the Monitor menu offers a Market overview entry next to All Arbitrage', async () => {
  createApp();
  expect(screen.getByRole('link', { name: 'All Arbitrage' })).toBeInTheDocument();
  expect(overviewLink()).toBeInTheDocument();
});

test('Market overview re-uses the shared arbitrage subscription request', async () => {
  const app = createApp();
  await app.open();
  userEvent.click(overviewLink());
  expect(sent(app)).toEqual([requests.websocket.initial, requests.websocket.navbar]);
});

test('frames keep flowing to the overview: prices and top-of-book appear, arbitrage cards do not', async () => {
  const app = createApp();
  await app.open();
  userEvent.click(overviewLink());
  await app.message(sizedFrame(undefined, 'btc-usdt'));
  expect(
    await screen.findByRole('heading', { name: 'BTC-USDT Market Overview' })
  ).toBeInTheDocument();
  expect(screen.queryByText('Alpha-Gamma')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'BTC-USDT Arbitrage' })).not.toBeInTheDocument();
  expect(
    within(screen.getByRole('region', { name: 'Market prices' })).getByRole('table')
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole('region', { name: 'Top-of-book size' })).getByRole('table', { name: 'Size by exchange' })
  ).toBeInTheDocument();
  await settled();
});

test('switching between Arbitrage and Market overview shows the data already received', async () => {
  const app = createApp();
  await app.open();
  await app.message(sizedFrame());
  expect(await screen.findByText('Alpha-Gamma')).toBeInTheDocument();
  userEvent.click(overviewLink());
  expect(screen.getByRole('heading', { name: 'BTC-USDT Market Overview' })).toBeInTheDocument();
  expect(screen.queryByText('Alpha-Gamma')).not.toBeInTheDocument();
  userEvent.click(screen.getByRole('link', { name: 'All Arbitrage' }));
  expect(screen.getByRole('heading', { name: 'BTC-USDT Arbitrage' })).toBeInTheDocument();
  expect(await screen.findByText('Alpha-Gamma')).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Top-of-book size' })).not.toBeInTheDocument();
  await settled();
});

test('the chosen ticker is remembered when navigating away and back', async () => {
  const app = createApp();
  await app.open();
  await app.message(arbitrage);
  await settled();
  userEvent.click(screen.getByText('BTC-USD', { selector: 'label' }));
  userEvent.click(screen.getByRole('link', { name: 'Markets' }));
  userEvent.click(overviewLink());
  expect(sent(app)).toEqual([
    requests.websocket.initial,
    { channel: 'arbitrage', ticker: 'BTC-USD' },
    requests.websocket.markets,
    { channel: 'arbitrage', ticker: 'BTC-USD' },
  ]);
  await settled();
  userEvent.click(screen.getByRole('link', { name: 'All Arbitrage' }));
  expect(sent(app).at(-1)).toEqual({ channel: 'arbitrage', ticker: 'BTC-USD' });
  expect(screen.queryByRole('heading', { name: /Market Overview/ })).not.toBeInTheDocument();
  await settled();
});

test('the brand link resets to the default ticker and forgets the remembered one', async () => {
  const app = createApp();
  await app.open();
  await app.message(arbitrage);
  await settled();
  userEvent.click(screen.getByText('BTC-USD', { selector: 'label' }));
  userEvent.click(screen.getByRole('link', { name: 'Real-Time Arbitrage Monitor' }));
  expect(sent(app).at(-1)).toEqual(requests.websocket.navbar);
  await settled();
  userEvent.click(screen.getByRole('link', { name: 'Markets' }));
  userEvent.click(overviewLink());
  expect(sent(app).at(-1)).toEqual(requests.websocket.navbar);
  await settled();
});

describe('trend history kept by App', () => {
  let now;
  let spy;
  beforeEach(() => {
    now = 1_000_000;
    spy = jest.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(() => spy.mockRestore());

  test('frames build the history even while the Arbitrage view is shown, and the overview draws it at once', async () => {
    const app = createApp();
    await app.open();
    await app.message(sizedFrame());
    now += 1500;
    await app.message(sizedFrame());
    now += 1500;
    await app.message(sizedFrame());
    userEvent.click(overviewLink());
    expect(await screen.findByTestId('trend-run')).toBeInTheDocument();
    expect(screen.getByText(/now 0%/)).toBeInTheDocument();
    await settled();
  });

  test('the history survives leaving and returning to the overview', async () => {
    const app = createApp();
    await app.open();
    userEvent.click(overviewLink());
    await app.message(sizedFrame(undefined, 'btc-usdt'));
    now += 1500;
    await app.message(sizedFrame(undefined, 'btc-usdt'));
    expect(await screen.findByTestId('trend-run')).toBeInTheDocument();
    userEvent.click(screen.getByRole('link', { name: 'All Arbitrage' }));
    expect(screen.queryByTestId('trend-run')).not.toBeInTheDocument();
    userEvent.click(overviewLink());
    expect(screen.getByTestId('trend-run')).toBeInTheDocument();
    await settled();
  });

  test('frames closer than the sampling interval add no extra point', async () => {
    const app = createApp();
    await app.open();
    userEvent.click(overviewLink());
    await app.message(sizedFrame(undefined, 'btc-usdt'));
    now += 200;
    await app.message(sizedFrame(undefined, 'btc-usdt'));
    expect(await screen.findAllByTestId('trend-point')).toHaveLength(1);
    expect(screen.queryByTestId('trend-run')).not.toBeInTheDocument();
    await settled();
  });
});
