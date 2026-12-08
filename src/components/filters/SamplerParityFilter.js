const SamplerParityFilter = (props) => {
    const darkMode = props.darkMode;
    const hideUnrecorded = props.hideUnrecorded;
    const hideUnrecordedSetFunction = props.hideUnrecordedSetFunction;
    const unrecordedCount = props.unrecordedCount;

    const className = darkMode ? "input-group-text text-white bg-dark" : "input-group-text";

    return (
        <div className="input-group-prepend">
            <label
                className={className}
                htmlFor="sampler-parity"
                style={{ cursor: "pointer", marginBottom: 0 }}
                title="Hide spreads the sampler would not record (stale quote, quotes not simultaneous, or below its spread floor)"
            >
                <input
                    type="checkbox"
                    id="sampler-parity"
                    style={{ marginRight: "8px" }}
                    checked={hideUnrecorded}
                    onChange={evt => hideUnrecordedSetFunction(evt.target.checked)}
                />
                Hide unrecorded by sampler ({unrecordedCount})
            </label>
        </div>
    );
};

export default SamplerParityFilter;
