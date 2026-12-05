const ageLabel = (timestamp, now = Date.now()) => {
    if (!timestamp) return null;
    const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    return `${Math.round(minutes / 60)}h ago`;
};

const arbitrageNotAvailable = (currencyPair) => (
    {
        "arbitrage_not_available": {
            message: `Arbitrage not available for: ${currencyPair}`,
            currencyPair: currencyPair,
            transactions: [
                {
                    type: "BUY",
                    market: "NotAvailable",
                    pair: currencyPair,
                    price: ""
                },
                {
                    type: "SELL",
                    market: "NotAvailable",
                    pair: currencyPair,
                    price: ""
                }
            ],
            profitPerUnit: 0,
            profitPercentage: 0,
            date: null
        }
    }
)

const finitePositive = value => typeof value === 'number' && Number.isFinite(value) && value > 0;

const topOfBookSizes = (marketPrices, unit = 'base') => {
    const included = [];
    const excluded = [];
    (marketPrices || []).forEach(row => {
        if (row.connected === false) return excluded.push({ market: row.market, reason: 'disconnected' });
        if (row.stale) return excluded.push({ market: row.market, reason: 'stale' });
        const notional = unit === 'quote';
        const bid = notional ? row.bidSize * row.bid : row.bidSize;
        const ask = notional ? row.askSize * row.ask : row.askSize;
        if (!finitePositive(bid) || !finitePositive(ask)) return excluded.push({ market: row.market, reason: 'no sizes' });
        included.push({ market: row.market, bid, ask });
    });
    const totalBid = included.reduce((sum, row) => sum + row.bid, 0);
    const totalAsk = included.reduce((sum, row) => sum + row.ask, 0);
    const total = totalBid + totalAsk;
    return {
        totalBid,
        totalAsk,
        imbalance: total > 0 ? (totalBid - totalAsk) / total : null,
        counted: included.length,
        total: included.length + excluded.length,
        rows: included
            .map(row => Object.assign({}, row, {
                bidShare: totalBid > 0 ? row.bid / totalBid : null,
                askShare: totalAsk > 0 ? row.ask / totalAsk : null,
                imbalance: (row.bid - row.ask) / (row.bid + row.ask),
            }))
            .sort((a, b) => (b.bid + b.ask) - (a.bid + a.ask) || a.market.localeCompare(b.market)),
        excluded: excluded.sort((a, b) => a.market.localeCompare(b.market)),
    };
};

const imbalanceRuns = (samples, key, maxGapMs) => {
    const runs = [];
    let current = null;
    let previous = null;
    (samples || []).forEach(sample => {
        const value = sample[key];
        const broken = value === null || value === undefined || (previous && sample.t - previous.t > maxGapMs);
        if (broken) current = null;
        if (value === null || value === undefined) return (previous = sample);
        if (!current) runs.push((current = []));
        current.push({ t: sample.t, v: value });
        previous = sample;
    });
    return runs;
};

const helper = { ageLabel, arbitrageNotAvailable, topOfBookSizes, imbalanceRuns };

export { ageLabel, arbitrageNotAvailable, topOfBookSizes, imbalanceRuns };
export default helper;
