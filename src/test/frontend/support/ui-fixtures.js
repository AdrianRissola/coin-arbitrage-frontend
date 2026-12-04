const tickers = require('../../fixtures/contracts/v1/available-tickers.json');
const markets = require('../../fixtures/contracts/v1/markets.json');
const arbitrages = require('../../fixtures/contracts/v1/arbitrages.json');
const clone = (value) => JSON.parse(JSON.stringify(value));
const prices = () => [
  { market: 'Gamma', bid: 124.5, ask: 125.5, price: 125 },
  { market: 'Alpha', bid: 79.5, ask: 80.5, price: 80 },
  { market: 'Beta', bid: 99.5, ask: 100.5, price: 100, connected: false },
];
const opportunity = () => clone(arbitrages[0]);
const pairMap = () => ({
  'Alpha-Gamma': clone(arbitrages[0]),
  'Beta-Gamma': clone(arbitrages[1]),
  'Alpha-Beta': clone(arbitrages[2]),
});

const candidates = () => ({
  meta: {
    windowHours: 168,
    groupBy: 'route',
    effectivePct: 0.1,
    minSamples: 1,
    tickMs: 5000,
    from: '2024-01-01T00:00:00.000Z',
    to: '2024-01-08T00:00:00.000Z',
    routes: 2,
  },
  candidates: [
    {
      ticker: 'BTC-USDT',
      buyMarket: 'alpha',
      sellMarket: 'gamma',
      hits: 480,
      evaluable: 600,
      hitRate: 0.8,
      avgPct: 0.5,
      maxPct: 0.9,
      episodes: 12,
      maxRunSeconds: 5400,
      activeDays: 6,
      lastSeen: '2024-01-08T00:00:00.000Z',
      buySize: 2,
      sellSize: 3,
      lastQty: 2,
      lastInputNotional: 200,
      score: 0.4,
    },
    {
      ticker: 'ETH-USD',
      buyMarket: 'beta',
      sellMarket: 'gamma',
      hits: 60,
      evaluable: 600,
      hitRate: 0.1,
      avgPct: 2,
      maxPct: 2.4,
      episodes: 3,
      maxRunSeconds: 300,
      activeDays: 2,
      lastSeen: '2024-01-07T00:00:00.000Z',
      buySize: null,
      sellSize: null,
      lastQty: null,
      lastInputNotional: null,
      score: 0.2,
    },
  ],
});
const routeStats = () => ({
  meta: {
    ticker: 'BTC-USDT',
    buyMarket: 'alpha',
    sellMarket: 'gamma',
    windowHours: 168,
    from: '2024-01-01T00:00:00.000Z',
    to: '2024-01-08T00:00:00.000Z',
    bucketMs: 900000,
    tickMs: 5000,
    binEdges: [0.05, 0.1, 0.2, 0.3, 0.5, 1, 2],
    statsBuckets: 1,
    coverageBuckets: 2,
  },
  buckets: [
    {
      bucket: '2024-01-07T00:00:00.000Z',
      stats: {
        bins: { b0: 40, b2: 80, b4: 30 },
        sums: { pct: 60 },
        hits: 150,
        maxPct: 0.6,
        episodes: 2,
        maxRunSamples: 30,
        lastBuyAsk: 100,
        lastSellBid: 100.4,
        buySize: 2,
        sellSize: 3,
        lastQty: 2,
        lastInputNotional: 200,
      },
      coverage: {
        ticks: 180,
        evaluableTicks: 170,
        expectedTicks: 180,
        completeness: 1,
        partial: false,
      },
    },
    {
      bucket: '2024-01-07T00:15:00.000Z',
      stats: null,
      coverage: {
        ticks: 90,
        evaluableTicks: 80,
        expectedTicks: 180,
        completeness: 0.5,
        partial: true,
      },
    },
    {
      bucket: '2024-01-07T00:30:00.000Z',
      stats: null,
      coverage: null,
    },
  ],
});
const seedStorage = (data = tickers) => {
  localStorage.setItem('availableWebsocketTickers', JSON.stringify(data));
  localStorage.setItem('availableWebsocketQuoteCurrencies', '["USD","USDT"]');
};

module.exports = {
  tickers,
  markets,
  clone,
  prices,
  opportunity,
  pairMap,
  candidates,
  routeStats,
  seedStorage,
};
