const { loadService } = require('../support/service-harness');
const { candidates } = require('../support/ui-fixtures');
const tickers = require('../../fixtures/contracts/v1/available-tickers.json');

test.each([
  [
    'CandidateService',
    'http://127.0.0.1:1',
    'http://127.0.0.1:1coin-arbitrage/crypto/arbitrage-candidates?window=168',
    candidates(),
    (service) => service.getCandidates({ windowHours: 168 }),
  ],
  [
    'CandidateService',
    'http://127.0.0.1:1//',
    'http://127.0.0.1:1//coin-arbitrage/crypto/arbitrage-candidates?window=168',
    candidates(),
    (service) => service.getCandidates({ windowHours: 168 }),
  ],
  [
    'MarketService',
    'http://127.0.0.1:1',
    'http://127.0.0.1:1coin-arbitrage/crypto/available-tickers',
    tickers,
    null,
  ],
  [
    'MarketService',
    'http://127.0.0.1:1//',
    'http://127.0.0.1:1//coin-arbitrage/crypto/available-tickers',
    tickers,
    null,
  ],
])(
  '%s retains literal endpoint concatenation for %s',
  async (name, base, uri, data, invoke) => {
    process.env.REACT_APP_API_REST_ENDPOINT = base;
    const lease = loadService(name, [{ uri, data }], invoke ? 0 : 2);
    if (invoke) await invoke(lease.service);
    else await lease.waitForImports();
    expect(lease.calls[0].uri).toBe(uri);
    expect(lease.calls[0].method).toBe('get');
  }
);

test('the endpoint is captured at module import rather than reread for each call', async () => {
  const uri =
    'http://127.0.0.1:1/coin-arbitrage/crypto/arbitrage-candidates?window=168';
  const lease = loadService('CandidateService', [{ uri, data: candidates() }]);
  process.env.REACT_APP_API_REST_ENDPOINT = 'http://127.0.0.1:1/changed/';
  await lease.service.getCandidates({ windowHours: 168 });
  expect(lease.calls[0].uri).toBe(uri);
});
