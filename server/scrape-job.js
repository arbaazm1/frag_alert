#!/usr/bin/env node

/**
 * Standalone scraper job script
 * This can be run independently by launchd/cron without the server running.
 */

import { scrape } from './scraper.js';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main() {
    const startTime = new Date();
    console.log(`[${startTime.toISOString()}] Starting scheduled scrape job...`);

    try {
        const result = await scrape();
        const endTime = new Date();
        const duration = ((endTime - startTime) / 1000).toFixed(1);

        console.log(`[${endTime.toISOString()}] Scrape completed in ${duration}s`);
        console.log(`  - Posts processed: ${result.postsProcessed}`);
        console.log(`  - Prices extracted: ${result.pricesExtracted}`);
        console.log(`  - Prices removed: ${result.pricesRemoved}`);

        process.exit(0);
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Scrape failed:`, error.message);
        process.exit(1);
    }
}

main();
