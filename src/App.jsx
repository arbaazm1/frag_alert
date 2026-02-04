import { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard';
import AddFragrance from './components/AddFragrance';
import FragranceDetail from './components/FragranceDetail';
import ScrapeProgress from './components/ScrapeProgress';
import './index.css';

const API_BASE = 'http://localhost:3001/api';

function App() {
  const [fragrances, setFragrances] = useState([]);
  const [tags, setTags] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]);
  const [selectedFragrance, setSelectedFragrance] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [scrapeState, setScrapeState] = useState({
    isActive: false,
    phase: '',
    progress: 0
  });
  const [lastScrape, setLastScrape] = useState(null);

  // Fetch data on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [fragRes, tagRes, statusRes] = await Promise.all([
        fetch(`${API_BASE}/fragrances`),
        fetch(`${API_BASE}/tags`),
        fetch(`${API_BASE}/scrape/status`),
      ]);

      if (fragRes.ok) setFragrances(await fragRes.json());
      if (tagRes.ok) setTags(await tagRes.json());
      if (statusRes.ok) setLastScrape(await statusRes.json());
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleScrape = async () => {
    setScrapeState({ isActive: true, phase: 'Connecting to Reddit...', progress: 10 });

    try {
      // Simulate progress phases since we can't get real-time updates from the server
      const progressPhases = [
        { phase: 'Fetching posts from r/fragranceswap...', progress: 20, delay: 500 },
        { phase: 'Processing [WTS] listings...', progress: 40, delay: 1500 },
        { phase: 'Parsing prices and volumes...', progress: 60, delay: 2000 },
        { phase: 'Matching fragrances...', progress: 75, delay: 1500 },
        { phase: 'Updating database...', progress: 85, delay: 1000 },
      ];

      // Start the actual request
      const scrapePromise = fetch(`${API_BASE}/scrape`, { method: 'POST' });

      // Animate through phases
      for (const { phase, progress, delay } of progressPhases) {
        setScrapeState({ isActive: true, phase, progress });
        await new Promise(resolve => setTimeout(resolve, delay));
      }

      const res = await scrapePromise;

      if (res.ok) {
        const result = await res.json();
        setScrapeState({
          isActive: true,
          phase: `Complete! Found ${result.pricesExtracted || 0} prices from ${result.postsProcessed || 0} posts`,
          progress: 100
        });
        setLastScrape(result);

        // Wait a moment to show completion, then reload
        await new Promise(resolve => setTimeout(resolve, 1500));
        await loadData();
      } else {
        throw new Error('Scrape request failed');
      }
    } catch (error) {
      console.error('Scrape failed:', error);
      setScrapeState({ isActive: true, phase: 'Error: ' + error.message, progress: 0 });
      await new Promise(resolve => setTimeout(resolve, 2000));
    } finally {
      setScrapeState({ isActive: false, phase: '', progress: 0 });
    }
  };

  const handleAddFragrance = async (data) => {
    try {
      const res = await fetch(`${API_BASE}/fragrances`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        await loadData();
        setShowAddModal(false);
      }
    } catch (error) {
      console.error('Failed to add fragrance:', error);
    }
  };

  const handleDeleteFragrance = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/fragrances/${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        await loadData();
        setSelectedFragrance(null);
      }
    } catch (error) {
      console.error('Failed to delete fragrance:', error);
    }
  };

  const handleAddTag = async (name, color) => {
    try {
      const res = await fetch(`${API_BASE}/tags`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color }),
      });

      if (res.ok) {
        const newTag = await res.json();
        setTags([...tags, newTag]);
        return newTag;
      }
    } catch (error) {
      console.error('Failed to add tag:', error);
    }
    return null;
  };

  const toggleTag = (tagId) => {
    setSelectedTags(prev =>
      prev.includes(tagId)
        ? prev.filter(id => id !== tagId)
        : [...prev, tagId]
    );
  };

  // Filter fragrances by selected tags
  const filteredFragrances = selectedTags.length === 0
    ? fragrances
    : fragrances.filter(f =>
      f.tags?.some(tag => selectedTags.includes(tag.id))
    );

  return (
    <div className="app">
      <header className="header">
        <h1>🧴 FragranceSwap Tracker</h1>
        <div className="header-actions">
          <button
            className="btn btn-secondary"
            onClick={handleScrape}
            disabled={scrapeState.isActive}
          >
            {scrapeState.isActive ? (
              <>
                <span className="spinner"></span>
                Scraping...
              </>
            ) : (
              '🔄 Scrape Reddit'
            )}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => setShowAddModal(true)}
          >
            + Add Fragrance
          </button>
        </div>
      </header>

      {lastScrape && lastScrape.completed_at && (
        <div className="status-bar">
          <span className="status-dot"></span>
          <span>
            Last scrape: {new Date(lastScrape.completed_at).toLocaleString()}
            {' • '}
            {lastScrape.posts_processed} posts processed
            {' • '}
            {lastScrape.prices_extracted} prices found
          </span>
        </div>
      )}

      <Dashboard
        fragrances={filteredFragrances}
        tags={tags}
        selectedTags={selectedTags}
        onToggleTag={toggleTag}
        onSelectFragrance={setSelectedFragrance}
        isLoading={isLoading}
        onAddClick={() => setShowAddModal(true)}
      />

      {selectedFragrance && (
        <FragranceDetail
          fragrance={selectedFragrance}
          onClose={() => setSelectedFragrance(null)}
          onDelete={handleDeleteFragrance}
        />
      )}

      {showAddModal && (
        <AddFragrance
          tags={tags}
          onSubmit={handleAddFragrance}
          onAddTag={handleAddTag}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {scrapeState.isActive && (
        <ScrapeProgress
          phase={scrapeState.phase}
          progress={scrapeState.progress}
        />
      )}
    </div>
  );
}

export default App;
