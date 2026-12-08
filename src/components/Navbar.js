import { NavLink } from "react-router-dom";

const Navbar = (props)=> {
    const darkMode = props.darkMode;
    const brandFunction = props.brandFunction;
    const brandPath = props.brandPath;
    const arbitragePath = props.arbitragePath;
    const overviewPath = props.overviewPath;
    const opportunitiesPath = props.opportunitiesPath;
    const marketsPath = props.marketsPath;
    const darkModeButton = props.darkModeButton;

    return(
        <nav className={"navbar navbar-expand-md " + (darkMode ? "bg-dark navbar-dark" : "navbar-light")}
            style={{ backgroundColor: !darkMode ? "#E9ECEF" : null, padding:".5rem 1rem"}}>
            
            <button className="navbar-toggler" type="button" data-toggle="collapse" data-target="#navbarSupportedContent"              aria-controls="navbarSupportedContent" aria-expanded="false" aria-label="Toggle navigation">
                <span className="navbar-toggler-icon"></span>
            </button>
            <NavLink className="navbar-brand" to={brandPath} onClick={ brandFunction } 
                style={{fontSize:"15px", textAlign:"center", padding:"0px", margin: "auto"}}>
                <b><i>Real-Time<br/>Arbitrage Monitor</i></b>
            </NavLink>
            <p style={{color:"red", fontSize:"10px", margin: "auto 20px auto 20px"}}><i>NO FEES<br/>INCLUDED</i></p>
            
            <div className="collapse navbar-collapse" id="navbarSupportedContent" style={{marginLeft:"25px"}}>
                <ul className="navbar-nav mr-auto">
                    <li className="nav-item dropdown">
                        <a className="nav-link dropdown-toggle" href="/#" id="navbardrop" data-toggle="dropdown">
                            Monitor
                        </a>
                        <div className="dropdown-menu">
                            <NavLink className="dropdown-item" to={arbitragePath} >
                                All Arbitrage
                            </NavLink>
                            <NavLink className="dropdown-item" to={overviewPath} >
                                Market overview
                            </NavLink>
                        </div>
                    </li>
                    <li className="nav-item">
                        <NavLink className="nav-link" to={opportunitiesPath} >
                            Opportunities
                        </NavLink>
                    </li>
                    <li className="nav-item">
                        <NavLink className="nav-link" to={marketsPath} >Markets</NavLink>
                    </li>
                </ul>
            </div>
            
            <ul className="navbar-nav mr-auto">
                <darkModeButton.component darkMode = {darkModeButton.darkMode}
                darkModeSetFunction = {darkModeButton.darkModeSetFunction}/>
            </ul>
            
        </nav>    
    )
}

export default Navbar
