import { useMemo, useState } from "react";
import { marketPricesCardStyle } from "../styleUtil";
import helper from "../helper";

const bidColor = "#0ecb81";
const askColor = "#f6465d";
const mutedStyle = { fontSize: "75%", opacity: 0.65 };
const RADIUS = 15.9155;

const formatSize = value => value.toLocaleString(navigator.language, { maximumSignificantDigits: 4 });
const formatPct = value => value === null || value === undefined ? "—" : `${Math.round(value * 100)}%`;
const formatSigned = value => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(Math.round(value * 100))}%`;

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

const OrderBookDepth = (props) => {
    const [unit, setUnit] = useState("base");
    const ticker = props.ticker || "coin-coin";
    const [base, quote] = ticker.split("-");
    const styles = marketPricesCardStyle(props.darkMode);
    const textColor = props.darkMode ? "white" : "black";
    const depth = useMemo(() => helper.orderBookDepth(props.marketPrices, unit), [props.marketPrices, unit]);
    const maxSide = Math.max(1, ...depth.rows.map(row => Math.max(row.bid, row.ask)));
    const unitLabel = unit === "base" ? base : quote;
    const btnClass = props.darkMode ? "btn btn-dark btn-sm" : "btn btn-light btn-sm";

    return (
        <div className={styles.cardClassName} style={{ ...styles.cardStyle, width: "400px", maxWidth: "100%" }}>
            <div className={styles.cardBodyClassName} style={{ color: textColor }}>
                <h5 style={{ textAlign: "center", marginBottom: 0 }}>Order book depth</h5>
                <p style={{ ...mutedStyle, lineHeight: 1.3, textAlign: "center" }}>
                    Resting size at each exchange's best bid and best ask (top of book only): buyers vs. sellers waiting at the best price.
                    A snapshot of intent, not executed trades or volume — orders can change or be withdrawn at any moment.
                </p>
                <div className="btn-group" role="group" aria-label="Depth unit" style={{ display: "flex", justifyContent: "center", marginBottom: "0.5rem" }}>
                    {[["base", base], ["quote", `${quote} value`]].map(([key, label]) => (
                        <button key={key} type="button" aria-pressed={unit === key}
                            className={btnClass + (unit === key ? " active" : "")}
                            onClick={() => setUnit(key)}>{label}</button>
                    ))}
                </div>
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
                        <table aria-label="Depth by exchange" className="table table-sm"
                            style={{ color: textColor, width: "100%", tableLayout: "fixed", fontSize: "0.75rem", marginTop: "0.5rem" }}>
                            <colgroup>
                                <col style={{ width: "26%" }} /><col style={{ width: "30%" }} />
                                <col style={{ width: "15%" }} /><col style={{ width: "15%" }} /><col style={{ width: "14%" }} />
                            </colgroup>
                            <thead>
                                <tr>
                                    <th>Exchange</th>
                                    <th title={`Bid size (left, green) vs ask size (right, red), in ${unitLabel}`}>Bid ◂ ▸ Ask</th>
                                    <th title="Share of all resting bids that sits at this exchange">% bids</th>
                                    <th title="Share of all resting asks that sits at this exchange">% asks</th>
                                    <th title="(bid − ask) / (bid + ask) at this exchange">Balance</th>
                                </tr>
                            </thead>
                            <tbody>
                                {depth.rows.map(row => (
                                    <tr key={row.market}
                                        title={`${row.market}: bids ${formatSize(row.bid)} · asks ${formatSize(row.ask)} ${unitLabel}`}>
                                        <td style={{ fontWeight: "bold", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.market}</td>
                                        <td>
                                            <div style={{ display: "flex", height: "10px", alignItems: "center" }}>
                                                <div style={{ width: "50%", display: "flex", justifyContent: "flex-end" }}>
                                                    <div data-testid={`bid-bar-${row.market}`} style={{ width: `${(row.bid / maxSide) * 100}%`, height: "10px", backgroundColor: bidColor }} />
                                                </div>
                                                <div style={{ width: "50%" }}>
                                                    <div data-testid={`ask-bar-${row.market}`} style={{ width: `${(row.ask / maxSide) * 100}%`, height: "10px", backgroundColor: askColor }} />
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ textAlign: "right" }}>{formatPct(row.bidShare)}</td>
                                        <td style={{ textAlign: "right" }}>{formatPct(row.askShare)}</td>
                                        <td style={{ textAlign: "right", color: row.imbalance >= 0 ? bidColor : askColor }}>{formatSigned(row.imbalance)}</td>
                                    </tr>
                                ))}
                                {depth.excluded.map(row => (
                                    <tr key={row.market} style={{ opacity: 0.55 }} title={`${row.market}: excluded (${row.reason})`}>
                                        <td style={{ fontWeight: "bold", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.market}</td>
                                        <td colSpan={4} style={mutedStyle}>n/d — {row.reason}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </>
                )}
            </div>
        </div>
    );
};

export default OrderBookDepth;
