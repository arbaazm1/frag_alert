import cron from 'node-cron';
import { scrape } from './scraper.js';

// Default to every 3 hours
const SCRAPE_INTERVAL_HOURS = parseInt(process.env.SCRAPE_INTERVAL_HOURS) || 3;

let scheduledTask = null;

export function startScheduler() {
    // Cron expression for running every N hours: "0 */N * * *"
    const cronExpression = `0 */${SCRAPE_INTERVAL_HOURS} * * *`;

    console.log(`[Scheduler] Starting with ${SCRAPE_INTERVAL_HOURS}h interval (cron: ${cronExpression})`);

    // Run an initial scrape on startup
    console.log('[Scheduler] Running initial scrape on startup...');
    scrape()
        .then(result => console.log('[Scheduler] Initial scrape complete:', result))
        .catch(error => console.error('[Scheduler] Initial scrape error:', error.message));

    scheduledTask = cron.schedule(cronExpression, async () => {
        console.log('[Scheduler] Starting scheduled scrape...');
        try {
            const result = await scrape();
            console.log('[Scheduler] Scrape complete:', result);
        } catch (error) {
            console.error('[Scheduler] Scrape error:', error.message);
        }
    });

    return scheduledTask;
}

export function stopScheduler() {
    if (scheduledTask) {
        scheduledTask.stop();
        scheduledTask = null;
        console.log('Scheduler stopped');
    }
}

export function isSchedulerRunning() {
    return scheduledTask !== null;
}
