import MarketStatusView from "../../components/views/MarketStatusView";
import CandidatesView from "../../components/views/CandidatesView";
import ArbitrageView from "./ArbitrageView";


const buildArbitrageView = (props) => {
    const arbitrageView = props.marketPrices ?
    <ArbitrageView
        ticker = { props.ticker }
        darkMode = { props.darkMode }
        handleChangeChannelSubscriptionClick = { props.handleChangeChannelSubscriptionClick }
        arbitrages = { props.arbitrages }
        marketPrices = { props.marketPrices[0] }
    /> : null;
    return arbitrageView;
}

const buildCandidatesView = (props) => <CandidatesView darkMode = { props.darkMode } />

const buildMarketStatusView = (darkMode, marketStatus) => <MarketStatusView
    darkMode = { darkMode }
    marketStatus = { marketStatus }
/>




export { buildArbitrageView, buildCandidatesView, buildMarketStatusView }
