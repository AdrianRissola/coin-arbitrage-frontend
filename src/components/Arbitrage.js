import { arbitrageCardStyle } from '../styleUtil'
import helper from '../helper';
import pushpin from "../../src/pushpin_u1F4CC_icon_24x24.png";

const greenHex = "#0ecb81"


const Arbitrage = (props)=> {
    const header = props.header
    const header2 = props.header2
    const isBestArbitrage = header.toLowerCase().includes("best arbitrage")
    const displayedArbitrage = props.arbitrage
    const ticker = displayedArbitrage.transactions[0].pair
    const darkCardMode = props.darkMode;
    const textColor = props.darkMode ? "white" : "black";

    let styles = isBestArbitrage ? arbitrageCardStyle("40px", darkCardMode) : arbitrageCardStyle("20px", darkCardMode)

    const getHeader = (header, header2) => { return( 
        <div className={styles.cardHeaderClassName} style={{ textAlign: "center", color: isBestArbitrage ? greenHex: null}}>
            <b>{header}</b> 
            { isBestArbitrage ?
                <img  src={pushpin} alt="" align="right"/>
                : null
            }
            { header2 ? 
                <>
                    <br/>
                    <b>{header2}</b>
                </>
                : null
            }
        </div>
    )}
    

    return(
        <div className={styles.cardClassName} style={styles.cardStyle}>
            { getHeader(header, header2) }
            <div className={styles.cardBodyClassName} style={{paddingTop:"0px"}}>
                <table className="table" style={{ color: textColor, width: "100%", tableLayout: "fixed" }}>
                    <colgroup>
                        <col style={{ width: "32%" }} />
                        <col style={{ width: "30%" }} />
                        <col style={{ width: "38%" }} />
                    </colgroup>
                    <thead>
                        <tr>
                            <th style={{paddingTop:"0px"}}></th><th style={{paddingTop:"0px"}}></th><th style={{paddingTop:"0px"}}></th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td align="center" style={{whiteSpace:"nowrap"}}>Operation</td>
                            <td align="center" style={{whiteSpace:"nowrap"}}>Market</td>
                            <td align="center" style={{whiteSpace:"nowrap"}}>Price</td>
                        </tr>
                        <tr>
                            <td align="center" >{displayedArbitrage.transactions[0].type}</td>             
                            <td style={{whiteSpace:"nowrap", fontSize:"0.95rem"}}>{displayedArbitrage.transactions[0].market}</td>
                            <td align="center" style={{color:greenHex, whiteSpace:"nowrap"}} title="Ask">
                                { displayedArbitrage.transactions[0].price.toLocaleString(navigator.language, {maximumSignificantDigits:7}) }
                                <span style={{fontSize:"70%", opacity:0.65}}> · ask</span>
                            </td>
                        </tr>
                        <tr>
                            <td align="center">{displayedArbitrage.transactions[1].type}</td>
                            <td style={{whiteSpace:"nowrap", fontSize:"0.95rem"}}>{displayedArbitrage.transactions[1].market}</td>
                            <td align="center" style={{color:greenHex, whiteSpace:"nowrap"}} title="Bid">
                                { displayedArbitrage.transactions[1].price.toLocaleString(navigator.language, {maximumSignificantDigits:7}) }
                                <span style={{fontSize:"70%", opacity:0.65}}> · bid</span>
                            </td>
                        </tr>
                    </tbody>
                    <tfoot>
                        <tr>
                            {
                                displayedArbitrage.profitPercentage === 0 ?
                                <td style = {{fontWeight: 'bold', textAlign:"center", color:'red'}} colSpan="3">
                                    Non Profitable
                                </td>
                                :
                                <>
                                    <td title={displayedArbitrage.profitPercentage + " %"} style = {{fontWeight: 'bold', textAlign:"center", textDecorationLine: displayedArbitrage.profitPercentage===0?'line-through':'none'}} colSpan="1">
                                        Profit: 
                                    </td>
                                    <td title={displayedArbitrage.profitPercentage + " %"} style = {{fontWeight: 'bold', textAlign:"center", textDecorationLine: displayedArbitrage.profitPercentage===0?'line-through':'none'}} colSpan="2">
                                        <span style={{color:greenHex}}>{displayedArbitrage.profitPercentage.toLocaleString(navigator.language, {maximumSignificantDigits:3})}% {ticker.split('-')[1]}</span>
                                    </td>
                                </>
                            }
                        </tr>
                        {
                            displayedArbitrage.liquidity ?
                            <tr>
                                <td
                                    style={{
                                        textAlign: "center",
                                        fontSize: "75%",
                                        fontWeight: displayedArbitrage.liquidity.illiquid ? "bold" : "normal",
                                        color: displayedArbitrage.liquidity.illiquid ? "#f6465d" : undefined,
                                        opacity: displayedArbitrage.liquidity.illiquid ? 1 : 0.65,
                                    }}
                                    colSpan="3"
                                    title={`realizable ~${displayedArbitrage.liquidity.minRealizable} ${ticker.split('-')[1]} (min of both sides' top-of-book size)`}
                                >
                                    {displayedArbitrage.liquidity.illiquid ? "illiquid · " : ""}
                                    {displayedArbitrage.liquidity.inputNotional !== undefined ?
                                        <>in ≈{displayedArbitrage.liquidity.inputNotional.toLocaleString(navigator.language, {maximumSignificantDigits:4})} {ticker.split('-')[1]} </>
                                        : null}
                                    {displayedArbitrage.liquidity.maxQty ?
                                        <>≤{displayedArbitrage.liquidity.maxQty.toLocaleString(navigator.language, {maximumSignificantDigits:4})} {ticker.split('-')[0]}</>
                                        : null}
                                </td>
                            </tr>
                            : null
                        }
                        {
                            displayedArbitrage.sampler ?
                            <tr>
                                <td
                                    style={{ textAlign: "center", fontSize: "75%" }}
                                    colSpan="3"
                                    title="The sampler would not record this spread"
                                >
                                    <div style={{ opacity: 0.65 }}>not recorded by sampler</div>
                                    {displayedArbitrage.sampler.reasons.map(reason =>
                                        <div
                                            key={reason.type + (reason.market || "")}
                                            style={reason.type === "belowFloor"
                                                ? { opacity: 0.65 }
                                                : { fontWeight: "bold", color: "#f6465d" }}
                                        >
                                            {helper.samplerReasonLabel(reason)}
                                        </div>
                                    )}
                                </td>
                            </tr>
                            : null
                        }
                        {
                            displayedArbitrage.date ?
                            <tr>
                                <td style = {{textAlign:"center", fontSize:"75%", opacity:0.65}} colSpan="3" title={displayedArbitrage.date}>
                                    computed {helper.ageLabel(Date.parse(displayedArbitrage.date))}
                                </td>
                            </tr>
                            : null
                        }
                    </tfoot>
                </table>
            </div>
        </div>
    )
}

export default Arbitrage