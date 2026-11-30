/** Startup messages describe the phase that is actually blocking the village. */
export type StartupState = 'opening' | 'loading' | 'session-wait' | 'terrain-wait' | 'terrain-error' | 'asset-retry' | 'asset-error' | 'startup-error' | 'session-error' | 'recovery' | 'restoring';
const headings: Record<StartupState,string> = {
  opening:'Opening village', loading:'Preparing village', 'session-wait':'Village open in another tab',
  'terrain-wait':'Waiting for terrain', 'terrain-error':'Terrain unavailable', 'asset-retry':'Waiting for village art', 'asset-error':'Village art unavailable',
  'startup-error':'Village unavailable', 'session-error':'Browser unavailable', recovery:'Recover your village', restoring:'Restoring village',
};
export function startupStateView(state: StartupState) {
  return { state, heading: headings[state], showProgress:['opening','loading','terrain-wait','asset-retry','asset-error'].includes(state) };
}
export function setStartupState(state: StartupState, message: string) {
  const root = document.getElementById('loading');
  if (!root || root.classList.contains('loaded')) return;
  const view = startupStateView(state);
  root.dataset.startupState = state;
  const heading = root.querySelector('#load-heading');
  if (heading) heading.textContent = view.heading;
  const detail = root.querySelector('#load-label');
  if (detail) detail.textContent = message;
  const progress = root.querySelector<HTMLElement>('.load-progress-row');
  if (progress) progress.hidden = !view.showProgress;
}
export function startupProgress(fraction: number) {
  const value = Math.max(0,Math.min(100,Math.round(Number.isFinite(fraction) ? fraction*100 : 0)));
  const bar = document.getElementById('load-progress');
  if (bar) bar.style.width = `${value}%`;
  const track = bar?.parentElement;
  track?.setAttribute('aria-valuenow',String(value));
  const percent = document.getElementById('load-percent');
  if (percent) percent.textContent = `${value}%`;
}
export function startupActions() {
  return document.getElementById('load-actions') ?? document.getElementById('loading');
}
export function startupReloadButton(id: string) {
  const retry = document.createElement('button');
  retry.id = id;
  retry.className = 'game-btn stone';
  retry.type = 'button';
  retry.textContent = 'Try again';
  retry.onclick = () => {
    if (retry.disabled) return;
    retry.disabled = true;
    retry.textContent = 'Reloading…';
    retry.setAttribute('aria-busy','true');
    window.location.reload();
  };
  return retry;
}

export interface RecoveryCopy { source: string; text: string }
export function sameRecoveryCopies(previous: readonly RecoveryCopy[], current: readonly RecoveryCopy[]) {
  return previous.length === current.length && previous.every(copy => current.some(other => other.source === copy.source && other.text === copy.text));
}
export function allRecoveryCopiesRequested(copies: readonly RecoveryCopy[], requested: ReadonlySet<string>) {
  return copies.every(copy => requested.has(copy.source));
}
