export const clamp = (value, minimum, maximum) => {
  if (!Number.isFinite(value)) return minimum;
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) return minimum;
  if (minimum > maximum) [minimum, maximum] = [maximum, minimum];
  return Math.max(minimum, Math.min(maximum, value));
};

export function isInGrid(col, row, gridSize) {
  return Number.isInteger(gridSize)
    && gridSize > 0
    && Number.isInteger(col)
    && Number.isInteger(row)
    && col >= 0
    && row >= 0
    && col < gridSize
    && row < gridSize;
}

export function hasAdjacentRoad(items, col, row) {
  if (!Array.isArray(items) || !Number.isInteger(col) || !Number.isInteger(row)) return false;
  return items.some((item) =>
    item
    && item.type === 'road'
    && Number.isInteger(item.col)
    && Number.isInteger(item.row)
    && Math.abs(item.col - col) + Math.abs(item.row - row) === 1
  );
}

const KNOWN_BUILDING_TYPES = new Set([
  'cityhall', 'road', 'house', 'apartment', 'tower', 'shop', 'market', 'office',
  'factory', 'school', 'clinic', 'police', 'fire', 'park', 'stadium', 'power',
  'solar', 'water', 'recycling',
]);

export function normalizeSave(data) {
  if (!data || !Array.isArray(data.items)) return null;

  const occupied = new Set();
  const ids = new Set();
  const items = data.items.filter((item) =>
    item
    && typeof item.id === 'string'
    && item.id.trim().length > 0
    && typeof item.type === 'string'
    && item.type.trim().length > 0
    && KNOWN_BUILDING_TYPES.has(item.type.trim())
    && Number.isInteger(item.col)
    && Number.isInteger(item.row)
    && item.col >= 0
    && item.row >= 0
    && item.col < 22
    && item.row < 22
  ).filter((item) => {
    const key = `${item.col}:${item.row}`;
    const id = item.id.trim();
    if (occupied.has(key) || ids.has(id)) return false;
    occupied.add(key);
    ids.add(id);
    return true;
  }).map((item) => ({
    ...item,
    id: item.id.trim(),
    type: item.type.trim(),
    level: Number.isInteger(item.level) ? clamp(item.level, 1, 5) : 1,
  }));

  return {
    ...data,
    items,
    funds: Number.isFinite(data.funds) ? Math.max(0, Math.round(data.funds)) : 18000,
    population: Number.isFinite(data.population) ? Math.max(0, Math.round(data.population)) : 0,
    happiness: Number.isFinite(data.happiness) ? clamp(Math.round(data.happiness), 0, 100) : 65,
    day: Number.isFinite(data.day) ? Math.max(1, Math.round(data.day)) : 1,
    taxRate: Number.isFinite(data.taxRate) ? clamp(Math.round(data.taxRate), 3, 18) : 9,
    cityName: typeof data.cityName === 'string' && data.cityName.trim()
      ? data.cityName.trim().replace(/\s+/g, ' ').slice(0, 22)
      : 'New Haven',
    savedAt: typeof data.savedAt === 'string' && !Number.isNaN(Date.parse(data.savedAt))
      ? data.savedAt
      : null,
  };
}
