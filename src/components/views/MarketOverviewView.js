import React, { useState } from "react";
import MarketPrices from "../MarketPrices";
import TopOfBookSize from "../TopOfBookSize";
import TickerSelector from "../TickerSelector";
import RowFilter from "../filters/RowFilter";
import MarketsComboBoxFilter from "../filters/MarketsCheckboxDropdownFilter";

const MarketOverviewView = (props) => {
    const [marketsFilter, setMarketsFilter] = useState(null);
    const { ticker, darkMode, marketPrices, depthSamples, handleChangeChannelSubscriptionClick } = props;
    const visiblePrices = marketsFilter && marketPrices
        ? marketPrices.filter(price => marketsFilter.includes(price.market))
        : marketPrices;

    return (
        <>
            <TickerSelector
                ticker = { ticker }
                darkMode = { darkMode }
                handleChangeChannelSubscriptionClick = { handleChangeChannelSubscriptionClick }
            />
            <div className="row">
                <div className="col-sm-12" style={{textAlign: "center"}}>
                    <h1 style={{fontWeight: 'bold'}}>
                        { ticker } Market Overview
                    </h1>
                </div>
            </div>
            <RowFilter filters = { [
                <MarketsComboBoxFilter darkMode = { darkMode } onClickFunction = { setMarketsFilter }
                    marketsFilter = { marketsFilter } buttonText = { "Markets"} styleWidth = {"100px"}
                />
            ] }/>
            <div className="market-overview-grid">
                <section aria-label="Market prices">
                    <MarketPrices ticker={ticker} marketPrices={visiblePrices} darkMode={darkMode} stableOrder/>
                </section>
                <section aria-label="Top-of-book size">
                    <TopOfBookSize ticker={ticker} marketPrices={marketPrices} samples={depthSamples}
                        allowedMarkets={marketsFilter} darkMode={darkMode}/>
                </section>
            </div>
        </>
    )
}

export default MarketOverviewView
