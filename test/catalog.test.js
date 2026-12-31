import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, CATEGORY_ORDER, getBuilding } from '../src/game/catalog.js';

test('catalog building ids are unique', () => {
  const ids = CATALOG.map((building) => building.id);
  assert.equal(new Set(ids).size, ids.length);
});
