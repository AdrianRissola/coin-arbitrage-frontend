import React, { useState } from "react";
import { getMarkets } from "../../service/MarketService"
import { arbitrageCardStyle } from '../../styleUtil'
import MarketStatus from "../../components/MarketStatus";

const hiddenStyle = { overflow: "hidden", height: "1.2rem" };

const GetMarketsInfo = (markets, darkMode) => {
    const [collapsedStyle, setCollapsedStyle] = useState(true);
    const textColor = darkMode ? "white" : "black";


    const handleCollapseOnClick = (market) => {
        market.collapsed = !market.collapsed;
        setCollapsedStyle(!collapsedStyle);
        market.currensStyle = market.collapsed ? {} : hiddenStyle;
    }

    return(
        <div className={ arbitrageCardStyle("20px", darkMode).cardClassName} 
            style={{ marginRight:"1rem", padding: "0rem", borderRadius: "20px"}}>
            <div className={ arbitrageCardStyle("20px", darkMode).cardBodyClassName} >
                <table className="table" style={{ color: textColor}}>
                    <thead>
                        <tr align="center">
                            <th>Market ({markets.length})</th>
                            <th style={{verticalAlign:"top"}}>Available Currency Pairs</th>
                            <th></th>
                            <th></th>
                        </tr>
                        <tr align="center">
                            <th></th>
                            <th>WebSocket</th>
                            <th>Feed · Coverage</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {
                            markets.map( market => {
                                const wsTickers = market.tickers.websocket || [];
                                const hasUsdQuote = wsTickers.some(t => t.endsWith('-USD'));
                                return(
                                    <tr key={ market.name }>
                                        <td title={market.type}>
                                            <a href={ market.website } target="_blank" rel="noopener noreferrer">
                                                { market.name }
                                            </a>
                                            { market.referenceOnly &&
                                                <span title="Reference only: prices are published but excluded from arbitrage" style={{marginLeft:"0.4rem", fontSize:"0.75rem", color:"#f0b90b", fontWeight:"bold"}}>ref-only</span> }
                                        </td>             
                                        <td title={`${wsTickers.length} currency pairs`}>
                                            <div><b>{ wsTickers.length }</b> pairs</div>
                                            <div style={ market.currensStyle || hiddenStyle }> 
                                                { wsTickers.toString() } 
                                            </div>
                                        </td>
                                        <td style={{fontSize:"0.85rem", whiteSpace:"nowrap"}}>
                                            { market.feed && <div>{ market.feed === 'book' ? 'book (local)' : 'ticker' }</div> }
                                            { market.subscription &&
                                                <div>{ market.subscription.mode }{ market.subscription.shards > 1 ? ` · ${market.subscription.shards} shards` : '' }</div> }
                                            { market.samplerCoverage > 0 &&
                                                <div title="Sampler tickers covered out of 27">sampler { market.samplerCoverage }/27</div> }
                                            { hasUsdQuote &&
                                                <div title="Lists USD-quoted pairs">USD ✓</div> }
                                        </td>
                                        <td style={{width:"50px"}}>
                                            <button style={{color: darkMode ? "white" : "black"}} onClick={()=>{handleCollapseOnClick(market)}}>
                                                { !market.collapsed ? "+" : "-" }
                                            </button>
                                        </td>
                                    </tr>
                                )
                            })
                        }
                    </tbody>
                    <tfoot>
                    </tfoot>
                </table>
            </div>
        </div>
    )
}

const MarketStatusView = (props)=> {
    const [markets, setMarkets] = useState([])
    const [requestError, setRequestError] = useState(null);
    const [requestVersion, setRequestVersion] = useState(0);
    const darkMode = props.darkMode
    const marketStatus = props.marketStatus;

    React.useEffect(() => {
        let active = true;
        setRequestError(null);
        getMarkets().then(response => {
            if (active) setMarkets(response.data.sort((m1, m2) => m1.name.localeCompare(m2.name)));
        }).catch(() => {
            if (!active) return;
            setMarkets([]);
            setRequestError('Market information is not available');
        });
        return () => { active = false; };
    }, [requestVersion]);


    return(
        <>
            <div className="row">
                <div className="col-sm-12" style={{textAlign: "center"}}>
                    <h1 style={{fontWeight: 'bold', fontSize:"2.5rem"}}>
                    Markets
                    </h1>
                </div>
            </div>
            {requestError && <div role="alert" className="alert alert-danger">
                {requestError} <button type="button" onClick={() => setRequestVersion(version => version + 1)}>Retry markets</button>
            </div>}
            <div style={{display: "flex", flexWrap: "wrap", justifyContent: "center"}}>
                <div className="col-12 col-sm-12 col-m-6 col-lg-6 col-xl-6" 
                    style={{display: "flex", flexDirection: "row", flexWrap: "wrap", justifyContent: "center"}}> 
                    { GetMarketsInfo(markets, darkMode) }
                </div>
                <div className="col-0 col-sm-0, col-m-6 col-lg-6 col-xl-6" 
                    style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", 
                    alignContent: "stretch", justifyContent: "center", alignItems: "baseline"}}>
                    <MarketStatus marketsStatus = {marketStatus} darkMode = {darkMode}/>
                </div>
            </div>
        </>
    )
}

export default MarketStatusView