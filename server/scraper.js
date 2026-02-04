import {
    upsertPost,
    createPrice,
    removePricesForPost,
    createScrapeLog,
    updateScrapeLog,
    getAllFragrances,
} from './db.js';
import { findMatch } from './matcher.js';

const REDDIT_API = 'https://www.reddit.com/r/fragranceswap/new.json';
// Reddit requires a descriptive User-Agent that follows their guidelines
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 FragranceDashboard/1.0';

// Regex patterns
const PRICE_PATTERN = /\((\d+(?:\.\d+)?)\s*ml[^)]*\$(\d+(?:\.\d+)?)\)/gi;
const SHIPPING_FLAT_PATTERN = /\$(\d+(?:\.\d+)?)\s*(?:flat\s+)?shipping/i;
const SHIPPING_FREE_THRESHOLD_PATTERN = /free\s+shipping\s+(?:on\s+)?(?:orders?\s+)?(?:over|above)\s+\$(\d+(?:\.\d+)?)/i;
const SHIPPING_FREE_PATTERN = /free\s+shipping/i;
const SOLD_PATTERNS = [
    /\bSOLD\b/i,
    /~~[^~]+~~/g, // Strikethrough
    /\bOUT\s+OF\s+STOCK\b/i,
    /\bSPF\b/i, // Sold Pending Funds
    /\[SOLD\]/i,
];

// Fragrance name patterns - tries to extract fragrance name before price
const FRAGRANCE_LINE_PATTERN = /^[*-]?\s*(?:\*+)?([A-Za-z][^()\n]+?)(?:\s*[-–—]\s*)?(?:\(|\$)/gm;

// Parse shipping info from post body
function parseShipping(text) {
    // Check for free shipping threshold first
    const thresholdMatch = text.match(SHIPPING_FREE_THRESHOLD_PATTERN);
    if (thresholdMatch) {
        return {
            type: 'conditional',
            flatRate: parseFloat(text.match(SHIPPING_FLAT_PATTERN)?.[1] || 5),
            freeThreshold: parseFloat(thresholdMatch[1]),
        };
    }

    // Check for free shipping
    if (SHIPPING_FREE_PATTERN.test(text)) {
        const flatMatch = text.match(SHIPPING_FLAT_PATTERN);
        if (flatMatch) {
            // Has both flat rate and free shipping mentioned - likely conditional
            return {
                type: 'conditional',
                flatRate: parseFloat(flatMatch[1]),
                freeThreshold: 0, // Free shipping available
            };
        }
        return { type: 'free', flatRate: 0, freeThreshold: 0 };
    }

    // Check for flat shipping
    const flatMatch = text.match(SHIPPING_FLAT_PATTERN);
    if (flatMatch) {
        return {
            type: 'flat',
            flatRate: parseFloat(flatMatch[1]),
            freeThreshold: Infinity,
        };
    }

    // Default to $5 flat (common on the sub)
    return { type: 'flat', flatRate: 5, freeThreshold: Infinity };
}

// Check if a line indicates item is sold
function isSold(text) {
    for (const pattern of SOLD_PATTERNS) {
        if (pattern.test(text)) {
            return true;
        }
    }
    return false;
}

// Parse prices from post body, extracting fragrance names and all available sizes/prices
function parsePricesFromPost(postBody, _postTitle) {
    const results = [];
    const shippingInfo = parseShipping(postBody);

    // Split into lines for processing
    const lines = postBody.split('\n');

    for (const line of lines) {
        // Skip empty lines
        if (!line.trim()) continue;

        // Check if this line contains prices
        const priceMatches = [...line.matchAll(PRICE_PATTERN)];
        if (priceMatches.length === 0) continue;

        // Check if sold
        const sold = isSold(line);

        // Extract fragrance name (everything before the first price)
        const firstPriceIndex = line.search(PRICE_PATTERN);
        if (firstPriceIndex === -1) continue;

        let fragranceName = line.substring(0, firstPriceIndex)
            .replace(/^[*\-\s]+/, '')
            .replace(/[-–—]\s*$/, '')
            .trim();

        // Skip if no fragrance name
        if (!fragranceName || fragranceName.length < 3) continue;

        // Extract all price options for this fragrance
        const priceOptions = priceMatches.map(match => ({
            volume_ml: parseFloat(match[1]),
            price_usd: parseFloat(match[2]),
        }));

        // Find the largest volume option for shipping calculation
        const largestOption = priceOptions.reduce((max, opt) =>
            opt.volume_ml > max.volume_ml ? opt : max
            , priceOptions[0]);

        // Calculate shipping for each option based on the largest quantity's eligibility
        let shippingPerItem = shippingInfo.flatRate;
        if (shippingInfo.type === 'free') {
            shippingPerItem = 0;
        } else if (shippingInfo.type === 'conditional') {
            // Apply free shipping if largest option qualifies
            if (largestOption.price_usd >= shippingInfo.freeThreshold) {
                shippingPerItem = 0;
            } else {
                shippingPerItem = shippingInfo.flatRate;
            }
        }

        // Calculate price per mL for each option
        for (const option of priceOptions) {
            const totalPrice = option.price_usd + shippingPerItem;
            const pricePerMl = totalPrice / option.volume_ml;

            results.push({
                fragrance_name: fragranceName,
                volume_ml: option.volume_ml,
                price_usd: option.price_usd,
                shipping_usd: shippingPerItem,
                price_per_ml: Math.round(pricePerMl * 100) / 100,
                is_sold: sold,
                extracted_text: line.substring(0, 200),
            });
        }
    }

    return results;
}

// Fetch posts from Reddit
async function fetchRedditPosts(limit = 100, after = null) {
    let url = `${REDDIT_API}?limit=${limit}`;
    if (after) {
        url += `&after=${after}`;
    }

    const response = await fetch(url, {
        headers: {
            'User-Agent': USER_AGENT,
            'Accept': 'application/json',
            'Accept-Language': 'en-US,en;q=0.9',
        },
    });

    if (!response.ok) {
        throw new Error(`Reddit API error: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
}

// Main scrape function
export async function scrape(maxPosts = 100) {
    const logId = createScrapeLog();
    let postsProcessed = 0;
    let pricesExtracted = 0;
    let pricesRemoved = 0;

    try {
        const fragrances = getAllFragrances();

        if (fragrances.length === 0) {
            updateScrapeLog(logId, {
                posts_processed: 0,
                prices_extracted: 0,
                prices_removed: 0,
                error: 'No fragrances to track',
            });
            return { success: true, message: 'No fragrances to track' };
        }

        // Fetch posts
        let after = null;
        let totalFetched = 0;

        while (totalFetched < maxPosts) {
            const data = await fetchRedditPosts(Math.min(25, maxPosts - totalFetched), after);
            const posts = data.children;

            if (posts.length === 0) break;

            for (const postData of posts) {
                const post = postData.data;

                // Only process [WTS] posts (Want To Sell)
                if (!post.title.includes('[WTS]')) continue;

                // Save/update the post
                upsertPost({
                    id: post.id,
                    title: post.title,
                    body: post.selftext,
                    permalink: `https://reddit.com${post.permalink}`,
                    author: post.author,
                    created_at: post.created_utc,
                });

                // Remove old prices for this post (we'll re-extract fresh ones)
                const removed = removePricesForPost(post.id);
                pricesRemoved += removed.changes;

                // Parse prices from post
                const extractedPrices = parsePricesFromPost(post.selftext, post.title);

                for (const price of extractedPrices) {
                    // Skip sold items
                    if (price.is_sold) continue;

                    // Try to match fragrance name to user's list
                    const match = findMatch(price.fragrance_name, fragrances);

                    if (match) {
                        createPrice({
                            fragrance_id: match.fragrance.id,
                            post_id: post.id,
                            volume_ml: price.volume_ml,
                            price_usd: price.price_usd,
                            shipping_usd: price.shipping_usd,
                            price_per_ml: price.price_per_ml,
                            extracted_text: price.extracted_text,
                        });
                        pricesExtracted++;
                    }
                }

                postsProcessed++;
            }

            after = data.after;
            totalFetched += posts.length;

            if (!after) break;

            // Rate limiting - wait 1 second between requests
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        updateScrapeLog(logId, {
            posts_processed: postsProcessed,
            prices_extracted: pricesExtracted,
            prices_removed: pricesRemoved,
            error: null,
        });

        return {
            success: true,
            postsProcessed,
            pricesExtracted,
            pricesRemoved,
        };
    } catch (error) {
        updateScrapeLog(logId, {
            posts_processed: postsProcessed,
            prices_extracted: pricesExtracted,
            prices_removed: pricesRemoved,
            error: error.message,
        });

        throw error;
    }
}

// Export for testing
export { parsePricesFromPost, parseShipping, isSold };
