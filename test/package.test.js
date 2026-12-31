import test from 'node:test';
import assert from 'node:assert/strict';
import packageJson from '../package.json' with { type: 'json' };

test('package exposes test, build, and verify scripts', () => {
  assert.equal(typeof packageJson.scripts.test, 'string');
  assert.equal(typeof packageJson.scripts.build, 'string');
  assert.equal(packageJson.scripts.verify, 'npm test && npm run build');
});
