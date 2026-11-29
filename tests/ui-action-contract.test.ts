import { expect, it } from 'vitest';
import { uiActionContract } from './fixtures/ui-action-contract';

it('every statically emitted HUD action family has a dispatcher or a dedicated input listener', () => {
  const { handled, emitted, inputActions, panels } = uiActionContract();
  expect(handled.size).toBeGreaterThan(200);
  expect(emitted.size).toBeGreaterThan(190);
  expect(panels.size).toBeGreaterThan(30);
  expect([...emitted].filter((verb) => !handled.has(verb) && !inputActions.has(verb))).toEqual([]);
});
