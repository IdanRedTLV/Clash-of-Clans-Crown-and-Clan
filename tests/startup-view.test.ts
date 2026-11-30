import { expect, test } from 'vitest';
import { startupStateView, sameRecoveryCopies, allRecoveryCopiesRequested } from '../src/ui/startup-view';

test('the progress meter is only offered while boot can still make progress',()=>{
  for(const state of ['opening','loading','terrain-wait','asset-retry','asset-error'] as const) expect(startupStateView(state).showProgress).toBe(true);
  for(const state of ['session-wait','terrain-error','startup-error','session-error','recovery','restoring'] as const) expect(startupStateView(state).showProgress).toBe(false);
  expect(startupStateView('session-wait').heading).toContain('another tab');
  expect(startupStateView('recovery').heading).toBe('Recover your village');
});

test('recovery is bound to every unchanged damaged copy and does not confuse one download with both',()=>{
  const copies=[{source:'backup',text:'{bad'},{source:'primary',text:'{"broken":true}'}];
  expect(sameRecoveryCopies(copies,[...copies].reverse())).toBe(true);
  expect(sameRecoveryCopies(copies,[copies[0]])).toBe(false);
  expect(sameRecoveryCopies(copies,[copies[0],{...copies[1],text:'changed'}])).toBe(false);
  expect(allRecoveryCopiesRequested(copies,new Set(['backup']))).toBe(false);
  expect(allRecoveryCopiesRequested(copies,new Set(['primary','backup']))).toBe(true);
});
