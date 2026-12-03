import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { candidates, routeStats } from '../support/ui-fixtures';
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

const defaultCall = (transport) =>
  transport.calls.find((call) => call.kind === 'arbitrage-candidates');
const routeCalls = (transport) =>
  transport.calls.filter((call) => call.kind === 'arbitrage-stats/route');
const loaded = () => screen.findByText('BTC-USDT');
const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

test('candidates view loads the default window then renders ranked route rows', async () => {
  const pending = deferred();
  const transport = installTransport({
    candidates: [{ deferred: pending }],
  });
  render(<views.CandidatesView />);
  await flush();
  expect(screen.getByRole('status')).toHaveTextContent('Loading...');
  await resolveResponse(pending, candidates());
  await flush();
  await loaded();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(screen.getByText('alpha → gamma')).toBeInTheDocument();
  expect(screen.getByText('80.0%')).toBeInTheDocument();
  expect(screen.getByText('~200')).toBeInTheDocument();
  expect(
    screen.getByText(/expected gross % per evaluated tick/)
  ).toBeInTheDocument();
  expect(defaultCall(transport).uri).toBe(
    'http://127.0.0.1:1/coin-arbitrage/crypto/arbitrage-candidates?window=168&minPct=0.1&groupBy=route&limit=100'
  );
});

test('a rejected candidates request shows an error, clears loading and permits retry', async () => {
  installTransport({
    candidates: [{ reject: true }, { data: candidates() }],
  });
  render(<views.CandidatesView />);
  await flush();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Candidates service is not available'
  );
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Find' }));
  await flush();
  await loaded();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('an empty candidate list resolves loading without inventing rows', async () => {
  installTransport({ candidates: [{ data: { candidates: [] } }] });
  render(<views.CandidatesView />);
  await flush();
  expect(
    await screen.findByText('No candidates in window.')
  ).toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test.each([[null], [{}], [{ candidates: 'invalid' }]])(
  'a %p response settles into the error state instead of loading forever',
  async (invalid) => {
    installTransport({ candidates: [{ data: invalid }] });
    render(<views.CandidatesView />);
  await flush();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'not available'
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  }
);

test('Find sends the edited window, minPct and ticker as literal params', async () => {
  const transport = installTransport({
    candidates: [{ data: candidates() }, { data: { candidates: [] } }],
  });
  render(<views.CandidatesView />);
  await flush();
  await loaded();
  userEvent.click(screen.getByRole('button', { name: '24 h' }));
  await userEvent.type(screen.getByPlaceholderText('ticker'), 'eth-usd');
  userEvent.click(screen.getByRole('button', { name: 'Find' }));
  await flush();
  await screen.findByText('No candidates in window.');
  const calls = transport.calls.filter(
    (call) => call.kind === 'arbitrage-candidates'
  );
  expect(calls).toHaveLength(2);
  expect(calls[1].params).toEqual({
    window: 24,
    minPct: 0.1,
    groupBy: 'route',
    limit: 100,
    ticker: 'eth-usd',
  });
});

test('groupBy toggles re-render columns and the next Find sends the matching aggregation', async () => {
  const transport = installTransport({
    candidates: [
      { data: candidates() },
      { data: { candidates: [] } },
      { data: { candidates: [] } },
    ],
  });
  render(<views.CandidatesView />);
  await flush();
  await loaded();
  userEvent.click(screen.getByRole('button', { name: 'ticker' }));
  expect(
    screen.getByRole('columnheader', { name: 'Routes' })
  ).toBeInTheDocument();
  expect(
    transport.calls.filter((call) => call.kind === 'arbitrage-candidates')
  ).toHaveLength(1);
  userEvent.click(screen.getByRole('button', { name: 'Find' }));
  await flush();
  await screen.findByText('No candidates in window.');
  userEvent.click(screen.getByRole('button', { name: 'market' }));
  userEvent.click(screen.getByRole('button', { name: 'Find' }));
  await flush();
  await waitFor(() =>
    expect(
      transport.calls.filter((call) => call.kind === 'arbitrage-candidates')
    ).toHaveLength(3)
  );
  const calls = transport.calls.filter(
    (call) => call.kind === 'arbitrage-candidates'
  );
  expect(calls[1].params.groupBy).toBe('ticker');
  expect(calls[2].params.groupBy).toBe('market');
});

test('selecting a row fetches route stats and renders coverage plus gaps', async () => {
  const transport = installTransport({
    candidates: [{ data: candidates() }],
    routeStats: [{ data: routeStats() }],
  });
  render(<views.CandidatesView />);
  await flush();
  await loaded();
  userEvent.click(screen.getByText('BTC-USDT'));
  await flush();
  expect(
    await screen.findByRole('heading', { name: /BTC-USDT · alpha → gamma/ })
  ).toBeInTheDocument();
  expect(screen.getByText(/15-min buckets/)).toBeInTheDocument();
  expect(
    screen.getByText('180 ticks · 170 eval · 100%')
  ).toBeInTheDocument();
  expect(
    screen.getByText('90 ticks · 80 eval · 50% · partial')
  ).toBeInTheDocument();
  expect(screen.getByText('gap')).toBeInTheDocument();
  expect(screen.getByText('~200 (2 @ 100)')).toBeInTheDocument();
  expect(routeCalls(transport)[0].params).toEqual({
    ticker: 'BTC-USDT',
    buyMarket: 'alpha',
    sellMarket: 'gamma',
    window: 168,
  });
  userEvent.click(screen.getByText('BTC-USDT'));
  await flush();
  await waitFor(() =>
    expect(
      screen.queryByRole('heading', { name: /BTC-USDT · alpha → gamma/ })
    ).not.toBeInTheDocument()
  );
  expect(routeCalls(transport)).toHaveLength(1);
});

test('a rejected route detail falls back to an empty bucket view', async () => {
  installTransport({
    candidates: [{ data: candidates() }],
    routeStats: [{ reject: true }],
  });
  render(<views.CandidatesView />);
  await flush();
  await loaded();
  userEvent.click(screen.getByText('BTC-USDT'));
  await flush();
  expect(
    await screen.findByText('No observations in window.')
  ).toBeInTheDocument();
});

test('a slower earlier candidates response cannot overwrite a newer filter result', async () => {
  const pending = deferred();
  installTransport({
    candidates: [
      { deferred: pending },
      { data: { candidates: [] } },
    ],
  });
  render(<views.CandidatesView />);
  await flush();
  userEvent.click(screen.getByRole('button', { name: 'Find' }));
  await flush();
  await screen.findByText('No candidates in window.');
  await resolveResponse(pending, candidates());
  await flush();
  expect(screen.queryByText('BTC-USDT')).not.toBeInTheDocument();
  expect(
    screen.getByText('No candidates in window.')
  ).toBeInTheDocument();
});
