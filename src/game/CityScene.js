import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getBuilding } from './catalog.js';

const GRID = 22;
const CELL = 2.2;
const OFFSET = ((GRID - 1) * CELL) / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mat = (color, roughness = 0.82, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

function seeded(seed) {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

export class CityScene {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.items = [];
    this.selected = null;
    this.tool = 'inspect';
    this.hoverCell = null;
    this.hoverKey = '';
    this.placedGroup = new THREE.Group();
    this.trafficGroup = new THREE.Group();
    this.staticGroup = new THREE.Group();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#b8d2d5');
    this.scene.fog = new THREE.Fog('#b8d2d5', 54, 118);

    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 260);
    this.camera.position.set(34, 39, 37);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    const hemi = new THREE.HemisphereLight('#eaf8ff', '#738764', 2.1);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight('#fff4db', 2.7);
    this.sun.position.set(-28, 48, 24);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -36;
    this.sun.shadow.camera.right = 36;
    this.sun.shadow.camera.top = 36;
    this.sun.shadow.camera.bottom = -36;
    this.sun.shadow.bias = -0.00015;
    this.scene.add(this.sun);

    this.scene.add(this.staticGroup, this.placedGroup, this.trafficGroup);
    this.makeTerrain();
    this.makeBackdrop();
    this.makeSelectionMarkers();

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 17;
    this.controls.maxDistance = 92;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = Math.PI * 0.18;
    this.controls.screenSpacePanning = false;
    this.controls.update();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.pointerDown = null;
    this.disposed = false;
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.dayProgress = 0.36;
    this.dayColor = new THREE.Color('#b8d2d5');
    this.nightColor = new THREE.Color('#182b46');
    this.lastSignature = '';

    this.onPointerDown = (event) => { this.pointerDown = { x: event.clientX, y: event.clientY, button: event.button }; };
    this.onPointerUp = (event) => {
      if (!this.pointerDown || this.pointerDown.button !== 0) return;
      const moved = Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y);
      this.pointerDown = null;
      if (moved > 6) return;
      const cell = this.pointerToCell(event);
      if (cell && this.callbacks.onCellClick) this.callbacks.onCellClick(cell);
    };
    this.onPointerMove = (event) => {
      const cell = this.pointerToCell(event);
      const key = cell ? `${cell.col}:${cell.row}` : '';
      if (key === this.hoverKey) return;
      this.hoverKey = key;
      this.hoverCell = cell;
      this.updateMarkers();
      if (this.callbacks.onHover) this.callbacks.onHover(cell);
    };
    this.onContextMenu = (event) => event.preventDefault();
    this.onResize = () => {
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('resize', this.onResize);
    this.animate();
  }

  toWorld(col, row) { return { x: col * CELL - OFFSET, z: row * CELL - OFFSET }; }

  pointerToCell(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const point = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, point)) return null;
    const col = Math.round((point.x + OFFSET) / CELL);
    const row = Math.round((point.z + OFFSET) / CELL);
    if (col < 0 || row < 0 || col >= GRID || row >= GRID) return null;
    const world = this.toWorld(col, row);
    return { col, row, x: world.x, z: world.z };
  }

  makeTerrain() {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), mat('#91ae7d'));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.09;
    ground.receiveShadow = true;
    this.staticGroup.add(ground);

    const playable = new THREE.Mesh(new THREE.PlaneGeometry(GRID * CELL, GRID * CELL), mat('#a7c18d'));
    playable.rotation.x = -Math.PI / 2;
    playable.position.y = -0.025;
    playable.receiveShadow = true;
    this.staticGroup.add(playable);

    const gridPositions = [];
    const half = (GRID * CELL) / 2;
    for (let i = 0; i <= GRID; i += 1) {
      const p = -half + i * CELL;
      gridPositions.push(-half, 0.012, p, half, 0.012, p);
      gridPositions.push(p, 0.012, -half, p, 0.012, half);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPositions, 3));
    this.gridLines = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: '#d7e3c9', transparent: true, opacity: 0.42 }));

    const border = new THREE.Mesh(new THREE.BoxGeometry(GRID * CELL + 0.4, 0.22, GRID * CELL + 0.4), mat('#7c9b6c'));
    border.position.y = -0.19;
    border.receiveShadow = true;
    this.staticGroup.add(border);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(GRID * CELL, 0.2, GRID * CELL), mat('#a7c18d'));
    pad.position.y = -0.13;
    pad.receiveShadow = true;
    this.staticGroup.add(pad);
    this.staticGroup.add(this.gridLines);
  }

  makeBackdrop() {
    const rand = seeded(41);
    const trunkMat = mat('#81664b');
    const leaves = [mat('#6d9a65'), mat('#78a96d'), mat('#5d895e')];
    const hillMat = mat('#8aa77a');
    for (let i = 0; i < 26; i += 1) {
      const side = i % 4;
      const along = (rand() - 0.5) * 60;
      const x = side === 0 ? -31 : side === 1 ? 31 : along;
      const z = side === 2 ? -31 : side === 3 ? 31 : along;
      const height = 2.4 + rand() * 2.5;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, height * 0.54, 5), trunkMat);
      trunk.position.y = height * 0.27;
      trunk.castShadow = true;
      tree.add(trunk);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.78 + rand() * 0.35, 1), leaves[Math.floor(rand() * leaves.length)]);
      crown.position.y = height * 0.66;
      crown.castShadow = true;
      tree.add(crown);
      tree.position.set(x, 0, z);
      this.staticGroup.add(tree);
    }

    for (let i = 0; i < 7; i += 1) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), hillMat);
      hill.scale.set(5 + rand() * 5, 1.8 + rand() * 2, 5 + rand() * 5);
      const angle = (i / 7) * Math.PI * 2;
      hill.position.set(Math.cos(angle) * 42, -1.2, Math.sin(angle) * 42);
      this.staticGroup.add(hill);
    }
  }

  makeSelectionMarkers() {
    const markerGeo = new THREE.BoxGeometry(CELL * 0.96, 0.04, CELL * 0.96);
    this.hoverMarker = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({ color: '#e6f28a', transparent: true, opacity: 0.5, depthWrite: false }));
    this.hoverMarker.position.y = 0.08;
    this.hoverMarker.visible = false;
    this.scene.add(this.hoverMarker);
    const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(CELL * 0.98, 0.08, CELL * 0.98));
    this.selectedMarker = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: '#e8f19a', linewidth: 2 }));
    this.selectedMarker.position.y = 0.12;
    this.selectedMarker.visible = false;
    this.scene.add(this.selectedMarker);
  }

  setTool(tool) { this.tool = tool || 'inspect'; this.updateMarkers(); }

  setClock(progress) {
    this.dayProgress = progress;
    const daylight = Math.max(0, Math.sin((progress * Math.PI * 2) - Math.PI / 2));
    this.sun.intensity = 0.42 + daylight * 2.35;
    this.sun.position.set(-28 + progress * 18, 20 + daylight * 30, 24);
    const mix = clamp(1 - daylight, 0, 0.82);
    this.scene.background.copy(this.dayColor).lerp(this.nightColor, mix);
    this.scene.fog.color.copy(this.scene.background);
  }

  setCity(items, selectedId = null) {
    this.items = items;
    this.selected = selectedId;
    const signature = items.map((v) => `${v.id}:${v.type}:${v.col}:${v.row}:${v.level || 1}`).join('|');
    if (signature !== this.lastSignature) {
      this.lastSignature = signature;
      this.rebuildPlaced();
    }
    this.updateMarkers();
  }

  updateMarkers() {
    if (this.hoverCell) {
      this.hoverMarker.position.set(this.hoverCell.x, 0.07, this.hoverCell.z);
      this.hoverMarker.material.color.set(this.tool === 'bulldoze' ? '#ec8b7b' : '#e6f28a');
      this.hoverMarker.visible = this.tool !== 'inspect';
    } else {
      this.hoverMarker.visible = false;
    }
    const selected = this.items.find((item) => item.id === this.selected);
    if (selected) {
      const world = this.toWorld(selected.col, selected.row);
      this.selectedMarker.position.set(world.x, 0.14, world.z);
      this.selectedMarker.visible = true;
    } else this.selectedMarker.visible = false;
  }

  addBox(group, x, y, z, w, h, d, material, cast = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  addWindows(group, x, y, z, floors, width = 0.92, depth = 0.08, color = '#a9d3d8') {
    const windowMat = mat(color, 0.32, { metalness: 0.12 });
    for (let f = 0; f < floors; f += 1) {
      for (let c = 0; c < 2; c += 1) {
        const wx = x + (c === 0 ? -0.33 : 0.33);
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.23, depth), windowMat);
        win.position.set(wx, y + 0.62 + f * 0.48, z - width * 0.5 - 0.01);
        group.add(win);
      }
    }
  }

  createTree(group, x, z, scale = 1) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.12 * scale, 0.6 * scale, 5), mat('#806348'));
    trunk.position.set(x, 0.3 * scale, z);
    trunk.castShadow = true;
    group.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.43 * scale, 1), mat('#4e8c5a'));
    crown.position.set(x, 0.78 * scale, z);
    crown.castShadow = true;
    group.add(crown);
  }

  createStructure(item) {
    const def = getBuilding(item.type);
    const group = new THREE.Group();
    const { x, z } = this.toWorld(item.col, item.row);
    group.position.set(x, 0, z);
    const base = mat('#d9d4c6');
    const wall = mat(def?.color || '#d7a77e');
    const roof = mat('#6d7880');
    const glass = mat('#8ebcc6', 0.28, { metalness: 0.15 });
    const accent = mat(item.type === 'hospital' || item.type === 'clinic' ? '#d95758' : item.type === 'police' ? '#31558a' : item.type === 'fire' ? '#cb5548' : '#d7e5d4');
    const lvl = item.level || 1;
    this.addBox(group, 0, 0.04, 0, 1.88, 0.16, 1.88, base, false);

    if (item.type === 'road') {
      this.addBox(group, 0, 0.13, 0, CELL * 0.98, 0.18, CELL * 0.98, mat('#414a53'), false);
      const stripeMat = mat('#d7c78b', 0.9, { emissive: '#5c5538', emissiveIntensity: 0.1 });
      this.addBox(group, 0, 0.315, 0, 0.07, 0.015, 0.72, stripeMat, false);
      for (let i = -1; i <= 1; i += 1) {
        this.addBox(group, i * 0.48, 0.315, -0.88, 0.18, 0.018, 0.1, mat('#d8d9d2'), false);
      }
      return group;
    }

    if (item.type === 'house') {
      this.addBox(group, 0, 0.2, 0, 1.22, 1.12 * lvl, 1.18, wall);
      this.addBox(group, 0, 1.4 * lvl, 0, 1.36, 0.13, 1.32, roof);
      const roofShape = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.88, 4), mat('#a65f4f'));
      roofShape.rotation.y = Math.PI / 4;
      roofShape.position.set(0, 1.92 * lvl, 0);
      roofShape.castShadow = true;
      group.add(roofShape);
      this.addBox(group, 0, 0.2, -0.61, 0.24, 0.56, 0.035, mat('#6d594b'));
      this.addBox(group, -0.37, 0.68, -0.61, 0.25, 0.26, 0.035, glass, false);
      this.addBox(group, 0.37, 0.68, -0.61, 0.25, 0.26, 0.035, glass, false);
    } else if (['apartment', 'tower', 'office'].includes(item.type)) {
      const floors = item.type === 'tower' ? 8 + lvl : item.type === 'office' ? 6 + lvl : 4 + lvl;
      const h = floors * 0.43;
      this.addBox(group, 0, 0.18, 0, 1.35, h, 1.35, wall);
      this.addBox(group, 0, 0.18 + h, 0, 1.48, 0.16, 1.48, roof);
      for (let f = 0; f < floors; f += 1) {
        for (let c = -1; c <= 1; c += 1) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.035), glass);
          win.position.set(c * 0.38, 0.48 + f * 0.43, -0.69);
          group.add(win);
        }
      }
      if (item.type === 'office') this.addBox(group, 0, h + 0.26, 0, 0.45, 0.24, 0.45, mat('#597d8c'));
    } else if (item.type === 'shop' || item.type === 'market') {
      this.addBox(group, 0, 0.2, 0, item.type === 'market' ? 1.65 : 1.4, 1.1, 1.3, wall);
      this.addBox(group, 0, 1.32, 0, 1.72, 0.12, 1.38, roof);
      this.addBox(group, 0, 0.45, -0.67, 0.78, 0.5, 0.04, glass, false);
      this.addBox(group, 0, 0.84, -0.72, 1.5, 0.12, 0.15, accent, false);
      this.addBox(group, -0.52, 0.22, -0.69, 0.18, 0.42, 0.04, mat('#654d3d'));
    } else if (item.type === 'factory' || item.type === 'recycling') {
      this.addBox(group, 0, 0.2, 0, 1.52, 1.05, 1.45, wall);
      this.addBox(group, 0, 1.28, 0, 1.62, 0.14, 1.52, roof);
      this.addBox(group, 0.48, 1.3, -0.38, 0.24, 1.45, 0.24, mat('#838c8d'));
      this.addBox(group, -0.38, 0.25, -0.75, 0.38, 0.55, 0.04, glass, false);
      this.addBox(group, 0, 0.45, 0.28, 0.3, 0.14, 0.3, accent, false);
    } else if (item.type === 'school') {
      this.addBox(group, 0, 0.2, 0, 1.68, 1.06, 1.42, wall);
      this.addBox(group, 0, 1.29, 0, 1.8, 0.15, 1.55, roof);
      this.addBox(group, 0, 0.22, -0.73, 0.42, 0.68, 0.05, accent, false);
      for (let c = -1; c <= 1; c += 1) this.addBox(group, c * 0.42, 0.72, -0.75, 0.2, 0.26, 0.04, glass, false);
    } else if (item.type === 'clinic' || item.type === 'police' || item.type === 'fire') {
      this.addBox(group, 0, 0.2, 0, 1.54, 1.22, 1.45, wall);
      this.addBox(group, 0, 1.44, 0, 1.72, 0.16, 1.62, roof);
      this.addBox(group, 0, 0.78, -0.75, 0.36, 0.34, 0.05, accent, false);
      if (item.type === 'clinic') {
        this.addBox(group, 0, 0.79, -0.79, 0.1, 0.25, 0.02, mat('#ffffff'), false);
        this.addBox(group, 0, 0.86, -0.79, 0.25, 0.1, 0.02, mat('#ffffff'), false);
      }
      this.addBox(group, -0.45, 0.43, -0.75, 0.25, 0.28, 0.04, glass, false);
      this.addBox(group, 0.45, 0.43, -0.75, 0.25, 0.28, 0.04, glass, false);
    } else if (item.type === 'park') {
      const grass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 1.7), mat('#6db875'));
      grass.position.y = 0.2;
      grass.receiveShadow = true;
      group.add(grass);
      const path = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 1.72), mat('#d6c7a6'));
      path.position.y = 0.27;
      group.add(path);
      this.createTree(group, -0.55, -0.45, 0.9);
      this.createTree(group, 0.53, 0.44, 0.8);
      this.addBox(group, 0.35, 0.27, -0.45, 0.48, 0.08, 0.12, mat('#805c42'));
    } else if (item.type === 'stadium') {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.72, 0.65, 12, 1, true), mat('#d5a16f', 0.9, { side: THREE.DoubleSide }));
      bowl.position.y = 0.62;
      group.add(bowl);
      this.addBox(group, 0, 0.3, 0, 1.48, 0.12, 1.48, mat('#6c9b68'));
      const field = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), mat('#6ebc78'));
      field.rotation.x = -Math.PI / 2;
      field.position.y = 0.78;
      group.add(field);
    } else if (item.type === 'power' || item.type === 'solar') {
      this.addBox(group, 0, 0.2, 0, 1.45, 0.82, 1.34, wall);
      this.addBox(group, 0, 1.05, 0, 1.54, 0.12, 1.44, roof);
      if (item.type === 'power') {
        this.addBox(group, 0.38, 1.1, -0.35, 0.3, 1.7, 0.3, mat('#77848a'));
        this.addBox(group, 0.38, 1.98, -0.35, 0.42, 0.09, 0.42, mat('#d9a46c'));
      } else {
        for (let i = -1; i <= 1; i += 1) {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.76), mat('#3c6680', 0.25, { metalness: 0.3 }));
          panel.position.set(i * 0.5, 0.56, -0.05);
          panel.rotation.x = -0.12;
          group.add(panel);
        }
      }
    } else if (item.type === 'water') {
      for (const [tx, tz] of [[-0.48, -0.45], [0.48, -0.45], [-0.48, 0.45], [0.48, 0.45]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.45, 6), mat('#798b91'));
        leg.position.set(tx, 0.92, tz);
        group.add(leg);
      }
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.75, 12), wall);
      tank.position.y = 1.85;
      tank.castShadow = true;
      group.add(tank);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.34, 12), roof);
      cap.position.y = 2.39;
      group.add(cap);
    } else {
      this.addBox(group, 0, 0.2, 0, 1.55, 1.16, 1.45, wall);
      this.addBox(group, 0, 1.4, 0, 1.72, 0.14, 1.62, roof);
    }

    if (item.level > 1 && item.type !== 'park' && item.type !== 'water') {
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.06), mat('#e7c96d'));
      badge.position.set(0.57, 1.18, -0.78);
      group.add(badge);
    }
    group.userData.itemId = item.id;
    return group;
  }

  rebuildPlaced() {
    while (this.placedGroup.children.length) {
      const child = this.placedGroup.children[0];
      this.placedGroup.remove(child);
      child.traverse((node) => {
        if (node.geometry && node.geometry !== undefined) node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
          else node.material.dispose();
        }
      });
    }
    const roads = this.items.filter((item) => item.type === 'road');
    for (const item of this.items) this.placedGroup.add(this.createStructure(item));
    this.rebuildTraffic(roads);
  }

  rebuildTraffic(roads) {
    this.trafficGroup.clear();
    const rows = new Map();
    for (const road of roads) {
      if (!rows.has(road.row)) rows.set(road.row, []);
      rows.get(road.row).push(road.col);
    }
    let suitable = null;
    for (const [row, cols] of rows) {
      const sorted = [...new Set(cols)].sort((a, b) => a - b);
      let runStart = sorted[0];
      let runEnd = sorted[0];
      let bestStart = runStart;
      let bestLength = 1;
      for (let i = 1; i < sorted.length; i += 1) {
        if (sorted[i] === runEnd + 1) runEnd = sorted[i];
        else {
          runStart = sorted[i];
          runEnd = sorted[i];
        }
        if (runEnd - runStart + 1 > bestLength) {
          bestStart = runStart;
          bestLength = runEnd - runStart + 1;
        }
      }
      if (bestLength >= 4 && (!suitable || bestLength > suitable.length)) {
        suitable = { row, min: bestStart, max: bestStart + bestLength - 1, length: bestLength };
      }
    }
    if (!suitable) { this.trafficPath = null; return; }
    const { row, min, max } = suitable;
    this.trafficPath = { row, min, max };
    const carColors = ['#d65c52', '#e8e4d3', '#4e718f', '#e5b65f'];
    for (let i = 0; i < 4; i += 1) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.26, 0.34), mat(carColors[i]));
      body.position.y = 0.33;
      body.castShadow = true;
      car.add(body);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), mat('#a8c9cf', 0.25));
      cabin.position.set(-0.03, 0.55, 0);
      car.add(cabin);
      car.userData.offset = i * 0.24;
      this.trafficGroup.add(car);
    }
  }

  animate() {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(() => this.animate());
    if (document.hidden) return;
    const delta = Math.min(this.clock.getDelta(), 0.04);
    this.elapsed += delta;
    this.setClock((this.elapsed / 42) % 1);
    this.controls.update();
    if (this.trafficPath && this.trafficGroup.children.length) {
      const { row, min, max } = this.trafficPath;
      const span = max - min + 1;
      for (const car of this.trafficGroup.children) {
        const t = ((this.elapsed * 0.2 + car.userData.offset) % 1) * (span - 1);
        const world = this.toWorld(min + t, row);
        car.position.set(world.x, 0.02, world.z - 0.45);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('resize', this.onResize);
    this.controls.dispose();
    this.scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
