import React, { useState, useRef, useEffect } from "react";
import { BrowserRouter, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import './App.scss';
import { getWebsocketEndpoint } from './params'
import helper from "./helper";
import Navbar from "./components/Navbar";
import DarkModeButton from "./components/DarkModeButton";
import { buildArbitrageView, buildMarketOverviewView, buildCandidatesView, buildMarketStatusView } from "./components/views/ViewBuilder";
import { useSnackbar } from 'notistack'

const wsReadyState = Object.freeze({
  0: {status: "CONNECTING", variant: "info"},
  1: {status: "OPEN", variant: "success"},
  2: {status: "CLOSING", variant: "warning"},
  3: {status: "CLOSED", variant: "error"},
}) 


const channelOf = selection => selection === 'overview' ? 'arbitrage' : selection;
const DEFAULT_TICKER = 'BTC-USDT';
const routeOf = pathname => {
  const [section, view, ticker] = pathname.split('/').filter(Boolean);
  if (section === 'monitor' && (view === 'arbitrage' || view === 'overview'))
    return { selection: view, ticker: ticker ? decodeURIComponent(ticker) : null };
  if (section === 'opportunities') return { selection: 'opportunities' };
  if (section === 'markets') return { selection: 'markets' };
  return null;
};
const monitorPath = (view, ticker) => `/monitor/${view}/${encodeURIComponent(ticker)}`;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isTicker = value => typeof value === 'string' && value.split('-').length === 2 && value.split('-').every(Boolean);
const isArbitrage = value => isRecord(value) && Array.isArray(value.transactions)
  && value.transactions.length === 2 && value.transactions.every(transaction => isRecord(transaction)
    && isTicker(transaction.pair) && typeof transaction.market === 'string'
    && typeof transaction.type === 'string' && Number.isFinite(transaction.price))
  && Number.isFinite(value.profitPercentage) && Number.isFinite(value.profitPerUnit)
  && typeof value.date === 'string' && (value.message == null || typeof value.message === 'string');
const isOptionalPrice = value => value == null || Number.isFinite(value);
const isPriceMap = value => isRecord(value) && Object.entries(value).every(([ticker, rows]) =>
  isTicker(ticker) && Array.isArray(rows) && rows.every(row => isRecord(row)
    && typeof row.market === 'string' && isOptionalPrice(row.price)
    && isOptionalPrice(row.bid) && isOptionalPrice(row.ask)));
const isValidFrame = response => {
  if (response.message != null && typeof response.message !== 'string') return false;
  if (response.channel === 'arbitrage' && typeof response.ticker !== 'string') return false;
  if (response.channel === 'arbitrage')
    return (response.arbitrages == null || (isRecord(response.arbitrages)
      && Object.entries(response.arbitrages).every(([ticker, records]) => isTicker(ticker) && isRecord(records)
        && Object.entries(records).every(([key, record]) => isArbitrage(record)
          && (key !== 'arbitrage_not_available' || typeof record.message === 'string')))))
      && (response.marketPrices == null || isPriceMap(response.marketPrices));
  if (response.channel === 'markets' && response.markets != null)
    return isRecord(response.markets) && ['connectedMarkets', 'disconnectedMarkets'].every(key =>
      Array.isArray(response.markets[key]) && response.markets[key].every(market => typeof market === 'string'));
  return true;
};

const MonitorApp = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [ws, setWs] = useState(null);
  const [socketGeneration, setSocketGeneration] = useState(0);
  const socketRef = useRef(null);
  const currentWsStatus = useRef(-1);
  const {enqueueSnackbar} = useSnackbar();
  const socketReadyState = ws?.readyState;

  useEffect(() => {
    if (ws && socketRef.current === ws && socketReadyState === ws.CLOSED)
      setSocketGeneration(generation => generation + 1);
  }, [ws, socketReadyState]);

  const [arbitrages, setArbitrages] = useState(helper.initialArbitrage);
  const [marketPrices, setMarketPrices] = useState(null);
  const [ticker, setTicker] = useState("BTC-USDT")
  const [arbitrageChannelMessage, setArbitrageChannelMessage] = useState()
  const [marketPriceChannelMessage, setMarketPriceChannelMessage] = useState()
  const [darkMode, setDarkMode] = useState(true)
  const [currentWsResponse, setCurrentWsResponse] = useState({channel: "arbitrage", ticker: "BTC-USDT"})
  const [marketStatus, setMarketStatus] = useState(null)
  const [webSocketOnMessageEnabled, setWebSocketOnMessageEnabled] = useState(true)
  const [menuSelection, setMenuSelection] = useState('arbitrage');
  const [arbitrageView, setArbitrageView] = useState('arbitrage');
  const [depthHistory, setDepthHistory] = useState(helper.initialDepthHistory);
  const rememberedTicker = useRef(null);
  const [webSocketRequest, setWebSocketRequest] = useState({ channel:"arbitrage", ticker:"BTC-USDT" });
  const streamState = useRef(null);

  useEffect(() => {
    streamState.current = {webSocketRequest, webSocketOnMessageEnabled, menuSelection};
  }, [webSocketRequest, webSocketOnMessageEnabled, menuSelection]);

  const isCurrentSubscription = (channelSubscription) =>
    channelSubscription.ticker !== undefined
    && webSocketRequest.channel === channelSubscription.channel
    && webSocketRequest.ticker === channelSubscription.ticker
  
  // const isConnecting = ws => ws.readyState === ws.CONNECTING
  const isOpen = ws => ws.readyState === ws.OPEN
  // const isClosing = ws => ws.readyState === ws.CLOSING
  const isClosed = ws => ws.readyState === ws.CLOSED


  const handleChangeChannelSubscriptionClick = (channelSubscription) => {
    setWebSocketOnMessageEnabled(true);
    setWebSocketRequest(channelSubscription);
    if(ws && isClosed(ws)) {
      setSocketGeneration(generation => generation + 1);
    } else if(ws && !isCurrentSubscription(channelSubscription) && isOpen(ws)) {
      ws.send(JSON.stringify(channelSubscription));
    }
  }

  useEffect(() => {
  const ws = new WebSocket(getWebsocketEndpoint());
  socketRef.current = ws;
  setWs(ws);
  ws.onopen = (event) => {
    if(socketRef.current === ws && ws.readyState === ws.OPEN)
      ws.send(JSON.stringify(streamState.current.webSocketRequest));
  };

  ws.onerror = (event) => {
    if(socketRef.current !== ws) return;
    setArbitrageChannelMessage("Arbitrage service is not available")
    setMarketPriceChannelMessage("Market prices service is not available")
  } 

  ws.onmessage = function (event) {
    const {webSocketRequest, webSocketOnMessageEnabled, menuSelection} = streamState.current;
    if(socketRef.current !== ws || !webSocketOnMessageEnabled) return;
    
    let response;
    try {
      response = JSON.parse(event.data);
    } catch {
      return;
    }
    if (!isRecord(response) || channelOf(menuSelection) !== response.channel || !isValidFrame(response)) return;
     
    if(response?.channel!=='prices') {
      setCurrentWsResponse({channel: response.channel, ticker: response.ticker})
    }
    
    if(response.channel==='arbitrage' && response.ticker===webSocketRequest.ticker) {
      if(response.arbitrages && Object.keys(response.arbitrages).length>0) {
        const ticker = Object.keys(response.arbitrages)[0]
        setTicker(ticker)
        setArbitrages(Object.keys(response.arbitrages[ticker]).length
          ? response.arbitrages[ticker] : helper.arbitrageNotAvailable(ticker))
        setArbitrageChannelMessage(null)
      } else {
        setTicker(webSocketRequest.ticker)
        setArbitrages(helper.arbitrageNotAvailable(webSocketRequest.ticker))
      }
      if(response.marketPrices) {
        const ticker = Object.keys(response.marketPrices)[0];
        if(response.marketPrices[ticker]) {
          const sortedPrices = response.marketPrices[ticker].sort((mp1, mp2) => (mp1.market > mp2.market) ? 1 : ((mp2.market > mp1.market) ? -1 : 0));
          setMarketPrices([sortedPrices]);
          setDepthHistory(previous => helper.appendDepthSample(previous, ticker, sortedPrices, Date.now()));
          setMarketPriceChannelMessage(null);
        }
      } else {
        setMarketPrices(prev=>prev)
        setMarketPriceChannelMessage(response.message)
      }
    }

    if(response.channel==='markets') {
      if(response.markets) {
        setMarketStatus(response.markets)
      } else {
        setMarketStatus(prev=>prev)
      }
    }

  };
  return () => {
    socketRef.current = null;
    ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
    if(ws.readyState === ws.CONNECTING || ws.readyState === ws.OPEN) ws.close();
  };
  }, [socketGeneration]);
  
  useEffect(() => {
    if(!ws || socketRef.current !== ws || socketReadyState === ws.CLOSED) return;
    if(currentWsStatus.current!==socketReadyState) {
      const currentWsReadyState = wsReadyState[socketReadyState]
      enqueueSnackbar(
        "WebSocket status: " + currentWsReadyState.status,
        { autoHideDuration: 5000, variant: currentWsReadyState.variant }
      )
      currentWsStatus.current = socketReadyState;
    }
  }, [enqueueSnackbar, ws, socketReadyState]);

  const lastHandledLocation = useRef(null);

  useEffect(() => {
    const route = routeOf(location.pathname);
    if (!route || ((route.selection === 'arbitrage' || route.selection === 'overview') && !route.ticker)) {
      const view = route && route.selection === 'overview' ? 'overview' : 'arbitrage';
      navigate(monitorPath(view, rememberedTicker.current || DEFAULT_TICKER), { replace: true });
      return;
    }
    const locationKey = `${location.pathname}${location.search}`;
    if (lastHandledLocation.current === locationKey) return;
    lastHandledLocation.current = locationKey;
    if (route.selection === 'opportunities') {
      setMenuSelection('opportunities');
      setWebSocketOnMessageEnabled(false);
      setCurrentWsResponse({ channel: null, ticker: null });
      return;
    }
    if (route.selection === 'markets') {
      setMenuSelection('markets');
      handleChangeChannelSubscriptionClick({ channel: 'Markets' });
      return;
    }
    rememberedTicker.current = route.ticker;
    setMenuSelection(route.selection);
    setArbitrageView(route.selection);
    handleChangeChannelSubscriptionClick({ channel: 'arbitrage', ticker: route.ticker });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, navigate]);

  const handleTickerSelected = (channelSubscription) => {
    rememberedTicker.current = channelSubscription.ticker;
    const route = routeOf(location.pathname);
    if (route && route.selection === arbitrageView && route.ticker === channelSubscription.ticker)
      handleChangeChannelSubscriptionClick(channelSubscription);
    else
      navigate(monitorPath(arbitrageView, channelSubscription.ticker));
  }

  const menuSelector = Object.freeze({
    arbitrage : () => {return buildArbitrageView(
      {darkMode, ticker, arbitrages, handleChangeChannelSubscriptionClick: handleTickerSelected, marketPrices })},
    overview : () => {return buildMarketOverviewView(
      {darkMode, ticker, handleChangeChannelSubscriptionClick: handleTickerSelected, marketPrices, depthSamples: depthHistory.samples })},
    opportunities: () => {return buildCandidatesView({darkMode,
      initial: {
        windowHours: Number(searchParams.get('window')) || undefined,
        minPct: Number(searchParams.get('minPct')) || undefined,
        groupBy: searchParams.get('groupBy') || undefined,
        ticker: searchParams.get('ticker') || undefined,
      },
      onFiltersChange: filters => setSearchParams(
        Object.fromEntries(Object.entries({
          window: filters.window, minPct: filters.minPct,
          groupBy: filters.groupBy, ticker: filters.ticker,
        }).filter(([, value]) => value !== undefined && value !== null && value !== '')),
        { replace: true }
      ),
    })},
    markets: () => {return buildMarketStatusView(darkMode, marketStatus)}
  })

  return (
      
    <div style={{ backgroundColor: darkMode ? "#E9ECEF" : "white" }}>
 
        
      <Navbar darkMode = {darkMode}
        brandFunction = { ()=>{ rememberedTicker.current = null } }
        brandPath = { monitorPath('arbitrage', DEFAULT_TICKER) }
        arbitragePath = { monitorPath('arbitrage', rememberedTicker.current || DEFAULT_TICKER) }
        overviewPath = { monitorPath('overview', rememberedTicker.current || DEFAULT_TICKER) }
        opportunitiesPath = "/opportunities"
        marketsPath = "/markets"
        darkModeButton = { {component: DarkModeButton, darkMode: darkMode, darkModeSetFunction: setDarkMode} }
      />
      
      { arbitrageChannelMessage ? 
        <>
          <span style={{color:'red', padding:'10px'}}>{arbitrageChannelMessage}</span>
          <br/>
        </>
        : null
      }
      { marketPriceChannelMessage? 
        <span style={{color:'red', padding:'10px'}}>{marketPriceChannelMessage}</span> 
        : null
      }

      <div style={{ marginLeft:"1rem", marginRight:"1rem" }}>

        { menuSelector[currentWsResponse.channel === 'arbitrage' ? arbitrageView : (currentWsResponse.channel || menuSelection)]() }

      </div>
      
    </div>
  )
};

const App = () => (
  <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <MonitorApp />
  </BrowserRouter>
);

export default App;