import axios from "axios";
import { getRestApiEndpoint } from '../params';

const baseURL = getRestApiEndpoint();

const candidatesPath = "coin-arbitrage/crypto/arbitrage-candidates"
const routeStatsPath = "coin-arbitrage/crypto/arbitrage-stats/route"

const getCandidates = async ({ windowHours, minPct, groupBy, limit, ticker } = {}) => {
    return axios.get(baseURL.concat(candidatesPath), {
        params: {
            window: windowHours,
            minPct,
            groupBy,
            limit,
            ...(ticker && { ticker }),
        }
    }).then(response => {
        if (!response.data || !Array.isArray(response.data.candidates))
            throw new TypeError('Invalid arbitrage candidates response');
        console.log("CandidateService.getCandidates:", response.data)
        return response;
    }).catch(e => {
        console.log("Axios Error in CandidateService.getCandidates:", e);
        throw e;
    });
}

const getRouteStats = async ({ ticker, buyMarket, sellMarket, windowHours }) => {
    return axios.get(baseURL.concat(routeStatsPath), {
        params: {
            ticker,
            buyMarket,
            sellMarket,
            window: windowHours,
        }
    }).then(response => {
        if (!response.data || !Array.isArray(response.data.buckets))
            throw new TypeError('Invalid route stats response');
        console.log("CandidateService.getRouteStats:", response.data)
        return response;
    }).catch(e => {
        console.log("Axios Error in CandidateService.getRouteStats:", e);
        throw e;
    });
}

export { getCandidates, getRouteStats }
