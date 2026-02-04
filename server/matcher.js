import Fuse from 'fuse.js';
import { getAllFragrances, getMatchMapping, createMatchMapping, getFragranceById } from './db.js';

// Common abbreviations mapping
const ABBREVIATIONS = {
    'bdc': 'bleu de chanel',
    'pdm': 'parfums de marly',
    'mfk': 'maison francis kurkdjian',
    'br540': 'baccarat rouge 540',
    'lv': 'louis vuitton',
    'tf': 'tom ford',
    'ysl': 'yves saint laurent',
    'jpg': 'jean paul gaultier',
    'edp': 'eau de parfum',
    'edt': 'eau de toilette',
    'parfum': '',
    'cologne': '',
};

// Normalize fragrance name for matching
function normalizeName(name) {
    let normalized = name.toLowerCase().trim();

    // Expand known abbreviations
    for (const [abbrev, full] of Object.entries(ABBREVIATIONS)) {
        const regex = new RegExp(`\\b${abbrev}\\b`, 'gi');
        normalized = normalized.replace(regex, full);
    }

    // Remove common suffixes and noise
    normalized = normalized
        .replace(/\s*(edp|edt|parfum|cologne|extrait)\s*/gi, ' ')
        .replace(/\s+/g, ' ')
        .replace(/[^\w\s]/g, '')
        .trim();

    return normalized;
}

// Create Fuse.js instance for fuzzy matching
function createMatcher(fragrances) {
    const options = {
        keys: ['name', 'normalizedName', 'aliases'],
        threshold: 0.4,
        includeScore: true,
        ignoreLocation: true,
        minMatchCharLength: 3,
    };

    const searchList = fragrances.map(f => ({
        ...f,
        normalizedName: normalizeName(f.name),
        aliases: JSON.parse(f.aliases || '[]').map(a => normalizeName(a)),
    }));

    return new Fuse(searchList, options);
}

// Find the best match for a Reddit fragrance name
export function findMatch(redditName, fragrances = null) {
    // First check for existing manual or cached mapping
    const existingMapping = getMatchMapping(redditName);
    if (existingMapping && existingMapping.is_manual) {
        const fragrance = getFragranceById(existingMapping.fragrance_id);
        if (fragrance) {
            return {
                fragrance,
                confidence: existingMapping.confidence,
                isManual: true,
            };
        }
    }

    // Get all fragrances if not provided
    if (!fragrances) {
        fragrances = getAllFragrances();
    }

    if (fragrances.length === 0) {
        return null;
    }

    const matcher = createMatcher(fragrances);
    const normalizedRedditName = normalizeName(redditName);

    // Try exact match first
    for (const fragrance of fragrances) {
        const normalizedFragName = normalizeName(fragrance.name);
        if (normalizedFragName === normalizedRedditName) {
            const confidence = 1.0;
            createMatchMapping(redditName, fragrance.id, confidence, false);
            return { fragrance, confidence, isManual: false };
        }
    }

    // Fuzzy match
    const results = matcher.search(normalizedRedditName);

    if (results.length > 0 && results[0].score <= 0.4) {
        const bestMatch = results[0];
        const confidence = 1 - bestMatch.score;
        const fragrance = bestMatch.item;

        createMatchMapping(redditName, fragrance.id, confidence, false);
        return { fragrance, confidence, isManual: false };
    }

    return null;
}

// Batch match multiple Reddit names
export function batchMatch(redditNames) {
    const fragrances = getAllFragrances();
    const results = {};

    for (const name of redditNames) {
        results[name] = findMatch(name, fragrances);
    }

    return results;
}

// Get all unmatched Reddit names
export function getUnmatchedNames(redditNames) {
    const fragrances = getAllFragrances();
    const unmatched = [];

    for (const name of redditNames) {
        const match = findMatch(name, fragrances);
        if (!match) {
            unmatched.push(name);
        }
    }

    return unmatched;
}

export { normalizeName };
