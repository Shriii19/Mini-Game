# Mini City — Build Your World

A browser-based 3D city-building simulation built with React, Vite and Three.js. This is the first playable release: it includes a 22 × 22 buildable map, isometric 3D camera controls, procedural low-poly buildings, road access, a working city economy, population growth, utilities, public services, milestones, random city events, upgrades, bulldozing, day/night lighting, and local save/load.

## Requirements

- Node.js 20.19+ or 22.12+ (recommended)
- npm 10+
- A modern desktop browser with WebGL enabled (Chrome or Edge recommended)

## Run the game

1. Extract the ZIP file.
2. Open the extracted `mini-city-build-your-world` folder in VS Code or a terminal.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open the local URL printed in the terminal. Usually it is:

   ```text
   http://localhost:5173
   ```

Keep the terminal running while playing. Press `Ctrl + C` in the terminal to stop the server.

## Build a production version

```bash
npm run build
npm run preview
```

## Run automated checks

```bash
npm test
npm run build
npm run check
```

Vite writes the production site to the `dist/` folder. You can deploy that folder to a static hosting provider such as Vercel, Netlify or Cloudflare Pages.

### Deployment

Run `npm run deploy:check` before publishing. The repository includes Vercel and Netlify configuration for the `dist/` output.

For Vercel, import the repository and keep the detected Vite build settings. `vercel.json` supplies the build and SPA routing configuration.

For Netlify, import the repository and use the included `netlify.toml` defaults for the build command and `dist/` publish directory.

For another static host, upload `dist/` and configure all application routes to return `index.html`.

## How to play

- **Build menu:** Choose a building category, then click a building card.
- **Place a building:** Click an empty tile in the 3D world. Most buildings must be next to a road. Roads can be placed next to existing roads.
- **Inspect:** Select the arrow/crosshair tool, then click a structure to see its details. Some buildings can be upgraded.
- **Bulldoze:** Select Bulldoze, then click a structure to remove it. You receive a partial refund. City Hall cannot be removed.
- **Camera:** Left-drag to orbit, right-drag to pan, and use the mouse wheel to zoom.
- **Simulation speed:** Pause or run at 1×, 2× or 3× using the controls in the game view.
- **Save:** Click `SAVE CITY`. The game stores the save in the current browser on the current device. Use the load icon to restore it.
- **Rename:** Click the city name in the top bar.

## Game systems in this release

- **Construction:** City hall, roads, homes, apartments, city towers, shops, market halls, offices, workshops, schools, clinics, police and fire stations, parks, sports arenas, power stations, solar farms, water towers and recycling centres.
- **Economy:** Funds, construction costs, daily taxes, business revenue, building upkeep and tax-rate adjustment.
- **Population:** Residential capacity and gradual resident growth.
- **Utilities:** Electricity and water supply/demand calculations.
- **Wellbeing:** Happiness, green space, pollution, healthcare, education and safety indicators.
- **Progression:** Population-based building unlocks and milestone goals.
- **Events:** Periodic city proposals with budget and happiness consequences.
- **Visuals:** Procedural low-poly 3D structures, shadows, trees, animated traffic on suitable straight roads, and a day/night lighting cycle.

## Project structure

```text
mini-city-build-your-world/
├── index.html
├── package.json
├── README.md
├── public/
└── src/
    ├── App.jsx              # Game UI, city state and simulation rules
    ├── main.jsx             # React entry point
    ├── styles.css           # Game interface styling
    └── game/
        ├── catalog.js       # Building data, costs and unlocks
        └── CityScene.js     # Three.js world, buildings, camera and interaction
```

## Current scope and limitations

This is a substantial playable foundation, not yet a commercial-scale city simulator. Citizens are represented through aggregate population and growth numbers rather than individual pathfinding agents. Traffic is currently a visual simulation on a suitable straight road; advanced route finding, zoning, save slots/cloud sync, multiplayer, detailed disaster simulation, audio, and mobile touch controls are future expansion work.

The game does not require an API key, external database, or paid asset pack. Building models are generated from Three.js geometry at runtime.

## Additional usage notes

- Browser compatibility: use a current version of Chrome or Edge for the recommended WebGL experience.
- Hardware acceleration: enable WebGL and hardware acceleration in the browser if the 3D scene fails to render.
- Dependency setup: the first `npm install` requires internet access so npm can download React, Vite, Three.js and their dependencies.
- Save availability: cities are saved locally in browser storage and are not synchronized across browsers or devices.
- City naming: rename the city at any time by selecting its name in the top bar.
- Simulation pause: use the simulation controls to stop time while planning construction or reviewing city conditions.
- Road planning: extend the street network with roads placed next to existing roads.
- Tax strategy: adjust the tax rate carefully because it affects both city revenue and resident happiness.
- Utility planning: monitor electricity and water capacity before expanding residential or commercial areas.
- Public services: build schools, clinics, parks and safety stations to support population wellbeing.
- Milestone planning: reach population and service goals to unlock additional building options.
- Event decisions: review each city event's budget and happiness effects before accepting or declining it.
- Upgrade planning: inspect eligible structures to determine whether an upgrade will benefit the current city budget.
- Bulldoze planning: reserve funds when removing structures because the tool returns only a partial construction refund.
- Troubleshooting: if the game does not start, verify that Node.js is installed and that `npm install` completed successfully.
