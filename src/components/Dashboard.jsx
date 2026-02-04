import FragranceCard from './FragranceCard';
import TagFilter from './TagFilter';

function Dashboard({
    fragrances,
    tags,
    selectedTags,
    onToggleTag,
    onSelectFragrance,
    isLoading,
    onAddClick
}) {
    if (isLoading) {
        return (
            <div className="empty-state">
                <div className="spinner"></div>
                <h3>Loading...</h3>
            </div>
        );
    }

    return (
        <div>
            {tags.length > 0 && (
                <TagFilter
                    tags={tags}
                    selectedTags={selectedTags}
                    onToggleTag={onToggleTag}
                />
            )}

            {fragrances.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">💐</div>
                    <h3>No fragrances yet</h3>
                    <p>Add your first fragrance to start tracking prices on r/fragranceswap</p>
                    <button className="btn btn-primary" onClick={onAddClick}>
                        + Add Fragrance
                    </button>
                </div>
            ) : (
                <div className="fragrance-grid">
                    {fragrances.map(fragrance => (
                        <FragranceCard
                            key={fragrance.id}
                            fragrance={fragrance}
                            onClick={() => onSelectFragrance(fragrance)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default Dashboard;
