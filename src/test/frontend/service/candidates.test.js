const { loadService, deferred } = require('../support/service-harness');
const { candidates, routeStats } = require('../support/ui-fixtures');

const base = 'http://127.0.0.1:1';
const candidatesPath = `${base}/coin-arbitrage/crypto/arbitrage-candidates`;
const routePath = `${base}/coin-arbitrage/crypto/arbitrage-stats/route`;

test('getCandidates sends the literal window/minPct/groupBy/limit request', async () => {
  const uri = `${candidatesPath}?window=168&minPct=0.1&groupBy=route&limit=100`;
  const lease = loadService('CandidateService', [{ uri, data: candidates() }]);
  const response = await lease.service.getCandidates({
    windowHours: 168,
    minPct: 0.1,
    groupBy: 'route',
    limit: 100,
  });
  expect(lease.calls).toEqual([
    {
      uri,
      method: 'get',
      params: { window: 168, minPct: 0.1, groupBy: 'route', limit: 100 },
    },
  ]);
  expect(response).toBe(lease.responses[0]);
  expect(response.data).toEqual(candidates());
  expect(lease.writes).toEqual([]);
});

test('getCandidates appends ticker only when supplied', async () => {
  const uri = `${candidatesPath}?window=24&minPct=0.2&groupBy=ticker&limit=50&ticker=BTC-USDT`;
  const lease = loadService('CandidateService', [{ uri, data: candidates() }]);
  await lease.service.getCandidates({
    windowHours: 24,
    minPct: 0.2,
    groupBy: 'ticker',
    limit: 50,
    ticker: 'BTC-USDT',
  });
  expect(lease.calls[0].params).toEqual({
    window: 24,
    minPct: 0.2,
    groupBy: 'ticker',
    limit: 50,
    ticker: 'BTC-USDT',
  });
});

test('getRouteStats sends ticker/buy/sell/window parameters literally', async () => {
  const uri = `${routePath}?ticker=BTC-USDT&buyMarket=alpha&sellMarket=gamma&window=168`;
  const lease = loadService('CandidateService', [
    { uri, data: routeStats() },
  ]);
  const response = await lease.service.getRouteStats({
    ticker: 'BTC-USDT',
    buyMarket: 'alpha',
    sellMarket: 'gamma',
    windowHours: 168,
  });
  expect(lease.calls).toEqual([
    {
      uri,
      method: 'get',
      params: {
        ticker: 'BTC-USDT',
        buyMarket: 'alpha',
        sellMarket: 'gamma',
        window: 168,
      },
    },
  ]);
  expect(response.data).toEqual(routeStats());
});

test.each([[null], [{}], [{ candidates: 'invalid' }]])(
  'a %p candidates response rejects as invalid',
  async (invalid) => {
    const lease = loadService('CandidateService', [
      { uri: `${candidatesPath}?window=168&minPct=0.1&groupBy=route&limit=100`, data: invalid },
    ]);
    await expect(
      lease.service.getCandidates({
        windowHours: 168,
        minPct: 0.1,
        groupBy: 'route',
        limit: 100,
      })
    ).rejects.toThrow(TypeError);
  }
);

test('a route response without a buckets array rejects as invalid', async () => {
  const uri = `${routePath}?ticker=BTC-USDT&buyMarket=alpha&sellMarket=gamma&window=168`;
  const lease = loadService('CandidateService', [
    { uri, data: { meta: {} } },
  ]);
  await expect(
    lease.service.getRouteStats({
      ticker: 'BTC-USDT',
      buyMarket: 'alpha',
      sellMarket: 'gamma',
      windowHours: 168,
    })
  ).rejects.toThrow(TypeError);
});

test('a rejected candidates request is logged and propagated', async () => {
  const lease = loadService('CandidateService', [
    { uri: `${candidatesPath}?window=168&minPct=0.1&groupBy=route&limit=100`, reject: true },
  ]);
  await expect(
    lease.service.getCandidates({
      windowHours: 168,
      minPct: 0.1,
      groupBy: 'route',
      limit: 100,
    })
  ).rejects.toBe(lease.errors[0]);
  expect(lease.log).toHaveBeenCalledWith(
    'Axios Error in CandidateService.getCandidates:',
    lease.errors[0]
  );
});

test('a rejected route request is logged and propagated', async () => {
  const uri = `${routePath}?ticker=BTC-USDT&buyMarket=alpha&sellMarket=gamma&window=168`;
  const lease = loadService('CandidateService', [{ uri, reject: true }]);
  await expect(
    lease.service.getRouteStats({
      ticker: 'BTC-USDT',
      buyMarket: 'alpha',
      sellMarket: 'gamma',
      windowHours: 168,
    })
  ).rejects.toBe(lease.errors[0]);
  expect(lease.log).toHaveBeenCalledWith(
    'Axios Error in CandidateService.getRouteStats:',
    lease.errors[0]
  );
});

test('a deferred response cannot be observed before it resolves', async () => {
  const pending = deferred();
  const uri = `${candidatesPath}?window=168&minPct=0.1&groupBy=route&limit=100`;
  const lease = loadService('CandidateService', [
    { uri, deferred: pending },
  ]);
  let settled = false;
  const request = lease.service
    .getCandidates({ windowHours: 168, minPct: 0.1, groupBy: 'route', limit: 100 })
    .then(() => (settled = true));
  await Promise.resolve();
  expect(settled).toBe(false);
  pending.resolve(candidates());
  await request;
  expect(settled).toBe(true);
});
