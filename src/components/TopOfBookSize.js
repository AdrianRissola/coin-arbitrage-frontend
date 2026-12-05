import { useMemo, useState } from "react";
import { marketPricesCardStyle } from "../styleUtil";
import helper, { DEPTH_WINDOW_MS } from "../helper";

const bidColor = "#0ecb81";
const askColor = "#f6465d";
const mutedStyle = { fontSize: "75%", opacity: 0.65 };
const RADIUS = 15.9155;
const WINDOW_MS = DEPTH_WINDOW_MS;
const SAMPLE_MS = 1000;
const CHART_W = 240;
const CHART_H = 60;
const TREND_HEIGHT = 70;
const SUMMARY_MIN_HEIGHT = 205;

const formatClock = ms => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

const Trend = ({ samples, unit }) => {
    const runs = helper.imbalanceRuns(samples, unit, SAMPLE_MS * 2.5);
    const hasData = runs.length > 0;
    const newest = hasData ? samples[samples.length - 1].t : null;
    const elapsed = hasData ? newest - samples[0].t : 0;
    const x = t => CHART_W - ((newest - t) / WINDOW_MS) * CHART_W;
    const y = v => CHART_H / 2 - (v * CHART_H) / 2;
    const last = hasData ? samples[samples.length - 1][unit] : null;
    return (
        <div style={{ marginTop: "0.5rem" }}>
            <div style={{ ...mutedStyle, textAlign: "center", minHeight: "1.5em" }}>
                Instant imbalance, last {formatClock(WINDOW_MS)} (this session only)
                {hasData && elapsed < WINDOW_MS - SAMPLE_MS * 5 ? ` — collecting ${formatClock(elapsed)} of ${formatClock(WINDOW_MS)}` : ""}
            </div>
            {hasData ? (
                <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} role="img" aria-label="Imbalance trend, last 2 minutes"
                    style={{ width: "100%", height: `${TREND_HEIGHT}px`, display: "block" }} preserveAspectRatio="none">
                    <rect x="0" y="0" width={CHART_W} height={CHART_H / 2} fill={bidColor} opacity="0.12" />
                    <rect x="0" y={CHART_H / 2} width={CHART_W} height={CHART_H / 2} fill={askColor} opacity="0.12" />
                    <line x1="0" y1={CHART_H / 2} x2={CHART_W} y2={CHART_H / 2} stroke="currentColor" opacity="0.4" strokeWidth="0.5" />
                    {runs.map(run => run.length === 1
                        ? <circle key={run[0].t} data-testid="trend-point" cx={x(run[0].t)} cy={y(run[0].v)} r="1.2" fill="currentColor" />
                        : <polyline key={run[0].t} data-testid="trend-run" fill="none" stroke="currentColor" strokeWidth="1.2"
                            vectorEffect="non-scaling-stroke"
                            points={run.map(point => `${x(point.t).toFixed(1)},${y(point.v).toFixed(1)}`).join(" ")} />)}
                </svg>
            ) : (
                <div data-testid="trend-placeholder" style={{ ...mutedStyle, height: `${TREND_HEIGHT}px`, display: "flex", alignItems: "center", justifyContent: "center", border: "1px dashed currentColor" }}>
                    Waiting for data…
                </div>
            )}
            <div style={{ ...mutedStyle, display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: bidColor }}>▲ buyers</span>
                <span>now {last === null || last === undefined ? "—" : formatSigned(last)}</span>
                <span style={{ color: askColor }}>▼ sellers</span>
            </div>
        </div>
    );
};

const formatSize = value => value.toLocaleString(navigator.language, { maximumSignificantDigits: 4 });
const formatPct = value => value === null || value === undefined ? "—" : value > 0 && value < 0.005 ? "<1%" : `${Math.round(value * 100)}%`;
const formatSigned = value => {
    const rounded = Math.round(value * 100);
    return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded)}%`;
};

const Donut = ({ bid, ask, imbalance }) => {
    const total = bid + ask;
    const bidShare = total > 0 ? (bid / total) * 100 : 0;
    const label = imbalance === null ? "—" : formatSigned(imbalance);
    const caption = imbalance === null || imbalance === 0 ? "balanced" : imbalance > 0 ? "buyers" : "sellers";
    return (
        <svg viewBox="0 0 42 42" role="img" style={{ width: "150px", height: "150px" }}
            aria-label={`Resting bids ${formatPct(total > 0 ? bid / total : null)}, resting asks ${formatPct(total > 0 ? ask / total : null)}`}>
            <circle cx="21" cy="21" r={RADIUS} fill="none" stroke={askColor} strokeWidth="5" />
            <circle cx="21" cy="21" r={RADIUS} fill="none" stroke={bidColor} strokeWidth="5"
                strokeDasharray={`${bidShare} ${100 - bidShare}`} strokeDashoffset="25" />
            <text x="21" y="21" textAnchor="middle" fontSize="6" fontWeight="bold" fill="currentColor">{label}</text>
            <text x="21" y="26.5" textAnchor="middle" fontSize="3.4" fill="currentColor" opacity="0.7">{caption}</text>
        </svg>
    );
};

const TopOfBookSize = (props) => {
    const [unit, setUnit] = useState("base");
    const ticker = props.ticker || "coin-coin";
    const [base, quote] = ticker.split("-");
    const styles = marketPricesCardStyle(props.darkMode);
    const textColor = props.darkMode ? "white" : "black";
    const allowed = props.allowedMarkets || null;
    const depth = useMemo(() => helper.topOfBookSizes(props.marketPrices, unit, allowed), [props.marketPrices, unit, allowed]);
    const trendSamples = useMemo(
        () => (props.samples || []).map(sample => ({ t: sample.t, [unit]: helper.topOfBookSizes(sample.quotes, unit, allowed).imbalance })),
        [props.samples, unit, allowed]
    );
    const lines = useMemo(
        () => [
            ...depth.rows.map(row => ({ ...row, kind: "data" })),
            ...depth.excluded.map(row => ({ ...row, kind: "excluded" })),
        ].sort((a, b) => a.market.localeCompare(b.market)),
        [depth]
    );
    const unitLabel = unit === "base" ? base : quote;
    const btnClass = props.darkMode ? "btn btn-dark btn-sm" : "btn btn-light btn-sm";

    return (
        <div className={styles.cardClassName} style={{ ...styles.cardStyle, width: "400px", maxWidth: "100%" }}>
            <div className={styles.cardBodyClassName} style={{ color: textColor }}>
                <h5 style={{ textAlign: "center", marginBottom: 0 }}>Top-of-book size</h5>
                <p style={{ ...mutedStyle, lineHeight: 1.3, textAlign: "center" }}>
                    Resting size at each exchange's best bid and best ask (top of book only): buyers vs. sellers waiting at the best price.
                    A snapshot of intent, not executed trades or volume — orders can change or be withdrawn at any moment.
                </p>
                <div className="btn-group" role="group" aria-label="Size unit" style={{ display: "flex", justifyContent: "center", marginBottom: "0.5rem" }}>
                    {[["base", base], ["quote", `${quote} value`]].map(([key, label]) => (
                        <button key={key} type="button" aria-pressed={unit === key}
                            className={btnClass + (unit === key ? " active" : "")}
                            onClick={() => setUnit(key)}>{label}</button>
                    ))}
                </div>
                <div data-testid="size-summary" style={{ minHeight: `${SUMMARY_MIN_HEIGHT}px`, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                    {depth.counted === 0 ? (
                        <div style={{ textAlign: "center", fontSize: "0.85rem" }}>
                            No order-book sizes available for {ticker} yet
                            {depth.excluded.length ? ` (${depth.excluded.length} exchange${depth.excluded.length === 1 ? "" : "s"} excluded)` : ""}.
                        </div>
                    ) : (
                        <>
                            <div style={{ display: "flex", justifyContent: "center" }}>
                                <Donut bid={depth.totalBid} ask={depth.totalAsk} imbalance={depth.imbalance} />
                            </div>
                            <div style={{ textAlign: "center", fontSize: "0.8rem" }}>
                                <span style={{ color: bidColor, fontWeight: "bold" }}>Bids {formatSize(depth.totalBid)}</span>
                                {" · "}
                                <span style={{ color: askColor, fontWeight: "bold" }}>Asks {formatSize(depth.totalAsk)}</span>
                                {" "}{unitLabel}
                            </div>
                            <div style={{ ...mutedStyle, textAlign: "center" }}>
                                {depth.counted} of {depth.total} exchanges with fresh sizes
                            </div>
                        </>
                    )}
                </div>
                <Trend samples={trendSamples} unit={unit} />
                {lines.length > 0 ? (
                    <table aria-label="Size by exchange" className="table table-sm"
                        style={{ color: textColor, width: "100%", tableLayout: "fixed", fontSize: "0.75rem", marginTop: "0.5rem" }}>
                        <colgroup>
                            <col style={{ width: "24%" }} /><col style={{ width: "24%" }} />
                            <col style={{ width: "16%" }} /><col style={{ width: "16%" }} /><col style={{ width: "20%" }} />
                        </colgroup>
                        <thead>
                            <tr>
                                <th style={{ whiteSpace: "nowrap" }}>Exchange</th>
                                <th style={{ whiteSpace: "nowrap" }} title={`Share of this exchange's resting size on the bid side (green) vs the ask side (red)`}>Bid / Ask</th>
                                <th style={{ whiteSpace: "nowrap", textAlign: "right" }} title="Share of all resting bids that sits at this exchange">% bids</th>
                                <th style={{ whiteSpace: "nowrap", textAlign: "right" }} title="Share of all resting asks that sits at this exchange">% asks</th>
                                <th style={{ whiteSpace: "nowrap", textAlign: "right" }} title="(bid − ask) / (bid + ask) at this exchange">Balance</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lines.map(row => row.kind === "data" ? (
                                <tr key={row.market}
                                    title={`${row.market}: bids ${formatSize(row.bid)} · asks ${formatSize(row.ask)} ${unitLabel}`}>
                                    <td style={{ fontWeight: "bold", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.market}</td>
                                    <td>
                                        <div style={{ display: "flex", height: "10px", width: "100%" }}>
                                            <div data-testid={`bid-bar-${row.market}`} style={{ width: `${(row.bid / (row.bid + row.ask)) * 100}%`, height: "10px", backgroundColor: bidColor }} />
                                            <div data-testid={`ask-bar-${row.market}`} style={{ width: `${(row.ask / (row.bid + row.ask)) * 100}%`, height: "10px", backgroundColor: askColor }} />
                                        </div>
                                    </td>
                                    <td style={{ textAlign: "right" }}>{formatPct(row.bidShare)}</td>
                                    <td style={{ textAlign: "right" }}>{formatPct(row.askShare)}</td>
                                    <td style={{ textAlign: "right", color: row.imbalance >= 0 ? bidColor : askColor }}>{formatSigned(row.imbalance)}</td>
                                </tr>
                            ) : (
                                <tr key={row.market} style={{ opacity: 0.55 }} title={`${row.market}: excluded (${row.reason})`}>
                                    <td style={{ fontWeight: "bold", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.market}</td>
                                    <td colSpan={4} style={mutedStyle}>n/d — {row.reason}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : null}
            </div>
        </div>
    );
};

export default TopOfBookSize;
