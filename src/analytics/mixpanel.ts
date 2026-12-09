/**
 * The one place the game talks to Mixpanel. Feature code calls `track` and the people helpers;
 * the tracking plan itself (Eleanor product "Crown & Clan") lives in ./tracking-plan.ts.
 *
 * Analytics is off unless a project token is configured (VITE_MIXPANEL_TOKEN). It also stays off
 * in unit tests and automated browsers (navigator.webdriver) unless the page URL carries
 * `?analytics=on`; `?analytics=off` turns it off anywhere.
 */
import mixpanel from 'mixpanel-browser';

export type EventProperties = Record<string, string | number | boolean | string[]>;

/** The project is EU-resident: events sent to the US host are dropped. */
const API_HOST = 'https://api-eu.mixpanel.com';
const PLAYER_ID_KEY = 'crown-and-clan:analytics-player';

let enabled = false;
/** Events sent this session, newest last, for local debugging (`?analytics=on` only). */
const debugLog: { name: string; properties: EventProperties; time: number }[] = [];

export function analyticsAllowed(
  search: string,
  automated: boolean,
  token: string | undefined,
  mode: string,
) {
  if (!token || mode === 'test') return false;
  const flag = new URLSearchParams(search).get('analytics');
  if (flag === 'off') return false;
  return !automated || flag === 'on';
}

/** A stable anonymous id for this browser's village (the game has no accounts). */
function playerId() {
  try {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

export function initAnalytics() {
  if (enabled || typeof window === 'undefined') return;
  const token = import.meta.env.VITE_MIXPANEL_TOKEN as string | undefined;
  if (!analyticsAllowed(location.search, !!navigator.webdriver, token, import.meta.env.MODE)) return;
  try {
    mixpanel.init(token!, {
      api_host: API_HOST,
      persistence: 'localStorage',
      track_pageview: false,
      ip: true,
    });
    const id = playerId();
    if (id) mixpanel.identify(id);
    enabled = true;
    if (new URLSearchParams(location.search).get('analytics') === 'on')
      (window as unknown as { __analyticsEvents: typeof debugLog }).__analyticsEvents = debugLog;
  } catch {
    enabled = false;
  }
}

/** Drops absent values: a property that is not known is omitted, never sent as a placeholder. */
function clean(properties: Record<string, unknown>): EventProperties {
  const out: EventProperties = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined || value === null || value === '') continue;
    if (typeof value === 'number' && !Number.isFinite(value)) continue;
    out[key] = value as EventProperties[string];
  }
  return out;
}

export function track(name: string, properties: Record<string, unknown> = {}) {
  if (!enabled) return;
  const props = clean(properties);
  try {
    mixpanel.track(name, props);
    debugLog.push({ name, properties: props, time: Date.now() });
    if (debugLog.length > 500) debugLog.shift();
  } catch {
    // Analytics must never break the game.
  }
}

/** Eleanor "Assign" user properties. */
export function setUserProperties(properties: Record<string, unknown>) {
  if (enabled) mixpanel.people.set(clean(properties));
}
/** Eleanor "Assign Once" user properties. */
export function setUserPropertiesOnce(properties: Record<string, unknown>) {
  if (enabled) mixpanel.people.set_once(clean(properties));
}
/** Eleanor "Increment" user properties. */
export function incrementUserProperty(name: string, by = 1) {
  if (enabled) mixpanel.people.increment(name, by);
}
