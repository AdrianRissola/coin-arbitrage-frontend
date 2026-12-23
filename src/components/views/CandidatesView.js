import React, { useState, useCallback, useRef } from "react";
import { getCandidates, getRouteStats } from "../../service/CandidateService";

const BIN_LABELS = ["≥0.05", "≥0.1", "≥0.2", "≥0.3", "≥0.5", "≥1", "≥2"];
const BIN_COLORS = ["#9ecae1", "#6baed6", "#4292c6", "#2171b5", "#08519c", "#08306b", "#041f3f"];
const WINDOWS = [
    { hours: 24, label: "24 h" },
    { hours: 72, label: "3 d" },
    { hours: 168, label: "7 d" },
    { hours: 336, label: "14 d" },
];

const COL_TIPS = {
    "Ticker": "Trading pair (BASE-QUOTE).",
    "Route": "Buy the ask at the first market, sell the bid at the second. Gross spread % = 100·(sell bid − buy ask) / buy ask.",
    "Score": "hit rate × avg spread = expected gross % per evaluated tick. Executable size is NOT part of the score.",
    "Hit rate": "Share of ticks where both markets had fresh quotes AND the route qualified (gross spread above the record minimum).",
    "Avg %": "Average gross spread among qualifying ticks only.",
    "Max %": "Highest gross spread observed in the window.",
    "Episodes": "Separate streaks of qualifying ticks — a new episode starts when the spread comes back after a tick where it disappeared.",
    "Max run": "Longest consecutive streak of qualifying ticks (seconds when the tick interval is known).",
    "Days": "Days in the window with at least one qualifying tick.",
    "Last seen": "Most recent bucket that contained a qualifying tick.",
    "Buy size": "Top-of-book ask size on the buy market at the last qualifying tick — how much you could have bought.",
    "Sell size": "Top-of-book bid size on the sell market at the last qualifying tick — how much you could have sold.",
    "Realizable": "min(buy size, sell size) × buy ask ≈ notional you could have executed at the last qualifying tick.",
    "Routes": "Distinct ticker+route combinations counted.",
    "Hits": "Ticks where the gross spread reached the record minimum (0.05%).",
    "Best route": "Highest-scoring buy→sell route for this ticker.",
    "As buyer": "Routes where this market is on the buy side.",
    "As seller": "Routes where this market is on the sell side.",
    "Market": "Exchange.",
    "Bucket": "Aggregation window (15 min by default). Gaps are missing data, not zero spread.",
    "Coverage": "ticks = samples in the bucket · eval = ticks where both route legs had quotes · % = observed vs expected samples · partial = bucket still open.",
    "Hits by spread bin": "Qualifying ticks per gross-spread band. Darker = larger spread.",
    "Last realizable": "Executable notional at the last qualifying tick: min(buy size, sell size) × buy ask.",
};

const th = label => <th key={label} title={COL_TIPS[label]}>{label}</th>;

const fmtPct = value => (value === null || value === undefined) ? "-" : `${value.toFixed(3)}%`;
const fmtNum = value => (value === null || value === undefined || !Number.isFinite(value)) ? "-" :
    Math.abs(value) >= 1000 ? value.toLocaleString(undefined, { maximumFractionDigits: 0 }) : value.toLocaleString(undefined, { maximumFractionDigits: 4 });
const pad2 = n => String(n).padStart(2, "0");
const fmtLocal = iso => {
    const d = new Date(iso);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

const RouteDetail = ({ detail, loading, darkMode }) => {
    if (loading) return <div style={{ margin: "1rem" }}>Loading route…</div>;
    if (!detail) return null;
    const { meta, buckets } = detail;
    const maxHits = Math.max(1, ...buckets.map(b => (b.stats ? b.stats.hits : 0)));
    const bucketMinutes = meta.bucketMs ? meta.bucketMs / 60000 : null;
    return (
        <div style={{ margin: "1rem 0", padding: "1rem", border: `1px solid ${darkMode ? "#444" : "#ccc"}`, borderRadius: "6px" }}>
            <h5>
                {meta.ticker} · {meta.buyMarket} → {meta.sellMarket}
                <small style={{ marginLeft: "1rem", fontWeight: "normal" }}>
                    {bucketMinutes ? `${bucketMinutes}-min buckets` : "buckets"} · gaps are missing data, not zero spread
                </small>
            </h5>
            {buckets.length === 0 ? <div>No observations in window.</div> : (
                <div style={{ overflowX: "auto" }}>
                    <table className={`table table-sm ${darkMode ? "table-dark" : ""}`}>
                        <thead>
                            <tr>
                                {["Bucket", "Coverage", "Hits by spread bin", "Hits", "Episodes", "Max %", "Last realizable"].map(th)}
                            </tr>
                        </thead>
                        <tbody>
                            {buckets.map(entry => {
                                const time = fmtLocal(entry.bucket).slice(5);
                                const stats = entry.stats;
                                const coverage = entry.coverage;
                                const completeness = coverage && coverage.completeness !== null
                                    ? Math.round(coverage.completeness * 100) : null;
                                return (
                                    <tr key={entry.bucket}>
                                        <td style={{ whiteSpace: "nowrap" }}>{time}</td>
                                        <td>
                                            {coverage
                                                ? `${coverage.ticks} ticks · ${coverage.evaluableTicks} eval · ${completeness === null ? "?" : completeness + "%"}${coverage.partial ? " · partial" : ""}`
                                                : <span title="No coverage observations">gap</span>}
                                        </td>
                                        <td style={{ minWidth: "180px" }}>
                                            {stats ? (
                                                <div style={{ display: "flex", height: "14px", width: "100%", minWidth: "160px" }}>
                                                    {(meta.binEdges || []).map((edge, i) => {
                                                        const count = stats.bins?.[`b${i}`] || 0;
                                                        if (!count) return null;
                                                        return (
                                                            <div key={i}
                                                                title={`${BIN_LABELS[i]}%: ${count} hits`}
                                                                style={{
                                                                    width: `${(count / maxHits) * 100}%`,
                                                                    backgroundColor: BIN_COLORS[i],
                                                                    height: "100%",
                                                                }} />
                                                        );
                                                    })}
                                                </div>
                                            ) : <span title="No qualifying spread hits observed">—</span>}
                                        </td>
                                        <td>{stats ? stats.hits : "—"}</td>
                                        <td>{stats ? stats.episodes : "—"}</td>
                                        <td>{stats ? fmtPct(stats.maxPct) : "—"}</td>
                                        <td>
                                            {stats
                                                ? (stats.lastInputNotional !== null && stats.lastInputNotional !== undefined
                                                    ? `~${fmtNum(stats.lastInputNotional)} (${fmtNum(stats.lastQty)} @ ${fmtNum(stats.lastBuyAsk)})`
                                                    : "-")
                                                : "—"}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

const CandidatesView = (props) => {
    const darkMode = props.darkMode;
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [windowHours, setWindowHours] = useState(props.initial?.windowHours || 168);
    const [minPct, setMinPct] = useState(props.initial?.minPct || 0.1);
    const [groupBy, setGroupBy] = useState(props.initial?.groupBy || "route");
    const [tickerFilter, setTickerFilter] = useState(props.initial?.ticker || "");
    const [selected, setSelected] = useState(null);
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const requestVersion = useRef(0);

    const load = useCallback(async ({ window: w, minPct: p, groupBy: g, ticker: t }) => {
        const version = ++requestVersion.current;
        setError(null);
        try {
            const { data } = await getCandidates({
                windowHours: w, minPct: p, groupBy: g, limit: 100, ticker: t || undefined,
            });
            if (version !== requestVersion.current) return;
            setData(data);
        } catch (e) {
            if (version !== requestVersion.current) return;
            setData(null);
            setError("Candidates service is not available");
        }
    }, []);

    React.useEffect(() => {
        load({ window: windowHours, minPct, groupBy, ticker: tickerFilter.trim() });
    }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

    const applyFilters = (overrides = {}) => {
        const filters = { window: windowHours, minPct, groupBy, ticker: tickerFilter.trim(), ...overrides };
        setData(null);
        setSelected(null);
        setDetail(null);
        if (props.onFiltersChange) props.onFiltersChange(filters);
        load(filters);
    };

    const selectWindow = (hours) => {
        setWindowHours(hours);
        applyFilters({ window: hours });
    };

    const selectGroupBy = (g) => {
        setGroupBy(g);
        applyFilters({ groupBy: g });
    };

    const openRoute = async (row) => {
        const key = `${row.ticker}|${row.buyMarket}|${row.sellMarket}`;
        if (selected === key) {
            setSelected(null);
            setDetail(null);
            return;
        }
        setSelected(key);
        setDetail(null);
        setDetailLoading(true);
        try {
            const { data } = await getRouteStats({
                ticker: row.ticker,
                buyMarket: row.buyMarket,
                sellMarket: row.sellMarket,
                windowHours,
            });
            setDetail(data);
        } catch (e) {
            setDetail({ meta: { ticker: row.ticker }, buckets: [] });
        } finally {
            setDetailLoading(false);
        }
    };

    const btnClass = darkMode ? "btn btn-dark" : "btn btn-light";
    const candidates = data?.candidates || [];

    const columns = groupBy === "ticker"
        ? ["Ticker", "Routes", "Hits", "Avg %", "Max %", "Best route", "Score"]
        : groupBy === "market"
            ? ["Market", "Routes", "As buyer", "As seller", "Score"]
            : ["Ticker", "Route", "Score", "Hit rate", "Avg %", "Max %", "Episodes", "Max run", "Days", "Last seen", "Buy size", "Sell size", "Realizable"];

    const renderRow = (row, index) => {
        if (groupBy === "ticker") {
            return (
                <tr key={index}>
                    <td>{row.ticker}</td>
                    <td>{row.routes}</td>
                    <td>{row.hits}</td>
                    <td>{fmtPct(row.avgPct)}</td>
                    <td>{fmtPct(row.maxPct)}</td>
                    <td>{row.bestRoute ? `${row.bestRoute.buyMarket} → ${row.bestRoute.sellMarket}` : "-"}</td>
                    <td>{row.score?.toFixed(4)}</td>
                </tr>
            );
        }
        if (groupBy === "market") {
            return (
                <tr key={index}>
                    <td>{row.market}</td>
                    <td>{row.routes}</td>
                    <td>{row.asBuyer?.routes}</td>
                    <td>{row.asSeller?.routes}</td>
                    <td>{row.score?.toFixed(4)}</td>
                </tr>
            );
        }
        const key = `${row.ticker}|${row.buyMarket}|${row.sellMarket}`;
        const realizable = row.lastInputNotional ?? null;
        return (
            <tr key={index} onClick={() => openRoute(row)}
                style={{ cursor: "pointer", backgroundColor: selected === key ? (darkMode ? "#2a2a2a" : "#e8f0fe") : undefined }}>
                <td>{row.ticker}</td>
                <td style={{ whiteSpace: "nowrap" }}>{row.buyMarket} → {row.sellMarket}</td>
                <td>{row.score?.toFixed(4)}</td>
                <td>{row.hitRate === null ? "-" : `${(row.hitRate * 100).toFixed(1)}%`}</td>
                <td>{fmtPct(row.avgPct)}</td>
                <td>{fmtPct(row.maxPct)}</td>
                <td>{row.episodes}</td>
                <td>{row.maxRunSeconds ? `${row.maxRunSeconds}s` : row.maxRunSamples}</td>
                <td>{row.activeDays}</td>
                <td>{row.lastSeen ? fmtLocal(row.lastSeen) : "-"}</td>
                <td>{fmtNum(row.buySize)}</td>
                <td>{fmtNum(row.sellSize)}</td>
                <td>{realizable !== null ? `~${fmtNum(realizable)}` : "-"}</td>
            </tr>
        );
    };

    return (
        <div style={{ marginTop: "10px" }}>
            <div className="row">
                <div className="col-sm-12" style={{ textAlign: "center" }}>
                    <h1 style={{ fontWeight: "bold", fontSize: "2.5rem" }}>Opportunities</h1>
                    <p style={{ fontSize: "0.85rem", margin: 0 }}>
                        Every sample compares buy ask vs sell bid across markets; a hit is a sample where gross spread % = 100·(sell bid − buy ask)/buy ask
                        reaches the record minimum. Opportunity score = hit rate × avg spread (expected gross % per evaluated tick). Sizes are evidence, not part of the score.
                    </p>
                </div>
            </div>
            <div className="row" style={{ display: "flex", alignItems: "center", margin: "0 50px 10px" }}>
                <div className="btn-group" role="group" style={{ width: "auto", marginRight: "1rem" }}
                    title="How far back to look for qualifying ticks">
                    {WINDOWS.map(w => (
                        <button key={w.hours} type="button"
                            className={btnClass + (windowHours === w.hours ? " active" : "")}
                            onClick={() => selectWindow(w.hours)}>
                            {w.label}
                        </button>
                    ))}
                </div>
                <div className="btn-group" role="group" style={{ width: "auto", marginRight: "1rem" }}
                    title="route: each buy→sell pair per ticker · ticker: routes merged per pair · market: routes merged per exchange side">
                    {["route", "ticker", "market"].map(g => (
                        <button key={g} type="button"
                            className={btnClass + (groupBy === g ? " active" : "")}
                            onClick={() => selectGroupBy(g)}>
                            {g}
                        </button>
                    ))}
                </div>
                <input type="number" step="0.05" min="0" value={minPct}
                    onChange={e => setMinPct(Number(e.target.value))}
                    style={{ width: "80px", marginRight: "1rem" }}
                    title="Only ticks with gross spread ≥ this % count as hits" />
                <input type="text" placeholder="ticker" value={tickerFilter}
                    onChange={e => setTickerFilter(e.target.value)}
                    style={{ width: "120px", marginRight: "1rem" }}
                    title="Filter to one pair, e.g. BTC-USDT" />
                <button type="button" className={btnClass} onClick={() => applyFilters()}
                    title="Apply the spread % and ticker filters">Find</button>
            </div>
            {error ? <div role="alert" className="alert alert-danger">{error}</div> : null}
            {!data && !error ? (
                <div className="row justify-content-center">
                    <div className="spinner-border" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                </div>
            ) : null}
            {data && (
                <div className="row" style={{ margin: "0 2rem" }}>
                    {selected ? (
                        <RouteDetail detail={detail} loading={detailLoading} darkMode={darkMode} />
                    ) : null}
                    <div style={{ overflowX: "auto" }}>
                        <table className={`table table-sm table-hover ${darkMode ? "table-dark" : ""}`}>
                            <thead>
                                <tr>{columns.map(th)}</tr>
                            </thead>
                            <tbody>
                                {candidates.map(renderRow)}
                            </tbody>
                        </table>
                        {candidates.length === 0 ? <div>No candidates in window.</div> : null}
                    </div>
                </div>
            )}
        </div>
    );
};

export default CandidatesView;
