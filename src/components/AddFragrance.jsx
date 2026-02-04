import { useState, useEffect, useRef } from 'react';
import { searchFragrances, FRAGRANCE_DATABASE } from '../fragranceDatabase';

const TAG_COLORS = [
    '#6366f1', // Indigo
    '#8b5cf6', // Purple
    '#ec4899', // Pink
    '#ef4444', // Red
    '#f59e0b', // Amber
    '#22c55e', // Green
    '#06b6d4', // Cyan
    '#3b82f6', // Blue
];

function AddFragrance({ tags, onSubmit, onAddTag, onClose }) {
    const [name, setName] = useState('');
    const [aliases, setAliases] = useState('');
    const [selectedTags, setSelectedTags] = useState([]);
    const [newTagName, setNewTagName] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [suggestions, setSuggestions] = useState([]);
    const inputRef = useRef(null);
    const dropdownRef = useRef(null);

    // Update suggestions as user types
    useEffect(() => {
        if (name.length >= 2) {
            const results = searchFragrances(name);
            setSuggestions(results);
            setShowSuggestions(results.length > 0);
        } else {
            setSuggestions([]);
            setShowSuggestions(false);
        }
    }, [name]);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target) &&
                inputRef.current && !inputRef.current.contains(e.target)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!name.trim()) return;

        setIsSubmitting(true);
        try {
            await onSubmit({
                name: name.trim(),
                aliases: aliases.split(',').map(a => a.trim()).filter(a => a),
                tagIds: selectedTags,
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSelectSuggestion = (fragrance) => {
        setName(fragrance.name);
        setAliases(fragrance.aliases.join(', '));
        setShowSuggestions(false);
    };

    const handleAddTag = async () => {
        if (!newTagName.trim()) return;

        const color = TAG_COLORS[tags.length % TAG_COLORS.length];
        const newTag = await onAddTag(newTagName.trim(), color);

        if (newTag) {
            setSelectedTags([...selectedTags, newTag.id]);
            setNewTagName('');
        }
    };

    const toggleTag = (tagId) => {
        setSelectedTags(prev =>
            prev.includes(tagId)
                ? prev.filter(id => id !== tagId)
                : [...prev, tagId]
        );
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>Add Fragrance</h2>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="modal-body">
                        <div className="form-group">
                            <label>Fragrance Name *</label>
                            <div className="autocomplete-container">
                                <input
                                    ref={inputRef}
                                    type="text"
                                    className="form-input"
                                    placeholder="Start typing to search or enter custom name..."
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                    onFocus={() => name.length >= 2 && suggestions.length > 0 && setShowSuggestions(true)}
                                    autoFocus
                                />
                                {showSuggestions && (
                                    <div className="autocomplete-dropdown" ref={dropdownRef}>
                                        <div className="autocomplete-hint">
                                            💡 Select from {FRAGRANCE_DATABASE.length}+ popular fragrances
                                        </div>
                                        {suggestions.map((frag, idx) => (
                                            <div
                                                key={idx}
                                                className="autocomplete-item"
                                                onClick={() => handleSelectSuggestion(frag)}
                                            >
                                                <span className="autocomplete-item-name">{frag.name}</span>
                                                <span className="autocomplete-item-brand">{frag.brand}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Aliases (comma-separated)</label>
                            <input
                                type="text"
                                className="form-input"
                                placeholder="e.g., BDC EDP, Bleu de Chanel Eau de Parfum"
                                value={aliases}
                                onChange={e => setAliases(e.target.value)}
                            />
                            <small style={{ color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                                Alternative names that might appear on Reddit (auto-filled for known fragrances)
                            </small>
                        </div>

                        <div className="form-group">
                            <label>Tags</label>
                            <div className="tag-selector">
                                {tags.map(tag => (
                                    <span
                                        key={tag.id}
                                        className={`tag-chip ${selectedTags.includes(tag.id) ? 'selected' : ''}`}
                                        style={selectedTags.includes(tag.id) ? { backgroundColor: tag.color, color: 'white' } : {}}
                                        onClick={() => toggleTag(tag.id)}
                                    >
                                        <span
                                            className="tag-dot"
                                            style={{ backgroundColor: selectedTags.includes(tag.id) ? 'white' : tag.color }}
                                        ></span>
                                        {tag.name}
                                    </span>
                                ))}

                                {tags.length === 0 && (
                                    <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                                        No tags yet. Create one below!
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Create New Tag</label>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g., Wishlist, Niche, Designer"
                                    value={newTagName}
                                    onChange={e => setNewTagName(e.target.value)}
                                    onKeyPress={e => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                                />
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={handleAddTag}
                                    disabled={!newTagName.trim()}
                                >
                                    Add
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button type="button" className="btn btn-ghost" onClick={onClose}>
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={!name.trim() || isSubmitting}
                        >
                            {isSubmitting ? 'Adding...' : 'Add Fragrance'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default AddFragrance;
