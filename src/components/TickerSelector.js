import React, { useState, useEffect } from "react";
import TickerButtons from "./TickerButtons";
import "../HorizontalScroll.css";
import { getAllAvailableTickers } from "../service/MarketService";
import { Button, Tooltip } from '@mui/material';

const leftScroll = (id) => {
    const left = document.querySelector("#"+id.concat('scroll'));
    left?.scrollBy(200, 0);
}

const rightScroll = (id) => {
    const right = document.querySelector("#"+id.concat('scroll'));
    right?.scrollBy(-200, 0);
}

const TickerSelector = (props) => {
    const [initialBase, initialQuote] = (props.ticker || "BTC-USDT").split("-");
    const [pairCurrencies, setPairCurrencies] = useState([]);
    const [requestError, setRequestError] = useState(null);
    const [requestVersion, setRequestVersion] = useState(0);
    const [baseCurrencies, setBaseCurrencies] = useState([]);
    const [quoteCurrencies, setQuoteCurrencies] = useState([]);
    const [baseCurrency, setBaseCurrency]  = useState({ name: initialBase });
    const [quoteCurrency, setQuoteCurrency]  = useState(initialQuote);
    const handleChangeChannelSubscriptionClick = props.handleChangeChannelSubscriptionClick;
    const darkMode = props.darkMode;
    const btnGroupClassName = darkMode ? "btn btn-dark" : "btn btn-light";

    useEffect(() => {
        let active = true;
        setRequestError(null);
        getAllAvailableTickers().then( response => {
            if (!active) return;
            setPairCurrencies(response.data);
            setBaseCurrencies(
                Array.from(
                    new Map(
                        response.data.map(pc => {
                            const key = pc.name.split('-')[0];
                            return [
                                key,
                                {
                                    name: key,
                                    description: pc.description.split('-')[0].trim()
                                }
                            ];
                        })
                    ).values()
                ).sort((a, b) => a.name.localeCompare(b.name))
            )
            setQuoteCurrencies(
                Array.from(
                    new Map(
                        response.data.map(pc => {
                            const key = pc.name.split('-')[1];
                            return [
                                key,
                                {
                                    name: key,
                                    description: pc.description.split('-')[1].trim()
                                }
                            ];
                        })
                    ).values()
                ).sort((a, b) => a.name.localeCompare(b.name))
            )
        }).catch(() => {
            if (!active) return;
            setPairCurrencies([]);
            setBaseCurrencies([]);
            setQuoteCurrencies([]);
            setRequestError('Ticker information is not available');
        });
        return () => { active = false; };
    }, [requestVersion]);

    const getTickerButtonsComponent = (baseCurrency, quoteCurrency) => {
        return (
          <TickerButtons
            tickers = { pairCurrencies.filter(at => {
                return baseCurrency ? at.name.split("-")[0] === baseCurrency : at.name.split("-")[1] === quoteCurrency
            })}
            selectedTicker = { props.ticker }
            handleChangeChannelSubscriptionClick = { handleChangeChannelSubscriptionClick }
            darkMode = { darkMode }
          />
        )
    }

    return(
        <>
            {requestError && <div role="alert" className="alert alert-danger">
                {requestError} <button type="button" onClick={() => setRequestVersion(version => version + 1)}>Retry tickers</button>
            </div>}
            <div className="row justify-content-center">
                <div className="col-10">
                    <div className="btn-group position-relative overflow-auto" role="group" style={{marginTop: '10px', width:'-webkit-fill-available'}}>
                        <Tooltip title="Select Base Currency" placement="left" arrow enterTouchDelay={0} >
                            <div>
                                <Button className={btnGroupClassName} disabled
                                    style={{borderRadius:'0', opacity: '0.5', backgroundColor: 'black', height:"38px",
                                        color:"white", width: '-webkit-fill-available', maxWidth:'fit-content'}} >
                                    Base:
                                </Button>
                            </div>
                        </Tooltip>
                        {
                            baseCurrencies?.map(bc => (
                                <React.Fragment key={ `quoteCurrency_${bc.name}` }>
                                    <input onClick={() => {setBaseCurrency(bc);setQuoteCurrency(null)}}
                                        defaultChecked={bc.name===initialBase ? true : false} type="radio" className="btn-check"
                                        name="btnradio" id={`baseCurrency_${bc.name}`} autoComplete="off"
                                    />
                                    <Tooltip title={bc.description} placement="bottom" arrow>
                                        <label className={btnGroupClassName} htmlFor={`baseCurrency_${bc.name}`}  >
                                            {bc.name}
                                        </label>
                                    </Tooltip>
                                </React.Fragment>
                            ))
                        }
                    </div>
                </div>
            </div>
            <div className="row justify-content-center" >
                <div className="col-10" >
                    <div className="btn-group position-relative overflow-auto" role="group" style={{marginTop: '10px', width:'-webkit-fill-available'}}>
                        <Tooltip title="Select Quote Currency" placement="left" arrow enterTouchDelay={0}>
                            <div>
                                <Button className={btnGroupClassName} disabled
                                    style={{borderRadius:'0', opacity: '0.5', backgroundColor: 'black', height:"38px",
                                        color:"white", width: '-webkit-fill-available', maxWidth:'fit-content'}} >
                                    Quote:
                                </Button>
                            </div>
                        </Tooltip>
                        {
                            quoteCurrencies?.map(qc => (
                                <React.Fragment key={ `quoteCurrency_${qc.name}` }>
                                    <input onClick={() => {setQuoteCurrency(qc);setBaseCurrency(null);}}
                                        defaultChecked={qc.name===initialQuote ? true : false} type="radio" className="btn-check" name="btnradio"
                                        id={`quoteCurrency_${qc.name}`} autoComplete="off"
                                    />
                                    <Tooltip title={qc.description} placement="bottom" arrow>
                                        <label className={btnGroupClassName} htmlFor={`quoteCurrency_${qc.name}`} >
                                            {qc.name}
                                        </label>
                                    </Tooltip>
                                </React.Fragment>
                            ))
                        }

                    </div>
                </div>
            </div>
            <div className="row justify-content-center" style={{ height: "71px", marginTop: '10px' }}>
                <div className="col-sm-10" >
                    <div className="cover" >
                        <button type="button" className="left" onClick={ ()=>{rightScroll(baseCurrency?.name || quoteCurrency?.name)} } >
                            <i className='fa fa-angle-double-left' style={{fontSize:"38px"}}></i>
                        </button>
                        <div className="scroll-images" id={(baseCurrency?.name || quoteCurrency?.name).concat('scroll')}>
                            { getTickerButtonsComponent(baseCurrency?.name, quoteCurrency?.name) }
                        </div>
                        <button className="right" onClick={ ()=>{leftScroll(baseCurrency?.name || quoteCurrency?.name)} }>
                            <i className='fa fa-angle-double-right' style={{fontSize:"38px"}}></i>
                        </button>
                    </div>
                </div>
            </div>
        </>
    )
}

export default TickerSelector;
