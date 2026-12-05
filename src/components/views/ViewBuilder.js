import MarketStatusView from "../../components/views/MarketStatusView";
import CandidatesView from "../../components/views/CandidatesView";
import ArbitrageView from "./ArbitrageView";
import MarketOverviewView from "./MarketOverviewView";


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

const buildMarketOverviewView = (props) => props.marketPrices ?
    <MarketOverviewView
        ticker = { props.ticker }
        darkMode = { props.darkMode }
        handleChangeChannelSubscriptionClick = { props.handleChangeChannelSubscriptionClick }
        marketPrices = { props.marketPrices[0] }
        depthSamples = { props.depthSamples }
    /> : null;

const buildCandidatesView = (props) => <CandidatesView
    darkMode = { props.darkMode }
    initial = { props.initial }
    onFiltersChange = { props.onFiltersChange }
/>

const buildMarketStatusView = (darkMode, marketStatus) => <MarketStatusView
    darkMode = { darkMode }
    marketStatus = { marketStatus }
/>




export { buildArbitrageView, buildMarketOverviewView, buildCandidatesView, buildMarketStatusView }
