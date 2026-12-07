import mixpanel from 'mixpanel-browser';

/**
 * The game's only analytics client. Every event goes through `track`, so the
 * provider stays in one place. The tracking plan lives in Eleanor (product
 * "Crown & Clan"); event and property names here must match it exactly.
 *
 * The project token is a public client-side identifier, not a secret. Builds can
 * point at another Mixpanel project with VITE_MIXPANEL_TOKEN, and at another
 * data region with VITE_MIXPANEL_API_HOST (e.g. https://api-js.mixpanel.com for US).
 */
const DEFAULT_TOKEN = '2f279258fb50b794bc158622da0ca81b';
/** The project stores its data in the EU, and Mixpanel drops EU-project events sent to the US endpoint. */
const DEFAULT_API_HOST = 'https://api-eu.mixpanel.com';

export type EventProperties = Record<string, string | number | boolean | string[] | undefined>;

let enabled = false;

/** Analytics stays off in unit tests and automated browsers, unless `?analytics=on` asks for it. */
function shouldEnable() {
  if (typeof window === 'undefined' || import.meta.env.MODE === 'test') return false;
  const param = new URLSearchParams(window.location.search).get('analytics');
  if (param === 'off') return false;
  if (param === 'on') return true;
  return !navigator.webdriver;
}

export function initAnalytics() {
  if (enabled || !shouldEnable()) return;
  const token = (import.meta.env.VITE_MIXPANEL_TOKEN as string | undefined) || DEFAULT_TOKEN;
  const apiHost =
    (import.meta.env.VITE_MIXPANEL_API_HOST as string | undefined) || DEFAULT_API_HOST;
  try {
    mixpanel.init(token, {
      api_host: apiHost,
      persistence: 'localStorage',
      track_pageview: false,
      ip: false,
      debug: import.meta.env.DEV,
    });
    // The game has no accounts. A random id kept in this browser stands in for a user id,
    // so user-profile properties (First Time, Total Times...) have a profile to land on.
    mixpanel.identify(playerId());
    enabled = true;
  } catch {
    enabled = false;
  }
}

const PLAYER_ID_KEY = 'crown-and-clan:analytics-player';
function playerId() {
  try {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return mixpanel.get_distinct_id() as string;
  }
}

/** Drops undefined values: a property that isn't known at the call site is left out, never faked. */
function clean(properties: EventProperties) {
  const out: Record<string, string | number | boolean | string[]> = {};
  for (const [key, value] of Object.entries(properties))
    if (value !== undefined && !(typeof value === 'number' && !Number.isFinite(value)))
      out[key] = value;
  return out;
}

export function track(event: string, properties: EventProperties = {}) {
  if (!enabled) return;
  try {
    mixpanel.track(event, clean(properties));
  } catch {
    // Analytics must never break the game.
  }
}

/** User-profile properties: Assign. */
export function setUserProperties(properties: EventProperties) {
  if (!enabled) return;
  try {
    mixpanel.people.set(clean(properties));
  } catch {
    /* ignore */
  }
}

/** User-profile properties: Assign Once. */
export function setUserPropertiesOnce(properties: EventProperties) {
  if (!enabled) return;
  try {
    mixpanel.people.set_once(clean(properties));
  } catch {
    /* ignore */
  }
}

/** User-profile counters: Increment. */
export function incrementUserProperty(name: string, by = 1) {
  if (!enabled) return;
  try {
    mixpanel.people.increment(name, by);
  } catch {
    /* ignore */
  }
}

/**
 * The plan's First Time / Last Time / Total Times user properties for a core action.
 * The first-time date is written once; the last-time date and the counter on every call.
 */
export function trackMilestoneUserProperties(action: string) {
  const now = new Date().toISOString();
  setUserPropertiesOnce({ [`First Time ${action}`]: now });
  setUserProperties({ [`Last Time ${action}`]: now });
  incrementUserProperty(`Total Times ${action}`);
}
