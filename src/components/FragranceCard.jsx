function FragranceCard({ fragrance, onClick }) {
    const hasPrice = fragrance.lowest_price_per_ml !== null;

    return (
        <div className="fragrance-card" onClick={onClick}>
            <div className="fragrance-card-header">
                <h3>{fragrance.name}</h3>
                <div className={`fragrance-card-price ${!hasPrice ? 'no-data' : ''}`}>
                    {hasPrice ? (
                        <>
                            <span className="price">${fragrance.lowest_price_per_ml.toFixed(2)}</span>
                            <span className="unit">/mL</span>
                        </>
                    ) : (
                        <span className="price">No data yet</span>
                    )}
                </div>
            </div>

            {fragrance.tags && fragrance.tags.length > 0 && (
                <div className="fragrance-card-tags">
                    {fragrance.tags.map(tag => (
                        <span
                            key={tag.id}
                            className="tag-chip"
                            style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
                        >
                            <span className="tag-dot" style={{ backgroundColor: tag.color }}></span>
                            {tag.name}
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}

export default FragranceCard;
