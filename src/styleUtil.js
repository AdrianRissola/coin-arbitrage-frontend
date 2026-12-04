const marketPricesCardClassName = "card text-#{color} bg-#{mode} mb-3"
const marketPricesCardBaseStyle = {borderRadius: "20px", lineHeight:"2", overflowX: "auto"}
const marketPricesCardBodyClassName = "card-body"

export const marketPricesCardStyle = (isDarkMode) => { 
    const mode = isDarkMode ? "dark" : "light"
    const color = isDarkMode ? "white" : "dark"
    return {
        cardClassName : marketPricesCardClassName.replace("#{mode}", mode).replace("#{color}", color),
        cardStyle : marketPricesCardBaseStyle,
        cardBodyClassName : marketPricesCardBodyClassName,
    }
}

const marketStatusCardBaseStyle = {width: "500px", borderRadius: "20px"}

export const marketStatusCardStyle = (isDarkMode) => { 
    const mode = isDarkMode ? "dark" : "light"
    const color = isDarkMode ? "white" : "dark"
    return {
        cardClassName : marketPricesCardClassName.replace("#{mode}", mode).replace("#{color}", color),
        cardStyle : marketStatusCardBaseStyle,
        cardBodyClassName : marketPricesCardBodyClassName,
    }
}



const arbitrageCardClassName = "card text-#{color} bg-#{mode} mb-3";
const arbitrageCardBaseStyle = (borderRadius) => {
    return {
        width: "350px", marginRight:"1rem", padding: "0rem",
        borderRadius: borderRadius ? borderRadius : "20px",
        maxHeight:"350px", lineHeight:"2"
    }
}
const arbitrageCardHeaderClassName = "card-header"
const arbitrageCardBodyClassName = "card-body"

export const arbitrageCardStyle = (borderRadius, isDarkMode) => { 
    const mode = isDarkMode ? "dark" : "light"
    const color = isDarkMode ? "white" : "dark"
    return {
        cardClassName : arbitrageCardClassName.replace("#{mode}", mode).replace("#{color}", color),
        cardStyle : arbitrageCardBaseStyle(borderRadius),
        cardHeaderClassName : arbitrageCardHeaderClassName,
        cardBodyClassName : arbitrageCardBodyClassName,
        cardBodyStyle: {padding: "0rem", color: !isDarkMode ? "dark" : null},
    }
}