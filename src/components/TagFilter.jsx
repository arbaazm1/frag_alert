function TagFilter({ tags, selectedTags, onToggleTag }) {
    return (
        <div className="tag-filter-bar">
            <span
                className={`tag-chip ${selectedTags.length === 0 ? 'active' : ''}`}
                style={selectedTags.length === 0 ? { backgroundColor: '#6366f1' } : {}}
                onClick={() => selectedTags.forEach(id => onToggleTag(id))}
            >
                All
            </span>
            {tags.map(tag => (
                <span
                    key={tag.id}
                    className={`tag-chip ${selectedTags.includes(tag.id) ? 'active' : ''}`}
                    style={selectedTags.includes(tag.id) ? { backgroundColor: tag.color } : {}}
                    onClick={() => onToggleTag(tag.id)}
                >
                    <span
                        className="tag-dot"
                        style={{ backgroundColor: selectedTags.includes(tag.id) ? 'white' : tag.color }}
                    ></span>
                    {tag.name}
                </span>
            ))}
        </div>
    );
}

export default TagFilter;
