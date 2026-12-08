import React, { useState } from "react";
import MarketFilter from "../filters/MarketFilter";
import MarketPrices from "../MarketPrices";
import MinProfitFilter from "../filters/MinProfitFilter";
import RowFilter from "../filters/RowFilter";
import TickerSelector from "../TickerSelector";
import MarketsArbitrage from "../MarketsArbitrage";
import MarketsComboBoxFilter from "../filters/MarketsCheckboxDropdownFilter";
import SamplerParityFilter from "../filters/SamplerParityFilter";

const ArbitrageView = (props)=> {
    const [marketFilter, setMarketFilter] = useState("");
    const [marketsFilter, setMarketsFilter] = useState([]);
    const [minProfitFilter, setMinProfitFilter] = useState(0);
    const [hideUnrecorded, setHideUnrecorded] = useState(false);
    const ticker = props.ticker;
    const handleChangeChannelSubscriptionClick = props.handleChangeChannelSubscriptionClick;
    const arbitrages = props.arbitrages;
    const marketPrices = props.marketPrices;
    const darkMode = props.darkMode;
    const unrecordedCount = Object.values(arbitrages || {}).filter(arbitrage => arbitrage.sampler).length;

    const getArbitrageFilters = () => {
        return (
          [
            <MarketFilter marketFilter = {marketFilter} marketFilterSetFunction = {setMarketFilter} 
                darkMode={darkMode} marginRight={"5px"}
            />,
            <MinProfitFilter minProfitFilter = {minProfitFilter} minProfitFilterSetFunction = {setMinProfitFilter} 
                darkMode={darkMode} marginRight={"5px"}
            />,
            <MarketsComboBoxFilter darkMode = { darkMode } onClickFunction = { setMarketsFilter }
                marketsFilter = { marketsFilter } buttonText = { "Markets"} styleWidth = {"100px"}
            />,
            <SamplerParityFilter darkMode = { darkMode } hideUnrecorded = { hideUnrecorded }
                hideUnrecordedSetFunction = { setHideUnrecorded } unrecordedCount = { unrecordedCount }
                styleWidth = {"290px"}
            />
          ]
        )  
    }

    return(
        <>  
            <TickerSelector
                ticker = { ticker }
                darkMode = { darkMode }
                handleChangeChannelSubscriptionClick = { handleChangeChannelSubscriptionClick }
            />
            <div className="row">
                <div className="col-sm-12" style={{textAlign: "center"}}>
                    <h1 style={{fontWeight: 'bold'}}>
                        { ticker } Arbitrage
                    </h1>
                </div>
            </div>
            <RowFilter filters = { getArbitrageFilters() }/>
            <div className="arbitrage-page-grid">
                <section className="arbitrage-card-grid" aria-label="Arbitrage opportunities">
                    <MarketsArbitrage
                        arbitrages = {arbitrages}
                        marketFilter = {marketFilter}
                        marketsFilter = {marketsFilter}
                        minProfitFilter = {minProfitFilter}
                        hideUnrecorded = {hideUnrecorded}
                        ticker = {ticker}
                        darkMode = {darkMode}
                    />
                </section>
                <aside className="arbitrage-prices-panel" aria-label="Market prices">
                    <MarketPrices ticker={ticker} marketPrices={marketPrices} darkMode = {darkMode}/>
                </aside>
            </div>
        </>
    )
}

export default ArbitrageView
