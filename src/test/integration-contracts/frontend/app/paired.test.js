const React = require('react');
const { render, screen, waitFor } = require('@testing-library/react');
const userEvent = require('@testing-library/user-event').default;
const { installNativeUi } = require('../../ui');
const { fixture, rpc, save } = require('../../support');

jest.setTimeout(60000);
test('actual App and real views consume the selected owned paired flow increment', async () => {
  const ui = installNativeUi();
  const observations = { completed: [] };
  let testFailure;
  try {
    const { selectedFlows } = await rpc('status');
    const runSelectedFlow = async (name, execute) => {
      if (selectedFlows.includes(name)) await execute();
    };
    const App = jest.requireActual('../../../../App').default;
    const { SnackbarProvider } = jest.requireActual('notistack');
    render(
      <SnackbarProvider maxSnack={3}>
        <App />
      </SnackbarProvider>
    );
    await screen.findByRole(
      'heading',
      { name: 'BTC-USDT Arbitrage' },
      { timeout: 6000 }
    );
    expect(await screen.findByText('Alpha-Gamma')).toBeInTheDocument();
    expect(screen.getAllByText('56.3% USDT')).toHaveLength(2);
    expect(screen.getByRole('columnheader', { name: 'BTC Markets (3)' })).toBeInTheDocument();
    expect(ui.sockets).toHaveLength(1);
    const socket = ui.sockets[0];
    expect(socket.sent.map(JSON.parse)[0]).toEqual(
      fixture('requests').websocket.initial
    );
    expect(socket.received.map(JSON.parse)[0]).toEqual(fixture('ws-welcome'));
    observations.completed.push('arbitrage');
    await runSelectedFlow('opportunities', async () => {
      const requestStart = (await rpc('snapshot')).requests.length;
      const sentBeforePause = socket.sent.length;
      const receivedBeforePause = socket.received.length;
      userEvent.click(screen.getByRole('link', { name: 'Opportunities' }));
      await screen.findByRole('heading', { name: 'Opportunities' });
      await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument(), { timeout: 6000 });
      const ranked = (await rpc('snapshot')).requests.slice(requestStart).find(request =>
        request.url.startsWith('/coin-arbitrage/crypto/arbitrage-candidates')
      );
      expect(ranked.method).toBe('GET');
      expect(ranked.status).toBe(200);
      expect(JSON.parse(ranked.rawBody).candidates).toBeInstanceOf(Array);
      await waitFor(() => expect(socket.received.length).toBeGreaterThan(receivedBeforePause), { timeout: 6000 });
      expect(socket.sent).toHaveLength(sentBeforePause);
      expect(screen.getByRole('heading', { name: 'Opportunities' })).toBeInTheDocument();
      observations.opportunities = { request: ranked.url, nativeFramesWhilePaused: socket.received.length - receivedBeforePause };
      observations.completed.push('opportunities');
    });
    userEvent.click(screen.getByRole('link', { name: 'All Arbitrage' }));
    await waitFor(
      () =>
        expect(socket.received.map(JSON.parse)).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              channel: 'arbitrage',
              ticker: 'btc-usdt',
            }),
          ])
        ),
      { timeout: 6000 }
    );
    expect(socket.sent.map(JSON.parse)).toContainEqual(
      fixture('requests').websocket.navbar
    );
    expect(screen.getAllByText('56.3% USDT')).toHaveLength(2);
    await runSelectedFlow('ticker', async () => {
      socket.holdTicker = 'btc-usdt';
      await waitFor(() => expect(socket.held.length).toBeGreaterThan(0), {
        timeout: 6000,
      });
      userEvent.click(await screen.findByText('ETH', { selector: 'label' }));
      userEvent.click(await screen.findByText('ETH-USD', { selector: 'label' }));
      await screen.findByRole(
        'heading',
        { name: 'ETH-USD Arbitrage' },
        { timeout: 6000 }
      );
      expect(screen.getAllByText('60% USD')).toHaveLength(2);
      expect(socket.sent.map(JSON.parse)).toContainEqual({
        channel: 'arbitrage',
        ticker: 'ETH-USD',
      });
      const released = socket.releaseGenuineHeldEvents();
      expect(released.length).toBeGreaterThan(0);
      expect(screen.getByRole('heading', { name: 'ETH-USD Arbitrage' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'BTC-USDT Arbitrage' })).not.toBeInTheDocument();
      expect(screen.getAllByText('60% USD')).toHaveLength(2);
      observations.staleDelivery = {
        source: 'unchanged genuine native MessageEvent delayed until selected-pair UI update',
        released: released.map(JSON.parse),
      };
      observations.completed.push('ticker');
    });
    await runSelectedFlow('markets', async () => {
      userEvent.click(screen.getByRole('link', { name: 'Markets' }));
      await screen.findByRole('heading', { name: 'Markets' }, { timeout: 6000 });
      await screen.findByRole('columnheader', { name: 'Market (3)' }, { timeout: 6000 });
      expect(screen.getByRole('link', { name: 'Alpha' })).toHaveAttribute('href', fixture('markets')[0].website);
      await waitFor(() => expect(screen.getByText(/Connected: 3/)).toHaveTextContent('Disconnected: 0'), { timeout: 6000 });
      expect(socket.sent.map(JSON.parse)).toContainEqual(fixture('requests').websocket.markets);
      expect(await rpc('disconnect', { host: 'gamma.invalid' })).toEqual({ closed: 'gamma.invalid' });
      await waitFor(() => expect(screen.getByText(/Connected: 2/)).toHaveTextContent('Disconnected: 1'), { timeout: 6000 });
      const marketFrame = socket.received.map(JSON.parse).filter(frame => frame.channel === 'markets').at(-1);
      expect(marketFrame).toEqual(fixture('ws-markets'));
      expect(screen.getByText('gamma.invalid - synthetic disconnect')).toBeInTheDocument();
      observations.completed.push('markets');
    });
    await runSelectedFlow('error', async () => {
      if (!screen.queryByRole('heading', { name: 'BTC-USDT Arbitrage' }))
        userEvent.click(screen.getByRole('link', { name: 'All Arbitrage' }));
      await screen.findByRole('heading', { name: 'BTC-USDT Arbitrage' }, { timeout: 6000 });
      const beforeFinalSubscription = socket.received.length;
      userEvent.click(await screen.findByText('BTC-USDT', { selector: 'label' }));
      await waitFor(() => expect(JSON.parse(socket.sent.at(-1))).toEqual({ channel: 'arbitrage', ticker: 'BTC-USDT' }), { timeout: 6000 });
      await waitFor(() => expect(socket.received.slice(beforeFinalSubscription).map(JSON.parse)).toEqual(expect.arrayContaining([
        expect.objectContaining({ channel: 'arbitrage', ticker: 'BTC-USDT', arbitrages: expect.any(Object) }),
      ])), { timeout: 6000 });
      await rpc('disconnect', { host: 'alpha.invalid' });
      await rpc('disconnect', { host: 'beta.invalid' });
      await rpc('disconnect', { host: 'gamma.invalid' });
      await screen.findByText('Arbitrage not available for: BTC-USDT', {}, { timeout: 6000 });
      await screen.findByRole('columnheader', { name: 'BTC Markets (0)' }, { timeout: 6000 });
      const noData = socket.received.map(JSON.parse).find(frame => frame.channel === 'arbitrage' && frame.ticker === 'BTC-USDT' && frame.arbitrages === null && frame.marketPrices['BTC-USDT'].length === 0);
      expect(noData).toEqual(fixture('no-data').arbitrageMessage);
      await rpc('close-browser');
      await waitFor(() => expect(socket.readyState).toBe(socket.CLOSED), { timeout: 6000 });
      expect(ui.sockets).toHaveLength(1);
      expect(screen.getByText('Arbitrage not available for: BTC-USDT')).toBeInTheDocument();
      observations.completed.push('error');
    });
  } catch (error) {
    testFailure = error;
    throw error;
  } finally {
    try {
      observations.cleanup = await ui.close();
    } catch (error) {
      observations.cleanupError = error.message;
      if (!testFailure) throw error;
    } finally {
      save('app-observations', observations);
    }
  }
});
