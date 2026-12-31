import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CityScene } from './game/CityScene.js';
import { CATALOG, CATEGORY_ORDER, getBuilding } from './game/catalog.js';
import { clamp as clampValue, hasAdjacentRoad, isInGrid, normalizeSave } from './gameRules.js';

const SAVE_KEY = 'mini-city-world-save-v1';
const GRID = 22;
const starterItems = [
  { id: 'city-hall-01', type: 'cityhall', col: 10, row: 10, level: 1 },
  { id: 'road-01', type: 'road', col: 10, row: 9, level: 1 },
  { id: 'road-02', type: 'road', col: 10, row: 11, level: 1 },
  { id: 'road-03', type: 'road', col: 9, row: 10, level: 1 },
  { id: 'road-04', type: 'road', col: 11, row: 10, level: 1 },
  { id: 'road-05', type: 'road', col: 10, row: 8, level: 1 },
  { id: 'road-06', type: 'road', col: 10, row: 12, level: 1 },
];

const currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const money = (value) => currencyFormatter.format(Math.round(value));
const sum = (arr, fn) => arr.reduce((total, item) => total + (fn(item) || 0), 0);
const clamp = (n, min, max) => clampValue(n, min, max);
const uniqueId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function calculateMetrics(items, population, taxRate) {
  const buildings = items.filter((item) => item.type !== 'road');
  const housing = sum(buildings, (item) => (getBuilding(item.type)?.capacity || 0) * (item.level || 1));
  const jobs = sum(buildings, (item) => (getBuilding(item.type)?.jobs || 0) * (item.level || 1));
  const powerSupply = 800 + sum(buildings, (item) => (getBuilding(item.type)?.powerSupply || 0) * (item.level || 1));
  const waterSupply = 800 + sum(buildings, (item) => (getBuilding(item.type)?.waterSupply || 0) * (item.level || 1));
  const powerDemand = 65 + population * 0.72 + sum(buildings, (item) => (getBuilding(item.type)?.power || 0) * (item.level || 1));
  const waterDemand = 55 + population * 0.58 + sum(buildings, (item) => (getBuilding(item.type)?.water || 0) * (item.level || 1));
  const pollution = Math.max(0, sum(buildings, (item) => (getBuilding(item.type)?.pollution || 0) * (item.level || 1)) - sum(buildings, (item) => (getBuilding(item.type)?.pollutionReduction || 0) * (item.level || 1)));
  const parks = buildings.filter((item) => item.type === 'park').length;
  const health = buildings.filter((item) => item.type === 'clinic').length;
  const education = buildings.filter((item) => item.type === 'school').length;
  const safety = buildings.filter((item) => item.type === 'police' || item.type === 'fire').length;
  const serviceScore = Math.min(18, health * 5 + education * 3 + safety * 2);
  const happiness = clamp(Math.round(65 + parks * 4 + serviceScore - pollution * 0.55 - Math.max(0, taxRate - 9) * 2 - (powerDemand > powerSupply ? 18 : 0) - (waterDemand > waterSupply ? 18 : 0) - (population > jobs * 1.8 && population > 30 ? 6 : 0)), 0, 100);
  const roadCount = items.filter((item) => item.type === 'road').length;
  const commercialRevenue = sum(buildings, (item) => (getBuilding(item.type)?.revenue || 0) * (item.level || 1));
  const upkeep = sum(items, (item) => (getBuilding(item.type)?.upkeep || 0) * (item.level || 1));
  const dailyIncome = Math.round(45 + population * (taxRate / 100) * 9 + commercialRevenue * Math.min(1, population / 25));
  const dailyExpenses = Math.round(40 + upkeep + (powerDemand > powerSupply ? 45 : 0) + (waterDemand > waterSupply ? 35 : 0));
  const net = dailyIncome - dailyExpenses;
  return {
    housing, jobs, powerSupply, waterSupply, powerDemand: Math.round(powerDemand), waterDemand: Math.round(waterDemand),
    pollution, happiness, parks, health, education, safety, roadCount, buildings: buildings.length,
    dailyIncome, dailyExpenses, net,
    powerPercent: clamp(Math.round((powerDemand / Math.max(1, powerSupply)) * 100), 0, 150),
    waterPercent: clamp(Math.round((waterDemand / Math.max(1, waterSupply)) * 100), 0, 150),
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return normalizeSave(JSON.parse(raw));
  } catch { return null; }
}

export default function App() {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const actionsRef = useRef({});
  const toastTimerRef = useRef(null);
  const [savedState] = useState(() => loadSave());
  const [items, setItems] = useState(savedState?.items || starterItems);
  const [funds, setFunds] = useState(savedState?.funds ?? 18000);
  const [population, setPopulation] = useState(savedState?.population ?? 0);
  const [happiness, setHappiness] = useState(savedState?.happiness ?? 65);
  const [day, setDay] = useState(savedState?.day ?? 1);
  const [taxRate, setTaxRate] = useState(savedState?.taxRate ?? 9);
  const [cityName, setCityName] = useState(savedState?.cityName || 'New Haven');
  const [selectedId, setSelectedId] = useState(null);
  const [activeTool, setActiveTool] = useState('inspect');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activePanel, setActivePanel] = useState('build');
  const [speed, setSpeed] = useState(1);
  const [toast, setToast] = useState('Welcome, Mayor. Build homes beside roads to grow your city.');
  const [event, setEvent] = useState(null);
  const [lastEventDay, setLastEventDay] = useState(0);
  const [hoverCell, setHoverCell] = useState(null);
  const [showGuide, setShowGuide] = useState(!savedState);
  const [cityRename, setCityRename] = useState(false);
  const [renamed, setRenamed] = useState(cityName);
  const [confirmReset, setConfirmReset] = useState(false);
  const [lastSaved, setLastSaved] = useState(savedState?.savedAt || null);
  const metrics = useMemo(() => calculateMetrics(items, population, taxRate), [items, population, taxRate]);
  const selectedItem = items.find((item) => item.id === selectedId) || null;
  const selectedDef = selectedItem ? getBuilding(selectedItem.type) : null;

  const pushToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 3800);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    const scene = new CityScene(canvasRef.current, {
      onCellClick: (cell) => actionsRef.current.onCellClick?.(cell),
      onHover: (cell) => actionsRef.current.onHover?.(cell),
    });
    sceneRef.current = scene;
    return () => { scene.dispose(); sceneRef.current = null; };
  }, []);

  useEffect(() => {
    sceneRef.current?.setCity(items, selectedId);
  }, [items, selectedId]);

  useEffect(() => { sceneRef.current?.setTool(activeTool); }, [activeTool]);

  useEffect(() => {
    if (speed === 0) return undefined;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setDay((currentDay) => currentDay + 1);
      setFunds((currentFunds) => currentFunds + metrics.net);
      setPopulation((currentPopulation) => {
        if (metrics.housing <= currentPopulation || metrics.powerDemand > metrics.powerSupply || metrics.waterDemand > metrics.waterSupply) return currentPopulation;
        const room = metrics.housing - currentPopulation;
        const growth = Math.max(1, Math.ceil(room * 0.055));
        return Math.min(metrics.housing, currentPopulation + Math.min(4, growth));
      });
      setHappiness(metrics.happiness);
    }, Math.round(2400 / speed));
    return () => window.clearInterval(timer);
  }, [speed, metrics]);

  useEffect(() => {
    if (event || day < 5 || day % 12 !== 0 || lastEventDay === day) return;
    setLastEventDay(day);
    const events = [
      { title: 'Summer street festival', body: 'Local businesses want to host a festival. It could lift spirits and bring more visitors.', choiceA: 'Fund it · $900', choiceB: 'Decline', cost: 900, joy: 10, decline: -2 },
      { title: 'Water main leak', body: 'A pipe is leaking near the old town. Repairing it now will protect the water network.', choiceA: 'Repair · $700', choiceB: 'Ignore it', cost: 700, joy: 1, decline: -9 },
      { title: 'Small business grant', body: 'A local business group requests a one-time grant to open new shops.', choiceA: 'Approve · $1,200', choiceB: 'Decline', cost: 1200, joy: 5, decline: -1 },
      { title: 'Tree-planting drive', body: 'Volunteers offer to green the city if the council covers materials.', choiceA: 'Support · $500', choiceB: 'Decline', cost: 500, joy: 6, decline: -1 },
    ];
    setEvent(events[Math.floor(Math.random() * events.length)]);
  }, [day, event, lastEventDay]);

  useEffect(() => {
    actionsRef.current.onHover = setHoverCell;
    actionsRef.current.onCellClick = (cell) => {
      const existing = items.find((item) => item.col === cell.col && item.row === cell.row);
      if (activeTool === 'bulldoze') {
        if (!existing) return;
        if (existing.type === 'cityhall') { pushToast('City hall is the heart of your city and cannot be demolished.'); return; }
        const existingDef = getBuilding(existing.type);
        if (!existingDef) { pushToast('This structure could not be identified.'); setSelectedId(null); return; }
        const refund = Math.round(existingDef.cost * (existing.level || 1) * 0.45);
        setItems((current) => current.filter((item) => item.id !== existing.id));
        setFunds((current) => current + refund);
        setSelectedId(null);
        pushToast(`${existingDef.name} removed. ${money(refund)} refunded.`);
        return;
      }
      if (activeTool === 'inspect') {
        if (existing) setSelectedId(existing.id);
        else setSelectedId(null);
        return;
      }
      if (existing) {
        setSelectedId(existing.id);
        pushToast('That tile is occupied. Choose an empty tile or inspect the building.');
        return;
      }
      const def = getBuilding(activeTool);
      if (!def || activeTool === 'cityhall') return;
      if (def.unlock > population) { pushToast(`This building unlocks at ${def.unlock} residents.`); return; }
      if (funds < def.cost) { pushToast(`Not enough funds. You need ${money(def.cost)}.`); return; }
      if (!isInGrid(cell.col, cell.row, GRID)) return;
      if (def.id === 'road') {
        if (items.length > 0 && !hasAdjacentRoad(items, cell.col, cell.row)) {
          pushToast('Place roads beside an existing road.');
          return;
        }
      } else if (!hasAdjacentRoad(items, cell.col, cell.row)) {
        pushToast('This building needs road access. Place it beside a road first.');
        return;
      }
      const newItem = { id: `${def.id}-${uniqueId()}`, type: def.id, col: cell.col, row: cell.row, level: 1 };
      setItems((current) => [...current, newItem]);
      setFunds((current) => current - def.cost);
      setSelectedId(newItem.id);
      setActiveTool('inspect');
      pushToast(`${def.name} built for ${money(def.cost)}.`);
    };
  }, [activeTool, funds, items, population, pushToast]);

  const buildable = useMemo(() => CATALOG.filter((item) => item.id !== 'cityhall' && (activeCategory === 'All' || item.category === activeCategory)), [activeCategory]);

  const chooseBuild = (id) => {
    const def = getBuilding(id);
    if (!def) return;
    if (def.unlock > population) { pushToast(`Unlocks when your city reaches ${def.unlock} residents.`); return; }
    setSelectedId(null);
    setActiveTool(id);
  };

  const upgradeSelected = () => {
    if (!selectedItem || selectedItem.type === 'road' || selectedItem.type === 'cityhall') return;
    const def = getBuilding(selectedItem.type);
    if (!def) { pushToast('This building is no longer available.'); setSelectedId(null); return; }
    const currentLevel = selectedItem.level || 1;
    if (currentLevel >= 5) { pushToast(`${def.name} is already at maximum level.`); return; }
    const cost = Math.round(def.cost * (0.7 + currentLevel * 0.5));
    if (funds < cost) { pushToast(`Upgrade costs ${money(cost)}.`); return; }
    setFunds((value) => value - cost);
    setItems((current) => current.map((item) => item.id === selectedId ? { ...item, level: (item.level || 1) + 1 } : item));
    pushToast(`${def.name} upgraded to level ${(selectedItem.level || 1) + 1}.`);
  };

  const saveGame = () => {
    const normalizedName = cityName.trim().replace(/\s+/g, ' ').slice(0, 22) || 'New Haven';
    const data = {
      items,
      funds: Math.max(0, Math.round(Number.isFinite(funds) ? funds : 0)),
      population: Math.max(0, Math.round(Number.isFinite(population) ? population : 0)),
      happiness: clamp(Math.round(Number.isFinite(happiness) ? happiness : 65), 0, 100),
      day: Math.max(1, Math.round(Number.isFinite(day) ? day : 1)),
      taxRate: clamp(Math.round(Number.isFinite(taxRate) ? taxRate : 9), 3, 18),
      cityName: normalizedName,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      setCityName(normalizedName);
      setLastSaved(data.savedAt);
      pushToast('City saved on this device.');
    } catch { pushToast('Save failed. Your browser storage may be full.'); }
  };

  const loadGame = () => {
    const data = loadSave();
    if (!data) { pushToast('No saved city was found on this device.'); return; }
    setItems(data.items || starterItems); setFunds(data.funds ?? 18000); setPopulation(data.population ?? 0);
    setHappiness(data.happiness ?? 65); setDay(data.day ?? 1); setTaxRate(clamp(data.taxRate ?? 9, 3, 18));
    setCityName(data.cityName || 'New Haven'); setRenamed(data.cityName || 'New Haven');
    setCityRename(false); setSelectedId(null); setActiveTool('inspect'); setHoverCell(null); setSpeed(1); setLastSaved(data.savedAt || null);
    setActivePanel('build'); setActiveCategory('All');
    setEvent(null); setLastEventDay(0); pushToast('Saved city loaded.');
  };

  const resetGame = () => {
    setItems(starterItems); setFunds(18000); setPopulation(0); setHappiness(65); setDay(1); setTaxRate(9); setLastEventDay(0);
    setCityName('New Haven'); setRenamed('New Haven'); setCityRename(false); setSelectedId(null); setActiveTool('inspect'); setHoverCell(null); setSpeed(1); setEvent(null); setConfirmReset(false); setShowGuide(true);
    setActivePanel('build'); setActiveCategory('All');
    pushToast('A new city is ready.');
  };

  const handleEvent = (accept) => {
    if (!event) return;
    if (accept && funds < event.cost) { pushToast('Not enough funds to approve this proposal.'); setHappiness((v) => clamp(v - 3, 0, 100)); }
    else if (accept) { setFunds((v) => v - event.cost); setHappiness((v) => clamp(v + event.joy, 0, 100)); pushToast('Your decision has been applied.'); }
    else { setHappiness((v) => clamp(v + event.decline, 0, 100)); pushToast('You declined the proposal.'); }
    setEvent(null);
  };

  const progressGoals = useMemo(() => [
    { title: 'Welcome residents', detail: 'Reach 25 residents', done: population >= 25, progress: Math.min(population, 25), total: 25 },
    { title: 'Open for business', detail: 'Build 2 commercial buildings', done: items.filter((i) => ['shop', 'market', 'office'].includes(i.type)).length >= 2, progress: items.filter((i) => ['shop', 'market', 'office'].includes(i.type)).length, total: 2 },
    { title: 'Keep the lights on', detail: 'Build a power station or solar farm', done: items.some((i) => ['power', 'solar'].includes(i.type)), progress: items.some((i) => ['power', 'solar'].includes(i.type)) ? 1 : 0, total: 1 },
    { title: 'A greener place', detail: 'Build 3 parks or recycling centres', done: items.filter((i) => ['park', 'recycling'].includes(i.type)).length >= 3, progress: items.filter((i) => ['park', 'recycling'].includes(i.type)).length, total: 3 },
  ], [items, population]);

  const selectedBuildDef = useMemo(() => getBuilding(activeTool), [activeTool]);
  const formatSaved = useMemo(() => lastSaved
    ? new Date(lastSaved).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'Not saved yet', [lastSaved]);

  return (
    <div className="game-shell">
      <a className="skip-link" href="#city-game">Skip to city game</a>
      <canvas className="city-canvas" ref={canvasRef} aria-label="3D city building world" aria-describedby="world-controls-description" tabIndex={0} />
      <p className="sr-only" id="world-controls-description">Use the build menu to select a structure, then click an empty connected tile. Drag to rotate, right-drag to pan, and use the wheel to zoom.</p>
      <div className="world-vignette" />

      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark"><span>MC</span></div>
          <div><div className="brand-title">MINI CITY</div><div className="brand-subtitle">BUILD YOUR WORLD</div></div>
        </div>
        <div className="city-title-wrap">
          {cityRename ? (
            <form className="rename-form" onSubmit={(e) => { e.preventDefault(); const nextName = renamed.trim().replace(/\s+/g, ' ').slice(0, 22); setCityName(nextName || 'New Haven'); setCityRename(false); }}>
              <input value={renamed} aria-label="City name" onChange={(e) => setRenamed(e.target.value.replace(/\s+/g, ' ').slice(0, 22))} maxLength={22} autoFocus />
              <button className="tiny-confirm" type="submit">Save</button>
            </form>
          ) : <button className="city-name-button" type="button" aria-label={`Rename ${cityName}`} onClick={() => { setRenamed(cityName); setCityRename(true); }}>{cityName} <span>✎</span></button>}
          <span className="city-status"><i /> CITY OPERATING</span>
        </div>
        <div className="top-actions">
          <div className="day-chip"><span className="sun-symbol">☀</span><div><b>DAY {String(day).padStart(2, '0')}</b><small>SIMULATION</small></div></div>
          <button className="icon-button" title="Load saved city" aria-label="Load saved city" onClick={loadGame}>↥</button>
          <button className="save-button" type="button" onClick={saveGame}><span>▣</span> SAVE CITY</button>
          <button className="icon-button" title="New city" aria-label="Create a new city" onClick={() => setConfirmReset(true)}>＋</button>
        </div>
      </header>

      <section className="metrics-bar" aria-label="City status metrics" aria-live="polite">
        <Metric label="CITY FUNDS" value={money(funds)} icon="$" tone={funds < 1000 ? 'danger' : 'money'} detail={`${metrics.net >= 0 ? '+' : ''}${money(metrics.net)} / day`} />
        <Metric label="POPULATION" value={population.toLocaleString()} icon="♟" detail={`${metrics.housing.toLocaleString()} housing capacity`} />
        <Metric label="HAPPINESS" value={`${happiness}%`} icon="☺" tone={happiness < 40 ? 'danger' : 'happy'} detail={happiness >= 70 ? 'Citizens are content' : happiness >= 45 ? 'Needs attention' : 'Unhappy citizens'} />
        <Metric label="POWER" value={`${metrics.powerSupply.toLocaleString()}`} icon="ϟ" detail={`${metrics.powerDemand.toLocaleString()} demand`} bar={metrics.powerDemand / Math.max(1, metrics.powerSupply)} tone="power" />
        <Metric label="WATER" value={`${metrics.waterSupply.toLocaleString()}`} icon="◉" detail={`${metrics.waterDemand.toLocaleString()} demand`} bar={metrics.waterDemand / Math.max(1, metrics.waterSupply)} tone="water" />
      </section>

      <main className="game-layout" id="city-game" tabIndex={-1}>
        <aside className="left-rail glass-panel" aria-label="City office navigation">
          <div className="rail-heading">CITY OFFICE</div>
          <button className={`rail-button ${activePanel === 'build' ? 'active' : ''}`} type="button" aria-pressed={activePanel === 'build'} onClick={() => setActivePanel('build')}><span>▦</span><b>Build</b><small>Construct</small></button>
          <button className={`rail-button ${activePanel === 'overview' ? 'active' : ''}`} type="button" aria-pressed={activePanel === 'overview'} onClick={() => setActivePanel('overview')}><span>◫</span><b>Overview</b><small>City report</small></button>
          <button className={`rail-button ${activePanel === 'budget' ? 'active' : ''}`} type="button" aria-pressed={activePanel === 'budget'} onClick={() => setActivePanel('budget')}><span>◈</span><b>Budget</b><small>Income & tax</small></button>
          <button className={`rail-button ${activePanel === 'services' ? 'active' : ''}`} type="button" aria-pressed={activePanel === 'services'} onClick={() => setActivePanel('services')}><span>✚</span><b>Services</b><small>City needs</small></button>
          <button className={`rail-button ${activePanel === 'goals' ? 'active' : ''}`} type="button" aria-pressed={activePanel === 'goals'} onClick={() => setActivePanel('goals')}><span>⚑</span><b>Milestones</b><small>City goals</small></button>
          <div className="rail-bottom"><span className="online-dot" /> SIMULATION LIVE</div>
        </aside>

        <section className="side-panel glass-panel" aria-label={`${activePanel[0].toUpperCase()}${activePanel.slice(1)} panel`}>
          {activePanel === 'build' && <>
            <div className="panel-heading"><div><span className="eyebrow">CITY DEVELOPMENT</span><h2>Build menu</h2></div><span className="count-pill">{metrics.buildings} BUILT</span></div>
            <div className="tool-row" role="group" aria-label="Construction tools">
              <button className={`tool-chip ${activeTool === 'inspect' ? 'selected' : ''}`} type="button" aria-pressed={activeTool === 'inspect'} onClick={() => setActiveTool('inspect')}>⌖ Inspect</button>
              <button className={`tool-chip ${activeTool === 'bulldoze' ? 'selected danger-tool' : ''}`} type="button" aria-pressed={activeTool === 'bulldoze'} onClick={() => { setActiveTool('bulldoze'); setSelectedId(null); }}>⌫ Bulldoze</button>
            </div>
            <div className="category-tabs" role="group" aria-label="Building categories">
              {CATEGORY_ORDER.map((cat) => <button key={cat} type="button" aria-pressed={activeCategory === cat} className={activeCategory === cat ? 'active' : ''} onClick={() => setActiveCategory(cat)}>{cat}</button>)}
            </div>
            <div className="building-list">
              {buildable.map((def) => {
                const locked = def.unlock > population;
                return <button key={def.id} className={`building-card ${activeTool === def.id ? 'chosen' : ''} ${locked ? 'locked' : ''}`} aria-label={`${def.name}${locked ? `, unlocks at ${def.unlock} residents` : `, costs ${money(def.cost)}`}`} onClick={() => chooseBuild(def.id)}>
                  <span className="building-icon" style={{ '--building-color': def.color }}>{def.icon}</span>
                  <span className="building-copy"><b>{def.name}</b><small>{def.description}</small><em>{locked ? `Unlock at ${def.unlock} residents` : `${money(def.cost)} · ${money(def.upkeep)}/day upkeep`}</em></span>
                  <span className="card-plus">{locked ? '⌑' : activeTool === def.id ? '●' : '+'}</span>
                </button>;
              })}
            </div>
            <div className="panel-footnote">TIP · Place buildings beside a road to connect them to your city.</div>
          </>}

          {activePanel === 'overview' && <>
            <div className="panel-heading"><div><span className="eyebrow">MAYOR'S DESK</span><h2>City overview</h2></div><span className="count-pill">DAY {day}</span></div>
            <div className="overview-hero"><span>YOUR CITY AT A GLANCE</span><strong>{population.toLocaleString()}</strong><small>residents call {cityName} home</small></div>
            <div className="report-grid">
              <Report label="Buildings" value={metrics.buildings} icon="▦" />
              <Report label="Road tiles" value={metrics.roadCount} icon="━" />
              <Report label="Available homes" value={Math.max(0, metrics.housing - population)} icon="⌂" />
              <Report label="Local jobs" value={metrics.jobs} icon="▣" />
            </div>
            <div className="section-label">CITY WELLBEING</div>
            <ProgressLine label="Happiness" value={happiness} color="mint" />
            <ProgressLine label="Power capacity" value={Math.min(100, Math.round(metrics.powerSupply / Math.max(1, metrics.powerDemand) * 55))} color="gold" />
            <ProgressLine label="Water capacity" value={Math.min(100, Math.round(metrics.waterSupply / Math.max(1, metrics.waterDemand) * 55))} color="blue" />
            <div className="info-note">Keep homes, workplaces and public services connected. A growing city needs more than buildings.</div>
          </>}

          {activePanel === 'budget' && <>
            <div className="panel-heading"><div><span className="eyebrow">CITY TREASURY</span><h2>Budget & taxes</h2></div><span className="count-pill">DAILY</span></div>
            <div className="budget-total"><small>AVAILABLE TREASURY</small><strong>{money(funds)}</strong><span className={metrics.net >= 0 ? 'positive' : 'negative'}>{metrics.net >= 0 ? '+' : '−'}{money(Math.abs(metrics.net))} net per day</span></div>
            <div className="budget-row"><span><i className="income-dot"/> Estimated income</span><b className="positive">+{money(metrics.dailyIncome)}</b></div>
            <div className="budget-row"><span><i className="expense-dot"/> Operating expenses</span><b className="negative">−{money(metrics.dailyExpenses)}</b></div>
            <div className="budget-divider" />
            <div className="tax-control"><div><b id="tax-rate-label">Resident tax rate</b><strong>{taxRate}%</strong></div><input type="range" min="3" max="18" value={taxRate} aria-labelledby="tax-rate-label" aria-valuetext={`${taxRate} percent`} onChange={(e) => setTaxRate(clamp(Number(e.target.value), 3, 18))}/><div className="range-labels"><span>3% · Low</span><span>18% · High</span></div><p>Higher taxes increase city revenue but can reduce citizen happiness.</p></div>
            <div className="info-note">Daily figures are estimates. More residents and active businesses create a stronger tax base.</div>
          </>}

          {activePanel === 'services' && <>
            <div className="panel-heading"><div><span className="eyebrow">PUBLIC INFRASTRUCTURE</span><h2>City services</h2></div><span className="count-pill">LIVE</span></div>
            <ServiceRow icon="ϟ" title="Electricity" subtitle={`${metrics.powerDemand} / ${metrics.powerSupply} units used`} value={metrics.powerDemand / metrics.powerSupply} color="gold" />
            <ServiceRow icon="◉" title="Clean water" subtitle={`${metrics.waterDemand} / ${metrics.waterSupply} units used`} value={metrics.waterDemand / metrics.waterSupply} color="blue" />
            <ServiceRow icon="✚" title="Healthcare" subtitle={metrics.health ? `${metrics.health} clinic(s) operating` : 'No clinic built yet'} value={Math.min(1, metrics.health / 2)} color="red" />
            <ServiceRow icon="▤" title="Education" subtitle={metrics.education ? `${metrics.education} school(s) operating` : 'No school built yet'} value={Math.min(1, metrics.education / 2)} color="violet" />
            <ServiceRow icon="★" title="Public safety" subtitle={metrics.safety ? `${metrics.safety} safety building(s)` : 'No dedicated safety services'} value={Math.min(1, metrics.safety / 2)} color="mint" />
            <ServiceRow icon="♣" title="Green space" subtitle={`${metrics.parks} park(s) · ${metrics.pollution} pollution`} value={Math.max(0, 1 - metrics.pollution / 30) * Math.min(1, metrics.parks / 3)} color="green" />
            <div className="info-note">Service buildings improve city wellbeing. Utilities must have enough capacity to support residents and businesses.</div>
          </>}

          {activePanel === 'goals' && <>
            <div className="panel-heading"><div><span className="eyebrow">CITY DEVELOPMENT PLAN</span><h2>Milestones</h2></div><span className="count-pill">{progressGoals.filter((g) => g.done).length}/{progressGoals.length} DONE</span></div>
            <div className="milestone-intro">A few goals will help you build a balanced city. Complete them in any order.</div>
            {progressGoals.map((goal, index) => <div className={`goal-card ${goal.done ? 'complete' : ''}`} key={goal.title}><div className="goal-icon">{goal.done ? '✓' : String(index + 1).padStart(2, '0')}</div><div className="goal-copy"><b>{goal.title}</b><small>{goal.detail}</small><div className="goal-track"><span style={{ width: `${Math.min(100, (goal.progress / goal.total) * 100)}%` }}/></div></div><span className="goal-count">{Math.min(goal.progress, goal.total)}/{goal.total}</span></div>)}
            <div className="info-note">Milestones are guidance, not restrictions. Build your city your way.</div>
          </>}
        </section>

        <div className="world-controls">
          <div className="world-label"><span className="world-pulse"/><div><b>LIVE CITY VIEW</b><small>DRAG TO ROTATE · SCROLL TO ZOOM</small></div></div>
          <div className="map-coordinates">GRID 22 × 22 <span>•</span> {metrics.buildings} STRUCTURES</div>
          <div className="zoom-hint">RIGHT-DRAG TO PAN <span>·</span> LEFT-CLICK TO BUILD</div>
        </div>

        {hoverCell && activeTool !== 'inspect' && activeTool !== 'bulldoze' && <div className="placement-hint" style={{ left: '50%', top: 'calc(100% - 118px)' }}><b>{selectedBuildDef?.name || 'Build'}</b> · {money(selectedBuildDef?.cost || 0)} <span>Click a tile to place</span></div>}

        {selectedItem && selectedDef && <div className="selected-card glass-panel">
          <button className="close-card" type="button" aria-label="Close building details" onClick={() => setSelectedId(null)}>×</button>
          <div className="selected-top"><span className="building-icon large" style={{ '--building-color': selectedDef.color }}>{selectedDef.icon}</span><div><span className="eyebrow">SELECTED STRUCTURE</span><h3>{selectedDef.name}</h3><small>LEVEL {selectedItem.level || 1} · TILE {selectedItem.col + 1}, {selectedItem.row + 1}</small></div></div>
          <p>{selectedDef.description}</p>
          <div className="selected-stats"><span>Daily upkeep <b>{money(selectedDef.upkeep || 0)}</b></span>{selectedDef.capacity ? <span>Housing <b>{selectedDef.capacity * (selectedItem.level || 1)}</b></span> : null}{selectedDef.jobs ? <span>Jobs <b>{selectedDef.jobs * (selectedItem.level || 1)}</b></span> : null}</div>
          {selectedItem.type !== 'road' && selectedItem.type !== 'cityhall' && ((selectedItem.level || 1) < 5
            ? <button className="upgrade-button" onClick={upgradeSelected}>↗ UPGRADE BUILDING <span>{money(Math.round(selectedDef.cost * (0.7 + (selectedItem.level || 1) * 0.5)))}</span></button>
            : <button className="upgrade-button" disabled>✓ MAXIMUM LEVEL <span>LVL 5</span></button>)}
          <button className="demolish-link" onClick={() => setActiveTool('bulldoze')}>⌫ Select bulldoze tool</button>
        </div>}

        <div className="time-controls glass-panel" role="group" aria-label="Simulation speed">
          <span className="time-title">SIMULATION</span>
          <button type="button" className={speed === 0 ? 'active' : ''} aria-pressed={speed === 0} aria-label="Pause simulation" onClick={() => setSpeed(0)} title="Pause">Ⅱ</button>
          <button type="button" className={speed === 1 ? 'active' : ''} aria-pressed={speed === 1} aria-label="Run simulation at normal speed" onClick={() => setSpeed(1)} title="Normal speed">▶</button>
          <button type="button" className={speed === 2 ? 'active' : ''} aria-pressed={speed === 2} aria-label="Run simulation at 2 times speed" onClick={() => setSpeed(2)} title="2x speed">▶▶</button>
          <button type="button" className={speed === 3 ? 'active' : ''} aria-pressed={speed === 3} aria-label="Run simulation at 3 times speed" onClick={() => setSpeed(3)} title="3x speed">▶▶▶</button>
        </div>
      </main>

      <footer className="bottom-bar"><span><i className="online-dot"/> WORLD RUNNING</span><span>MINI CITY SIMULATION <b>1.0</b></span><span>LAST SAVE · {formatSaved}</span></footer>

      {toast && <div className="toast" role="status" aria-live="polite"><span aria-hidden="true">✦</span>{toast}</div>}

      {showGuide && <div className="modal-backdrop"><div className="welcome-modal glass-panel" role="dialog" aria-modal="true" aria-labelledby="welcome-title"><div className="welcome-symbol" aria-hidden="true">⌂</div><span className="eyebrow">YOUR MAYORAL TERM BEGINS</span><h1 id="welcome-title">Build a city<br/><em>worth living in.</em></h1><p>Start with a few homes, connect them with roads, and grow a thriving community. Every choice has a cost — and a consequence.</p><div className="guide-steps"><div><b>01</b><span>Choose a building in the left menu.</span></div><div><b>02</b><span>Click an empty tile beside a road.</span></div><div><b>03</b><span>Watch residents arrive and your city evolve.</span></div></div><button type="button" className="primary-wide" onClick={() => setShowGuide(false)}>ENTER YOUR CITY <span aria-hidden="true">→</span></button><small>TIP: Use the mouse wheel to zoom and drag to rotate the city.</small></div></div>}

      {event && <div className="event-toast glass-panel" role="dialog" aria-modal="false" aria-labelledby="event-title"><div className="event-icon" aria-hidden="true">✦</div><div className="event-copy"><span className="eyebrow">CITY HALL · PUBLIC NOTICE</span><h3 id="event-title">{event.title}</h3><p>{event.body}</p><div className="event-actions"><button type="button" onClick={() => handleEvent(true)}>{event.choiceA}</button><button type="button" className="secondary-event" onClick={() => handleEvent(false)}>{event.choiceB}</button></div></div><button type="button" className="event-close" aria-label="Dismiss city proposal" onClick={() => setEvent(null)}>×</button></div>}

      {confirmReset && <div className="modal-backdrop"><div className="confirm-modal glass-panel" role="alertdialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-description"><span className="eyebrow">START OVER</span><h2 id="reset-title">Create a new city?</h2><p id="reset-description">Your current city will be replaced in the game. Save first if you want to keep it.</p><div><button type="button" className="secondary-event" onClick={() => setConfirmReset(false)}>Cancel</button><button type="button" className="danger-button" onClick={resetGame}>Create new city</button></div></div></div>}
    </div>
  );
}

function Metric({ label, value, icon, tone = '', detail, bar }) {
  return <div className="metric"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-copy"><small>{label}</small><strong>{value}</strong><span>{detail}</span>{bar !== undefined && <div className="metric-bar"><i style={{ width: `${Math.min(100, bar * 100)}%` }}/></div>}</div></div>;
}
function Report({ label, value, icon }) { return <div className="report-tile"><span>{icon}</span><b>{value}</b><small>{label}</small></div>; }
function ProgressLine({ label, value, color }) { return <div className="progress-line"><div><span>{label}</span><b>{value}%</b></div><i className={`progress-track ${color}`}><em style={{ width: `${value}%` }}/></i></div>; }
function ServiceRow({ icon, title, subtitle, value, color }) { const percent = Math.round(clamp(value, 0, 1) * 100); return <div className="service-row"><span className={`service-icon ${color}`}>{icon}</span><div className="service-content"><div><b>{title}</b><strong>{percent}%</strong></div><small>{subtitle}</small><i className="service-track"><em className={color} style={{ width: `${percent}%` }}/></i></div></div>; }
