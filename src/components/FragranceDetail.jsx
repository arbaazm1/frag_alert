import { useState, useEffect, useCallback } from 'react';

const API_BASE = 'http://localhost:3001/api';

function FragranceDetail({ fragrance, onClose, onDelete }) {
    const [prices, setPrices] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    const loadPrices = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch(`${API_BASE}/fragrances/${fragrance.id}/prices?limit=10`);
            if (res.ok) {
                setPrices(await res.json());
            }
        } catch (error) {
            console.error('Failed to load prices:', error);
        } finally {
            setIsLoading(false);
        }
    }, [fragrance.id]);

    useEffect(() => {
        loadPrices();
    }, [loadPrices]);

    const handleDelete = () => {
        if (confirm(`Delete "${fragrance.name}"? This cannot be undone.`)) {
            onDelete(fragrance.id);
        }
    };

    const formatDate = (timestamp) => {
        return new Date(timestamp * 1000).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>{fragrance.name}</h2>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>

                <div className="modal-body">
                    {fragrance.tags && fragrance.tags.length > 0 && (
                        <div className="fragrance-card-tags" style={{ marginBottom: '20px' }}>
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

                    <h4 style={{ marginBottom: '12px', color: 'var(--text-secondary)' }}>
                        Recent Prices (up to 10)
                    </h4>

                    {isLoading ? (
                        <div style={{ textAlign: 'center', padding: '40px' }}>
                            <div className="spinner"></div>
                        </div>
                    ) : prices.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                            <p>No prices found yet.</p>
                            <p style={{ marginTop: '8px', fontSize: '13px' }}>
                                Try running a scrape to find listings.
                            </p>
                        </div>
                    ) : (
                        <div className="price-list">
                            {prices.map((price, idx) => (
                                <div key={idx} className="price-item">
                                    <div className="price-item-info">
                                        <div className="price-item-amount">
                                            ${price.price_per_ml.toFixed(2)}/mL
                                        </div>
                                        <div className="price-item-details">
                                            {price.volume_ml}mL for ${price.price_usd.toFixed(2)}
                                            {price.shipping_usd > 0 && ` + $${price.shipping_usd.toFixed(2)} shipping`}
                                        </div>
                                        <div className="price-item-details">
                                            Posted by u/{price.author} • {formatDate(price.created_at || Date.now() / 1000)}
                                        </div>
                                    </div>
                                    <a
                                        href={price.permalink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="price-item-link"
                                    >
                                        View Post →
                                    </a>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="modal-footer">
                    <button className="btn btn-danger" onClick={handleDelete}>
                        Delete Fragrance
                    </button>
                    <button className="btn btn-secondary" onClick={onClose}>
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}

export default FragranceDetail;
