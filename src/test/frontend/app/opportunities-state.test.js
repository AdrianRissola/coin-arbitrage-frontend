import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { prepareApps } from '../support/app-runtime';
import { deferred, resolveResponse } from '../support/ui-runtime';
import { candidates } from '../support/ui-fixtures';
import arbitrage from '../../fixtures/contracts/v1/ws-arbitrage.json';
import requests from '../../fixtures/contracts/v1/requests.json';
import noData from '../../fixtures/contracts/v1/no-data.json';

let createApp;
beforeAll(async () => {
  createApp = await prepareApps();
});

test('opportunities navigation pauses message consumption before JSON parsing without sending unsubscribe', async () => {
  const pending = deferred();
  const app = createApp({
    transport: { candidates: [{ deferred: pending }] },
  });
  await app.open();
  await app.message(arbitrage);
  userEvent.click(screen.getByRole('link', { name: 'Opportunities' }));
  expect(
    screen.getByRole('heading', { name: 'Opportunities' })
  ).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Loading...');
  await act(async () => app.socket.rawMessage('not valid JSON'));
  await app.message(arbitrage);
  expect(screen.queryByText('Alpha-Gamma')).not.toBeInTheDocument();
  expect(app.socket.sent.map(JSON.parse)).toEqual([requests.websocket.initial]);
  await resolveResponse(pending, candidates());
  expect(await screen.findByText('BTC-USDT')).toBeInTheDocument();
  expect(
    app.transport.calls.find((call) => call.kind === 'arbitrage-candidates')
      .uri
  ).toBe(
    'http://127.0.0.1:1/coin-arbitrage/crypto/arbitrage-candidates?window=168&minPct=0.1&groupBy=route&limit=100'
  );
});

test('returning from opportunities resumes stream consumption through actual navbar and ticker controls', async () => {
  const app = createApp({
    transport: { candidates: [{ data: candidates() }] },
  });
  await app.open();
  await app.message(arbitrage);
  userEvent.click(screen.getByRole('link', { name: 'Opportunities' }));
  expect(await screen.findByText('BTC-USDT')).toBeInTheDocument();
  userEvent.click(screen.getByRole('link', { name: 'All Arbitrage' }));
  userEvent.click(await screen.findByText('BTC-USDT', { selector: 'label' }));
  await app.message(noData.arbitrageMessage);
  expect(screen.getAllByText('NotAvailable').length).toBeGreaterThan(0);
  expect(app.socket.sent.map(JSON.parse)).toEqual([
    requests.websocket.initial,
    requests.websocket.navbar,
    requests.websocket.initial,
  ]);
  expect(
    screen.queryByRole('heading', { name: 'Opportunities' })
  ).not.toBeInTheDocument();
});

test('empty candidates resolve loading without inventing rows or discarding stream state', async () => {
  const pending = deferred();
  const app = createApp({
    transport: { candidates: [{ deferred: pending }] },
  });
  await app.open();
  await app.message(arbitrage);
  userEvent.click(screen.getByRole('link', { name: 'Opportunities' }));
  await resolveResponse(pending, { candidates: [] });
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(
    screen.getByText('No candidates in window.')
  ).toBeInTheDocument();
  userEvent.click(screen.getByRole('link', { name: 'All Arbitrage' }));
  expect(await screen.findByText('Alpha-Gamma')).toBeInTheDocument();
});

test('a render-triggered reconnect during opportunities resends the last stream request but keeps consumption paused', async () => {
  const app = createApp({
    transport: { candidates: [{ data: candidates() }] },
  });
  await app.open();
  userEvent.click(screen.getByRole('link', { name: 'Opportunities' }));
  await screen.findByText('BTC-USDT');
  await app.serverClose();
  app.rerender();
  await app.open();
  expect(app.socket.sent.map(JSON.parse)).toEqual([requests.websocket.initial]);
  await act(async () => app.socket.rawMessage('still not JSON'));
  expect(
    screen.getByRole('heading', { name: 'Opportunities' })
  ).toBeInTheDocument();
});
