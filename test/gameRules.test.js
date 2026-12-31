import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, hasAdjacentRoad, isInGrid, normalizeSave } from '../src/gameRules.js';

test('clamp keeps values within a range', () => {
  assert.equal(clamp(-2, 0, 10), 0);
  assert.equal(clamp(12, 0, 10), 10);
  assert.equal(clamp(4, 0, 10), 4);
});
test('clamp handles non-finite values and reversed bounds', () => {
  assert.equal(clamp(Number.NaN, 0, 10), 0);
  assert.equal(clamp(12, 10, 0), 10);
  assert.equal(clamp(12, 0, Number.NaN), 0);
});
test('clamp preserves exact boundary values', () => {
  assert.equal(clamp(0, 0, 10), 0);
  assert.equal(clamp(10, 0, 10), 10);
});
test('isInGrid supports a one-tile grid', () => {
  assert.equal(isInGrid(0, 0, 1), true);
  assert.equal(isInGrid(1, 0, 1), false);
});
test('hasAdjacentRoad rejects diagonal and distant tiles', () => {
  const items = [{ type: 'road', col: 5, row: 5 }];
  assert.equal(hasAdjacentRoad(items, 6, 6), false);
  assert.equal(hasAdjacentRoad(items, 7, 5), false);
});

test('isInGrid rejects coordinates outside the map', () => {
  assert.equal(isInGrid(0, 21, 22), true);
  assert.equal(isInGrid(-1, 4, 22), false);
  assert.equal(isInGrid(22, 4, 22), false);
  assert.equal(isInGrid(1.5, 4, 22), false);
});
test('isInGrid rejects invalid grid sizes', () => {
  assert.equal(isInGrid(1, 1, 0), false);
  assert.equal(isInGrid(1, 1, -1), false);
  assert.equal(isInGrid(1, 1, 22.5), false);
});

test('hasAdjacentRoad only matches orthogonal neighbours', () => {
  const items = [{ type: 'road', col: 10, row: 9 }];
  assert.equal(hasAdjacentRoad(items, 10, 10), true);
  assert.equal(hasAdjacentRoad(items, 9, 8), false);
});
test('hasAdjacentRoad safely rejects malformed inputs', () => {
  assert.equal(hasAdjacentRoad(null, 10, 10), false);
  assert.equal(hasAdjacentRoad([null, { type: 'road', col: '10', row: 9 }], 10, 10), false);
  assert.equal(hasAdjacentRoad([{ type: 'road', col: 10, row: 9 }], 10.5, 10), false);
});

test('normalizeSave repairs invalid save fields', () => {
  const saved = normalizeSave({
    items: [
      { id: 'road-1', type: 'road', col: 1, row: 1, level: 99 },
      { id: 'road-2', type: 'road', col: 1, row: 1 },
      { id: 'road-1', type: 'road', col: 2, row: 2 },
      { id: 'bad-1', type: 'road', col: 22, row: 1 },
      null,
    ],
    funds: -20,
    population: -4,
    happiness: 150,
    day: 0,
    taxRate: 30,
    savedAt: 'not-a-date',
  });

  assert.equal(saved.items.length, 1);
  assert.equal(saved.items[0].level, 5);
  assert.equal(saved.funds, 0);
  assert.equal(saved.population, 0);
  assert.equal(saved.happiness, 100);
  assert.equal(saved.day, 1);
  assert.equal(saved.taxRate, 18);
  assert.equal(saved.savedAt, null);
});
test('normalizeSave rounds fractional treasury funds', () => {
  const saved = normalizeSave({ items: [], funds: 1234.6 });
  assert.equal(saved.funds, 1235);
});
test('normalizeSave rounds happiness to a whole percentage', () => {
  const saved = normalizeSave({ items: [], happiness: 72.6 });
  assert.equal(saved.happiness, 73);
});
test('normalizeSave rounds fractional tax rates', () => {
  const saved = normalizeSave({ items: [], taxRate: 12.6 });
  assert.equal(saved.taxRate, 13);
});
test('normalizeSave collapses whitespace in city names', () => {
  const saved = normalizeSave({ items: [], cityName: '  Green   Valley  ' });
  assert.equal(saved.cityName, 'Green Valley');
});
test('normalizeSave rejects empty item identifiers', () => {
  const saved = normalizeSave({ items: [
    { id: '', type: 'road', col: 1, row: 1 },
    { id: 'valid', type: '   ', col: 2, row: 2 },
  ] });
  assert.equal(saved.items.length, 0);
});
test('normalizeSave trims item identifiers and types', () => {
  const saved = normalizeSave({ items: [
    { id: '  road-1  ', type: ' road ', col: 1, row: 1 },
  ] });
  assert.equal(saved.items[0].id, 'road-1');
  assert.equal(saved.items[0].type, 'road');
});
test('normalizeSave detects duplicate ids after trimming', () => {
  const saved = normalizeSave({ items: [
    { id: 'road-1', type: 'road', col: 1, row: 1 },
    { id: ' road-1 ', type: 'road', col: 2, row: 2 },
  ] });
  assert.equal(saved.items.length, 1);
});
test('normalizeSave rejects unknown building types', () => {
  const saved = normalizeSave({ items: [
    { id: 'alien-1', type: 'alien-building', col: 1, row: 1 },
  ] });
  assert.equal(saved.items.length, 0);
});
test('normalizeSave rejects non-finite numeric fields', () => {
  const saved = normalizeSave({ items: [], funds: Infinity, population: Infinity, happiness: NaN, day: -Infinity, taxRate: NaN });
  assert.equal(saved.funds, 18000);
  assert.equal(saved.population, 0);
  assert.equal(saved.happiness, 65);
  assert.equal(saved.day, 1);
  assert.equal(saved.taxRate, 9);
});
test('normalizeSave rejects null or missing save data', () => {
  assert.equal(normalizeSave(null), null);
  assert.equal(normalizeSave({}), null);
});
test('normalizeSave rejects non-array item lists', () => {
  assert.equal(normalizeSave({ items: 'road' }), null);
});
test('normalizeSave raises sub-level levels to one', () => {
  const saved = normalizeSave({ items: [{ id: 'house-1', type: 'house', col: 3, row: 3, level: -4 }] });
  assert.equal(saved.items[0].level, 1);
});
test('normalizeSave replaces fractional building levels', () => {
  const saved = normalizeSave({ items: [{ id: 'house-1', type: 'house', col: 3, row: 3, level: 2.5 }] });
  assert.equal(saved.items[0].level, 1);
});
test('normalizeSave truncates overly long city names', () => {
  const saved = normalizeSave({ items: [], cityName: 'A'.repeat(30) });
  assert.equal(saved.cityName.length, 22);
});
test('normalizeSave preserves valid ISO save timestamps', () => {
  const timestamp = '2026-12-31T10:00:00.000Z';
  const saved = normalizeSave({ items: [], savedAt: timestamp });
  assert.equal(saved.savedAt, timestamp);
});
test('normalizeSave clamps low tax rates to three percent', () => {
  const saved = normalizeSave({ items: [], taxRate: -20 });
  assert.equal(saved.taxRate, 3);
});
test('normalizeSave clamps low happiness to zero', () => {
  const saved = normalizeSave({ items: [], happiness: -12 });
  assert.equal(saved.happiness, 0);
});
test('normalizeSave rounds fractional population', () => {
  const saved = normalizeSave({ items: [], population: 42.6 });
  assert.equal(saved.population, 43);
});
test('normalizeSave rounds fractional simulation day', () => {
  const saved = normalizeSave({ items: [], day: 8.6 });
  assert.equal(saved.day, 9);
});
test('normalizeSave rejects negative saved coordinates', () => {
  const saved = normalizeSave({ items: [{ id: 'road-1', type: 'road', col: -1, row: 3 }] });
  assert.equal(saved.items.length, 0);
});
test('normalizeSave rejects fractional saved coordinates', () => {
  const saved = normalizeSave({ items: [{ id: 'road-1', type: 'road', col: 1.5, row: 3 }] });
  assert.equal(saved.items.length, 0);
});
