import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, CATEGORY_ORDER, getBuilding } from '../src/game/catalog.js';

test('catalog building ids are unique', () => {
  const ids = CATALOG.map((building) => building.id);
  assert.equal(new Set(ids).size, ids.length);
});
test('catalog building costs are non-negative integers', () => {
  for (const building of CATALOG) {
    assert.equal(Number.isInteger(building.cost), true, building.id);
    assert.equal(building.cost >= 0, true, building.id);
  }
});
test('catalog building upkeep values are non-negative integers', () => {
  for (const building of CATALOG) {
    assert.equal(Number.isInteger(building.upkeep), true, building.id);
    assert.equal(building.upkeep >= 0, true, building.id);
  }
});
test('catalog building unlock thresholds are valid', () => {
  for (const building of CATALOG) {
    assert.equal(Number.isInteger(building.unlock), true, building.id);
    assert.equal(building.unlock >= 0, true, building.id);
  }
});
test('catalog category order is unique', () => {
  assert.equal(CATEGORY_ORDER.includes('All'), true);
  assert.equal(new Set(CATEGORY_ORDER).size, CATEGORY_ORDER.length);
});
test('getBuilding resolves known and unknown entries', () => {
  assert.equal(getBuilding('road')?.name, 'Road');
  assert.equal(getBuilding('not-a-building'), undefined);
});
test('city hall is a free starter building', () => {
  const cityHall = getBuilding('cityhall');
  assert.equal(cityHall.cost, 0);
  assert.equal(cityHall.unlock, 0);
});
test('road has no utility demand', () => {
  const road = getBuilding('road');
  assert.equal(road.power, 0);
  assert.equal(road.water, 0);
});
