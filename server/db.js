import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const db = new Database(join(__dirname, '..', 'database.sqlite'));

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Create tables
db.exec(`
  -- User's tracked fragrances
  CREATE TABLE IF NOT EXISTS fragrances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    aliases TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- User-defined tags
  CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    color TEXT DEFAULT '#6366f1'
  );

  -- Many-to-many: fragrances <-> tags
  CREATE TABLE IF NOT EXISTS fragrance_tags (
    fragrance_id INTEGER NOT NULL,
    tag_id INTEGER NOT NULL,
    PRIMARY KEY (fragrance_id, tag_id),
    FOREIGN KEY (fragrance_id) REFERENCES fragrances(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
  );

  -- Scraped Reddit posts
  CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    permalink TEXT NOT NULL,
    author TEXT,
    created_at INTEGER NOT NULL,
    last_scraped_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Extracted prices linked to fragrances and posts
  CREATE TABLE IF NOT EXISTS prices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fragrance_id INTEGER NOT NULL,
    post_id TEXT NOT NULL,
    volume_ml REAL NOT NULL,
    price_usd REAL NOT NULL,
    shipping_usd REAL DEFAULT 0,
    price_per_ml REAL NOT NULL,
    is_sold INTEGER DEFAULT 0,
    extracted_text TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fragrance_id) REFERENCES fragrances(id) ON DELETE CASCADE,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
  );

  -- Match mappings for fuzzy matching override
  CREATE TABLE IF NOT EXISTS match_mappings (
    reddit_name TEXT PRIMARY KEY,
    fragrance_id INTEGER NOT NULL,
    confidence REAL DEFAULT 0,
    is_manual INTEGER DEFAULT 0,
    FOREIGN KEY (fragrance_id) REFERENCES fragrances(id) ON DELETE CASCADE
  );

  -- Scrape log
  CREATE TABLE IF NOT EXISTS scrape_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME,
    posts_processed INTEGER DEFAULT 0,
    prices_extracted INTEGER DEFAULT 0,
    prices_removed INTEGER DEFAULT 0,
    error TEXT
  );

  -- Create indexes for performance
  CREATE INDEX IF NOT EXISTS idx_prices_fragrance ON prices(fragrance_id);
  CREATE INDEX IF NOT EXISTS idx_prices_post ON prices(post_id);
  CREATE INDEX IF NOT EXISTS idx_prices_per_ml ON prices(price_per_ml);
`);

// Database helper functions
export const getDb = () => db;

// Fragrance operations
export const getAllFragrances = () => {
  return db.prepare(`
    SELECT f.*, 
           GROUP_CONCAT(t.name) as tag_names,
           GROUP_CONCAT(t.id) as tag_ids,
           GROUP_CONCAT(t.color) as tag_colors
    FROM fragrances f
    LEFT JOIN fragrance_tags ft ON f.id = ft.fragrance_id
    LEFT JOIN tags t ON ft.tag_id = t.id
    GROUP BY f.id
    ORDER BY f.name
  `).all();
};

export const getFragranceById = (id) => {
  return db.prepare('SELECT * FROM fragrances WHERE id = ?').get(id);
};

export const createFragrance = (name, aliases = [], tagIds = []) => {
  const stmt = db.prepare('INSERT INTO fragrances (name, aliases) VALUES (?, ?)');
  const result = stmt.run(name, JSON.stringify(aliases));
  const fragranceId = result.lastInsertRowid;
  
  if (tagIds.length > 0) {
    const tagStmt = db.prepare('INSERT INTO fragrance_tags (fragrance_id, tag_id) VALUES (?, ?)');
    for (const tagId of tagIds) {
      tagStmt.run(fragranceId, tagId);
    }
  }
  
  return fragranceId;
};

export const deleteFragrance = (id) => {
  return db.prepare('DELETE FROM fragrances WHERE id = ?').run(id);
};

// Tag operations
export const getAllTags = () => {
  return db.prepare('SELECT * FROM tags ORDER BY name').all();
};

export const createTag = (name, color = '#6366f1') => {
  const stmt = db.prepare('INSERT INTO tags (name, color) VALUES (?, ?)');
  return stmt.run(name, color).lastInsertRowid;
};

export const deleteTag = (id) => {
  return db.prepare('DELETE FROM tags WHERE id = ?').run(id);
};

// Post operations
export const getPostById = (id) => {
  return db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
};

export const upsertPost = (post) => {
  const stmt = db.prepare(`
    INSERT INTO posts (id, title, body, permalink, author, created_at, last_scraped_at)
    VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      body = excluded.body,
      last_scraped_at = CURRENT_TIMESTAMP
  `);
  return stmt.run(post.id, post.title, post.body, post.permalink, post.author, post.created_at);
};

// Price operations
export const getPricesForFragrance = (fragranceId, limit = 10) => {
  return db.prepare(`
    SELECT p.*, posts.title as post_title, posts.permalink, posts.author
    FROM prices p
    JOIN posts ON p.post_id = posts.id
    WHERE p.fragrance_id = ? AND p.is_sold = 0
    ORDER BY posts.created_at DESC
    LIMIT ?
  `).all(fragranceId, limit);
};

export const getLowestPriceForFragrance = (fragranceId) => {
  return db.prepare(`
    SELECT MIN(price_per_ml) as lowest_price_per_ml
    FROM prices
    WHERE fragrance_id = ? AND is_sold = 0
  `).get(fragranceId);
};

export const createPrice = (price) => {
  const stmt = db.prepare(`
    INSERT INTO prices (fragrance_id, post_id, volume_ml, price_usd, shipping_usd, price_per_ml, extracted_text)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  return stmt.run(
    price.fragrance_id,
    price.post_id,
    price.volume_ml,
    price.price_usd,
    price.shipping_usd,
    price.price_per_ml,
    price.extracted_text
  );
};

export const markPriceAsSold = (postId, fragranceId) => {
  return db.prepare('UPDATE prices SET is_sold = 1 WHERE post_id = ? AND fragrance_id = ?')
    .run(postId, fragranceId);
};

export const removePricesForPost = (postId) => {
  return db.prepare('DELETE FROM prices WHERE post_id = ?').run(postId);
};

// Match mapping operations
export const getMatchMapping = (redditName) => {
  return db.prepare('SELECT * FROM match_mappings WHERE reddit_name = ?').get(redditName);
};

export const createMatchMapping = (redditName, fragranceId, confidence, isManual = false) => {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO match_mappings (reddit_name, fragrance_id, confidence, is_manual)
    VALUES (?, ?, ?, ?)
  `);
  return stmt.run(redditName, fragranceId, confidence, isManual ? 1 : 0);
};

// Scrape log operations
export const createScrapeLog = () => {
  return db.prepare('INSERT INTO scrape_logs DEFAULT VALUES').run().lastInsertRowid;
};

export const updateScrapeLog = (id, data) => {
  const stmt = db.prepare(`
    UPDATE scrape_logs 
    SET completed_at = CURRENT_TIMESTAMP,
        posts_processed = ?,
        prices_extracted = ?,
        prices_removed = ?,
        error = ?
    WHERE id = ?
  `);
  return stmt.run(data.posts_processed, data.prices_extracted, data.prices_removed, data.error, id);
};

export const getLastScrapeLog = () => {
  return db.prepare('SELECT * FROM scrape_logs ORDER BY id DESC LIMIT 1').get();
};

export default db;
