import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createWorld, stepWorld } from '../src/physics.js';

test('physics exposes the world step used by the application entrypoint', () => {
  assert.equal(typeof stepWorld, 'function');
  const world = createWorld(900, 540);
  const before = world.simSeconds;
  stepWorld(world, 16.67);
  assert.ok(world.simSeconds > before, 'simulation time should advance');
});

test('scenario and tool controls bind every matching button', async () => {
  const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(source, /\$\$\('\[data-scenario\]'\)\.forEach/);
  assert.match(source, /\$\$\('\[data-tool\]'\)\.forEach/);
  assert.doesNotMatch(source, /(?<!\$)\$\('\[data-(?:scenario|tool)\]'\)\.forEach/);
});
