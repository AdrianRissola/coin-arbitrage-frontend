import Arbitrage from "./Arbitrage";
import ArbitrageMiniCard from "./ArbitrageMiniCard";
import { arbitrageCardStyle } from "../styleUtil";

const tableStyleForBestArbitrage = {
    borderRadius: "40px", width: "400px", 
    marginLeft: '2rem', marginRight: '-1rem', 
    borderStyle:'solid', borderColor:"green"
}

const tableStyleArbitrage = {
    borderRadius: "20px", 
    width: "400px", marginLeft: '2rem', 
    marginRight: '-1rem', 
    borderStyle:'solid', borderColor:"#aaaaaa",
}

const MarketsArbitrage = (props) => {
    const darkMode = props.darkMode
    const arbitrages = props.arbitrages
    const marketFilter = props.marketFilter
    const marketsFilter = props.marketsFilter
    const minProfitFilter = props.minProfitFilter
    const isHidden = key => props.hideUnrecorded && arbitrages[key].sampler
    const marketPairs = props.arbitrages ? Object.keys(arbitrages).sort() : [];
    const visibleKeys = props.arbitrages ? Object.keys(arbitrages).filter(key => !isHidden(key)) : []
    const allHidden = props.arbitrages && Object.keys(arbitrages).length > 0 && visibleKeys.length === 0
    const arbitrageComponents = []

    if (allHidden) {
      const styles = arbitrageCardStyle("40px", darkMode)
      const textColor = darkMode ? "white" : "black"
      arbitrageComponents.push(
        <div key="Best Arbitrage" className={styles.cardClassName} style={styles.cardStyle}>
          <div className={styles.cardHeaderClassName} style={{ textAlign: "center" }}>
            <b>{`No arbitrage the sampler would record for: ${props.ticker}`}</b>
          </div>
          <div className={styles.cardBodyClassName} style={{ color: textColor, textAlign: "center", fontSize: "0.9rem" }}>
            {`${Object.keys(arbitrages).length} spread(s) are hidden because the sampler would not record them (stale quote, quotes not simultaneous, or below its spread floor).`}
            <br/>
            <span style={{ opacity: 0.65 }}>Clear "Hide unrecorded by sampler" to see them and why.</span>
          </div>
        </div>
      )
    } else arbitrageComponents.push(
      <Arbitrage
        key="Best Arbitrage"
        darkMode = { darkMode }
        header= { arbitrages.arbitrage_not_available ? arbitrages.arbitrage_not_available.message : "Best Arbitrage" }
        arbitrage= { arbitrages[visibleKeys[0] ?? Object.keys(arbitrages)[0]] }
        tableStyle= { tableStyleForBestArbitrage }
      />
    )
    marketPairs.forEach((marketPair) => {
      if(
          (!marketsFilter || (marketsFilter.includes(arbitrages[marketPair].transactions[0].market) && 
          marketsFilter.includes(arbitrages[marketPair].transactions[1].market))) &&
          (!marketFilter || marketPair.toUpperCase().includes(marketFilter.toUpperCase())) 
          && (!minProfitFilter || arbitrages[marketPair].profitPercentage>=minProfitFilter)
          && !isHidden(marketPair)
        )
        arbitrageComponents.push(
          <Arbitrage
            key={marketPair}
            darkMode = {darkMode}
            header={marketPair} 
            arbitrage={ arbitrages[marketPair] }
            tableStyle={tableStyleArbitrage}
          />
        )
    })
    return arbitrageComponents
}

export default MarketsArbitrage