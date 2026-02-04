import express from 'express';
import {
    getAllFragrances,
    getFragranceById,
    createFragrance,
    deleteFragrance,
    getAllTags,
    createTag,
    deleteTag,
    getPricesForFragrance,
    getLowestPriceForFragrance,
    getLastScrapeLog,
} from './db.js';
import { scrape } from './scraper.js';

const router = express.Router();

// Get all fragrances with their lowest prices
router.get('/fragrances', (req, res) => {
    try {
        const fragrances = getAllFragrances();

        // Enrich with lowest price info
        const enriched = fragrances.map(f => {
            const priceInfo = getLowestPriceForFragrance(f.id);
            return {
                ...f,
                tags: f.tag_names ? f.tag_names.split(',').map((name, i) => ({
                    id: parseInt(f.tag_ids.split(',')[i]),
                    name,
                    color: f.tag_colors.split(',')[i],
                })) : [],
                lowest_price_per_ml: priceInfo?.lowest_price_per_ml || null,
            };
        });

        res.json(enriched);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get single fragrance
router.get('/fragrances/:id', (req, res) => {
    try {
        const fragrance = getFragranceById(parseInt(req.params.id));
        if (!fragrance) {
            return res.status(404).json({ error: 'Fragrance not found' });
        }
        res.json(fragrance);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get prices for a fragrance
router.get('/fragrances/:id/prices', (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;
        const prices = getPricesForFragrance(parseInt(req.params.id), limit);
        res.json(prices);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create fragrance
router.post('/fragrances', (req, res) => {
    try {
        const { name, aliases = [], tagIds = [] } = req.body;

        if (!name || name.trim().length === 0) {
            return res.status(400).json({ error: 'Name is required' });
        }

        const id = createFragrance(name.trim(), aliases, tagIds);
        res.status(201).json({ id, name: name.trim() });
    } catch (error) {
        if (error.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Fragrance already exists' });
        }
        res.status(500).json({ error: error.message });
    }
});

// Delete fragrance
router.delete('/fragrances/:id', (req, res) => {
    try {
        const result = deleteFragrance(parseInt(req.params.id));
        if (result.changes === 0) {
            return res.status(404).json({ error: 'Fragrance not found' });
        }
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all tags
router.get('/tags', (req, res) => {
    try {
        const tags = getAllTags();
        res.json(tags);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create tag
router.post('/tags', (req, res) => {
    try {
        const { name, color = '#6366f1' } = req.body;

        if (!name || name.trim().length === 0) {
            return res.status(400).json({ error: 'Name is required' });
        }

        const id = createTag(name.trim(), color);
        res.status(201).json({ id, name: name.trim(), color });
    } catch (error) {
        if (error.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Tag already exists' });
        }
        res.status(500).json({ error: error.message });
    }
});

// Delete tag
router.delete('/tags/:id', (req, res) => {
    try {
        const result = deleteTag(parseInt(req.params.id));
        if (result.changes === 0) {
            return res.status(404).json({ error: 'Tag not found' });
        }
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Trigger manual scrape
router.post('/scrape', async (req, res) => {
    try {
        const result = await scrape();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get scrape status
router.get('/scrape/status', (req, res) => {
    try {
        const lastLog = getLastScrapeLog();
        res.json(lastLog || { message: 'No scrapes yet' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
