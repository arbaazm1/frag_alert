function ScrapeProgress({ phase, progress }) {
    return (
        <div className="scrape-progress-overlay">
            <div className="scrape-progress-modal">
                <div className="scrape-progress-icon">
                    <div className="scrape-radar">
                        <div className="radar-ring ring-1"></div>
                        <div className="radar-ring ring-2"></div>
                        <div className="radar-ring ring-3"></div>
                        <div className="radar-dot"></div>
                    </div>
                </div>

                <h3>Scraping Reddit</h3>
                <p className="scrape-phase">{phase}</p>

                <div className="progress-bar-container">
                    <div
                        className="progress-bar-fill"
                        style={{ width: `${progress}%` }}
                    ></div>
                </div>

                <span className="progress-percent">{progress}%</span>
            </div>
        </div>
    );
}

export default ScrapeProgress;
