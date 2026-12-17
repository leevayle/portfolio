// Settings for the built-in visitor statistics. The numbers are chosen to protect Cloudflare's free
// plan: each recorded visit is one storage write, and the plan allows 1,000 writes a day in total.
export const ANALYTICS_KEY = 'analytics:v1';
export const DAILY_WRITE_BUDGET = 120; // at most ~12% of the free daily writes, however busy the site gets
export const MAX_EVENTS = 200;
export const MAX_DOWNLOADS = 100;
export const MAX_MAP = 1000;
export const MAX_PATHS = 200;

// Only real pages of this site are counted. Anything else sent to the endpoint is ignored,
// so the stored record can never be filled with junk.
export const KNOWN_PATH = /^\/((about|portfolio|journal|contact|privacy)(\/[a-z0-9-]{1,100})?)?$/;

// Crawlers, link previews and scripts are not visitors.
export const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|monitor|uptime|lighthouse|headless|phantom|curl|wget|python|node-fetch|axios|go-http|java\/|httpclient/i;

export const emptyStore = () => ({
  events: [],
  downloads: [],
  totals: { visits: 0, uniqueIps: 0, uniqueDevices: 0, downloads: 0, projectViews: 0 },
  byPath: {},
  byCountry: {},
  byDevice: {},
  ips: {},
  devices: {},
  budget: { day: '', writes: 0 },
});

export function budgetLeft(store, today) {
  const b = store.budget || {};
  return b.day === today ? DAILY_WRITE_BUDGET - (b.writes || 0) : DAILY_WRITE_BUDGET;
}
