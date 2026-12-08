const SamplerParityFilter = (props) => {
    const darkMode = props.darkMode;
    const hideUnrecorded = props.hideUnrecorded;
    const hideUnrecordedSetFunction = props.hideUnrecordedSetFunction;
    const unrecordedCount = props.unrecordedCount;

    return (
        <div className="form-check" style={{ alignSelf: "center", whiteSpace: "nowrap", color: darkMode ? "white" : "black" }}>
            <input
                type="checkbox"
                className="form-check-input"
                id="sampler-parity"
                checked={hideUnrecorded}
                onChange={evt => hideUnrecordedSetFunction(evt.target.checked)}
            />
            <label className="form-check-label" htmlFor="sampler-parity" title="Hide spreads the sampler would not record (stale quote, quotes not simultaneous, or below its spread floor)">
                Hide unrecorded by sampler ({unrecordedCount})
            </label>
        </div>
    );
};

export default SamplerParityFilter;
