export const CATALOG = [
  { id: 'cityhall', name: 'City hall', category: 'Civic', cost: 0, upkeep: 0, description: 'The heart of your city. Your administration starts here.', color: '#d8c29b', icon: '⌂', unlock: 0, jobs: 8, power: 8, water: 6 },
  { id: 'road', name: 'Road', category: 'Infrastructure', cost: 35, upkeep: 1, description: 'Connects your city and gives buildings road access.', color: '#59616b', icon: '▰', unlock: 0, power: 0, water: 0 },
  { id: 'house', name: 'Family house', category: 'Residential', cost: 650, upkeep: 4, description: 'A home for a small family. Adds up to 14 residents.', color: '#e8a16e', icon: '⌂', unlock: 0, capacity: 14, power: 3, water: 3 },
  { id: 'apartment', name: 'Apartments', category: 'Residential', cost: 1850, upkeep: 12, description: 'Mid-rise housing for up to 48 residents.', color: '#e7c36d', icon: '▥', unlock: 120, capacity: 48, power: 12, water: 12 },
  { id: 'tower', name: 'City tower', category: 'Residential', cost: 5200, upkeep: 30, description: 'High-density housing for up to 120 residents.', color: '#79a9bc', icon: '▤', unlock: 500, capacity: 120, power: 28, water: 30 },
  { id: 'shop', name: 'Corner shop', category: 'Commercial', cost: 900, upkeep: 9, description: 'A local shop that creates 12 jobs and serves nearby residents.', color: '#df8b83', icon: '▣', unlock: 0, jobs: 12, power: 8, water: 4, revenue: 18 },
  { id: 'market', name: 'Market hall', category: 'Commercial', cost: 2600, upkeep: 22, description: 'A busy market with 35 jobs and strong local revenue.', color: '#d5a15e', icon: '▦', unlock: 180, jobs: 35, power: 18, water: 12, revenue: 48 },
  { id: 'office', name: 'Office block', category: 'Commercial', cost: 3800, upkeep: 26, description: 'Professional workplaces that create 55 jobs.', color: '#83aebf', icon: '▥', unlock: 250, jobs: 55, power: 28, water: 10, revenue: 65 },
  { id: 'factory', name: 'Workshop', category: 'Industry', cost: 2100, upkeep: 24, description: 'Creates 32 jobs and industrial output, but adds pollution.', color: '#9b9d9c', icon: '⚙', unlock: 100, jobs: 32, power: 40, water: 25, pollution: 12, revenue: 35 },
  { id: 'school', name: 'School', category: 'Services', cost: 1750, upkeep: 28, description: 'Improves education and creates 18 jobs.', color: '#e1c9a4', icon: '▤', unlock: 70, jobs: 18, power: 15, water: 10, education: 28 },
  { id: 'clinic', name: 'Community clinic', category: 'Services', cost: 2300, upkeep: 35, description: 'Improves public health and creates 22 jobs.', color: '#d9e6df', icon: '✚', unlock: 100, jobs: 22, power: 20, water: 18, health: 30 },
  { id: 'police', name: 'Police station', category: 'Services', cost: 1900, upkeep: 31, description: 'Improves safety and creates 16 jobs.', color: '#8095c8', icon: '★', unlock: 100, jobs: 16, power: 12, water: 8, safety: 28 },
  { id: 'fire', name: 'Fire station', category: 'Services', cost: 2100, upkeep: 34, description: 'Protects the district from fire emergencies.', color: '#d87867', icon: '♨', unlock: 120, jobs: 18, power: 14, water: 12, safety: 14 },
  { id: 'park', name: 'Pocket park', category: 'Leisure', cost: 550, upkeep: 5, description: 'Adds green space, improves happiness and reduces pollution.', color: '#6fba7b', icon: '♣', unlock: 0, happiness: 8, pollutionReduction: 4, power: 1, water: 5 },
  { id: 'stadium', name: 'Sports arena', category: 'Leisure', cost: 4600, upkeep: 65, description: 'A major attraction that boosts happiness and tourism.', color: '#d6a46c', icon: '◎', unlock: 350, happiness: 18, jobs: 42, power: 42, water: 24, revenue: 42 },
  { id: 'power', name: 'Power station', category: 'Utilities', cost: 3200, upkeep: 42, description: 'Adds 1,200 units of electricity capacity.', color: '#e5b95d', icon: 'ϟ', unlock: 0, powerSupply: 1200, pollution: 5, power: 8, water: 8 },
  { id: 'solar', name: 'Solar farm', category: 'Utilities', cost: 4400, upkeep: 16, description: 'Clean electricity: adds 850 units with low maintenance.', color: '#e9cf75', icon: '☼', unlock: 240, powerSupply: 850, power: 6 },
  { id: 'water', name: 'Water tower', category: 'Utilities', cost: 2400, upkeep: 22, description: 'Adds 1,200 units of clean water capacity.', color: '#78b9cf', icon: '◉', unlock: 0, waterSupply: 1200, power: 5 },
  { id: 'recycling', name: 'Recycling centre', category: 'Utilities', cost: 2800, upkeep: 26, description: 'Reduces city waste and improves environmental quality.', color: '#79b69b', icon: '♻', unlock: 180, pollutionReduction: 15, jobs: 14, power: 20, water: 10 },
];

export const CATEGORY_ORDER = ['All', 'Residential', 'Commercial', 'Industry', 'Services', 'Leisure', 'Utilities', 'Infrastructure'];
export const getBuilding = (id) => CATALOG.find((item) => item.id === id);
