/* Procedural Nyx GT electric coupe and showroom, built only from Three.js geometry (r128).
   Car axes: +X is the front, +Y is up, +Z is the car's right-hand side. */
(function () {
  'use strict';

  const Showroom = {};
  window.Showroom = Showroom;

  let renderer, scene, camera, container, clock, rig, fog, hemiLight, keyLight, cyanSpot, purpleSpot;
  let turntable, car, reflection, stageDeco, envGroup, arShadow, arGrid, arReticle, arScanRing, contactShadow, beamsGroup, ugLight, cabinLight;
  let glbRoot = null, cockpitRig = null;
  let spinNodes = [];
  let catalog = null;
  let autoRotate = true, turnLock = false, tTurn = 0, spinSpeed = 1;
  let xray = false, mode = 'vr', stereoVR = false, walkVR = false, gyroVR = false, beamsOn = false;
  let stereoCam = null;
  let xrHitTestSource = null, xrHitTestRequested = false;
  let arPlacementMode = false, arScanning = false, landAnim = 0;
  let themeIdx = 0;
  const walkKeys = {};
  const walkPos = new THREE.Vector3(3.6, 1.62, 3.6);
  const glbCache = {};
  let currentWheel = null;
  let currentVehicleId = null;
  let gltfLoader = null;
  let glbPaintMats = [];
  let glbWheelMats = [];
  let glbAllMats = [];
  let wingAngle = 0.1, wingTarget = 0.1;
  let currentView = 'threeQuarter';

  const VIEWS = {
    threeQuarter: { theta: 0.78, phi: 1.28, radius: 9.6, target: [0, 0.72, 0] },
    wheel: { theta: 0.35, phi: 1.42, radius: 3.3, target: [1.45, 0.42, 0.88] },
    rear: { theta: -2.05, phi: 1.24, radius: 5.2, target: [-1.8, 0.82, 0] }
  };
  const COCKPIT = { eye: new THREE.Vector3(-0.18, 1.04, 0.32), theta: Math.PI / 2, phi: Math.PI / 2 + 0.05 };
  const LIGHT_COLOURS = { cyan: 0x19e6ff, magenta: 0xff2bd6, amber: 0xffb000 };
  const WING_ANGLE = { ECO: 0.02, SPORT: 0.12, TRACK: 0.32 };

  const orbit = {
    theta: 0.78, phi: 1.28, radius: 9.6,
    tTheta: 0.78, tPhi: 1.28, tRadius: 9.6,
    target: new THREE.Vector3(0, 0.72, 0),
    tTarget: new THREE.Vector3(0, 0.72, 0),
    fpv: false
  };

  const mats = {};

  /* ---------- procedural textures ---------- */
  function carbonTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#0b0c0f';
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        const flip = ((x + y) / 8) % 2 === 0;
        g.fillStyle = flip ? '#1b1d24' : '#101216';
        g.fillRect(x, y, 8, 8);
        g.strokeStyle = flip ? '#282c36' : '#1b1d24';
        g.lineWidth = 1;
        g.beginPath();
        for (let i = 0; i < 8; i += 2) {
          if (flip) { g.moveTo(x + i, y); g.lineTo(x + i, y + 8); }
          else { g.moveTo(x, y + i); g.lineTo(x + 8, y + i); }
        }
        g.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 4);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function plateTexture(text) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#f2f4f7';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#0d3b8c';
    g.fillRect(0, 0, 34, 64);
    g.fillStyle = '#ffffff';
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'center';
    g.fillText('IND', 17, 46);
    g.fillStyle = '#11141a';
    g.font = 'bold 30px monospace';
    g.fillText(text || 'MH 01 AG 26', 145, 43);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function radialTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function makeMaterials() {
    mats.paint = new THREE.MeshPhysicalMaterial({
      color: 0xb9c2cf, metalness: 0.85, roughness: 0.28,
      clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.25
    });
    mats.carbon = new THREE.MeshStandardMaterial({
      map: carbonTexture(), metalness: 0.35, roughness: 0.38, envMapIntensity: 0.95
    });
    mats.glass = new THREE.MeshPhysicalMaterial({
      color: 0x0b1620, metalness: 0.85, roughness: 0.05,
      transparent: true, opacity: 0.48, envMapIntensity: 1.6, depthWrite: false
    });
    mats.rubber = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.9, metalness: 0.05 });
    mats.alloy = new THREE.MeshStandardMaterial({ color: 0xcbd4df, metalness: 1, roughness: 0.2, envMapIntensity: 1.35 });
    mats.gunmetal = new THREE.MeshStandardMaterial({ color: 0x3b404b, metalness: 1, roughness: 0.28, envMapIntensity: 1.35 });
    mats.gold = new THREE.MeshStandardMaterial({ color: 0xd9a42a, metalness: 1, roughness: 0.24 });
    mats.disc = new THREE.MeshStandardMaterial({ color: 0x8f96a0, metalness: 0.95, roughness: 0.35 });
    mats.caliper = new THREE.MeshStandardMaterial({ color: 0xe0142c, metalness: 0.45, roughness: 0.32 });
    mats.black = new THREE.MeshStandardMaterial({ color: 0x06070a, roughness: 0.78, metalness: 0.15 });
    mats.trim = new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.45, metalness: 0.35 });
    mats.plate = new THREE.MeshStandardMaterial({ map: plateTexture('MH 01 IND 01'), roughness: 0.35, metalness: 0.1 });
    mats.lens = new THREE.MeshPhysicalMaterial({
      color: 0xdff6ff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1
    });
    mats.seat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.68, metalness: 0.12 });
    mats.screen = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x19e6ff).multiplyScalar(0.95) });
    mats.headlight = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xa6f8ff).multiplyScalar(1.5) });
    mats.taillight = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff1434).multiplyScalar(1.4) });
    mats.cyan = new THREE.MeshBasicMaterial({ color: 0x19e6ff });
    mats.purple = new THREE.MeshBasicMaterial({ color: 0x9b5cff });
    mats.cabinGlow = new THREE.MeshBasicMaterial({ color: 0x19e6ff });
    mats.ugStrip = new THREE.MeshBasicMaterial({ color: 0x19e6ff });
    mats.ugGlow = new THREE.MeshBasicMaterial({
      map: radialTexture(), color: 0x19e6ff, transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    mats.holo = new THREE.LineBasicMaterial({ color: 0x19e6ff, transparent: true, opacity: 0.9 });
    mats.battery = new THREE.MeshStandardMaterial({
      color: 0x08303a, emissive: 0x19e6ff, emissiveIntensity: 0.55, metalness: 0.2, roughness: 0.5
    });
    mats.cell = new THREE.MeshStandardMaterial({
      color: 0x0b4a58, emissive: 0x19e6ff, emissiveIntensity: 0.95, metalness: 0.2, roughness: 0.4
    });
    mats.motor = new THREE.MeshStandardMaterial({
      color: 0x2a1450, emissive: 0x9b5cff, emissiveIntensity: 0.95, metalness: 0.4, roughness: 0.4
    });
    mats.amber = new THREE.MeshStandardMaterial({
      color: 0x4a3200, emissive: 0xffb000, emissiveIntensity: 0.95, metalness: 0.3, roughness: 0.4
    });
  }

  /* ---------- geometry helpers ---------- */
  function extrudeShape(shape, depth, bevelThickness, bevelSize) {
    return new THREE.ExtrudeGeometry(shape, {
      depth: depth,
      bevelEnabled: bevelThickness > 0,
      bevelThickness: bevelThickness,
      bevelSize: bevelSize,
      bevelSegments: 5,
      curveSegments: 32
    });
  }

  function mesh(geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    return m;
  }

  function box(w, h, d, mat, x, y, z) {
    return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  }

  function cylZ(r, len, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 32), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }

  function holoEdges(m) {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 26), mats.holo);
    e.name = 'holo';
    e.visible = false;
    m.add(e);
  }

  function trees() { return [car, reflection]; }

  /* ---------- car bodywork (lofted automotive shell, Indian RHD) ---------- */
  const BODY_STYLES = {
    coupe: {
      wheelX: [1.45, -1.45], wheelY: 0.395, archR: 0.455, trackZ: 0.85,
      floorY: 0.21, hoodH: 0.86, noseY: 0.50, deckH: 0.94, roofH: 1.27,
      frontX: 2.30, rearX: -2.32, roofFrontX: 0.92, roofRearX: -1.35,
      cabZ: 0.56, bodyW: 0.95, wingY: 1.07, wingX: -2.14, seatY: 0.44, dashY: 0.82,
      spareTire: false, roofRails: false, boxy: false
    },
    supercar: {
      wheelX: [1.48, -1.48], wheelY: 0.385, archR: 0.45, trackZ: 0.89,
      floorY: 0.16, hoodH: 0.74, noseY: 0.36, deckH: 0.85, roofH: 1.13,
      frontX: 2.38, rearX: -2.36, roofFrontX: 0.90, roofRearX: -1.24,
      cabZ: 0.52, bodyW: 1.00, wingY: 0.98, wingX: -2.18, seatY: 0.37, dashY: 0.73,
      spareTire: false, roofRails: false, boxy: false
    },
    sedan: {
      wheelX: [1.56, -1.56], wheelY: 0.395, archR: 0.45, trackZ: 0.84,
      floorY: 0.22, hoodH: 0.90, noseY: 0.55, deckH: 0.96, roofH: 1.38,
      frontX: 2.40, rearX: -2.42, roofFrontX: 0.98, roofRearX: -1.58,
      cabZ: 0.60, bodyW: 0.94, wingY: 1.09, wingX: -2.24, seatY: 0.48, dashY: 0.88,
      spareTire: false, roofRails: false, boxy: false
    },
    suv: {
      wheelX: [1.50, -1.50], wheelY: 0.44, archR: 0.50, trackZ: 0.88,
      floorY: 0.33, hoodH: 1.08, noseY: 0.74, deckH: 1.12, roofH: 1.66,
      frontX: 2.28, rearX: -2.28, roofFrontX: 0.92, roofRearX: -2.02,
      cabZ: 0.64, bodyW: 0.98, wingY: 1.66, wingX: -2.12, seatY: 0.62, dashY: 1.04,
      spareTire: false, roofRails: true, boxy: true
    },
    offroader: {
      wheelX: [1.48, -1.48], wheelY: 0.46, archR: 0.53, trackZ: 0.90,
      floorY: 0.40, hoodH: 1.14, noseY: 0.86, deckH: 1.18, roofH: 1.76,
      frontX: 2.22, rearX: -2.15, roofFrontX: 0.80, roofRearX: -2.04,
      cabZ: 0.62, bodyW: 0.96, wingY: 1.76, wingX: -2.02, seatY: 0.68, dashY: 1.10,
      spareTire: true, roofRails: true, boxy: true
    },
    hatchback: {
      wheelX: [1.30, -1.30], wheelY: 0.38, archR: 0.435, trackZ: 0.80,
      floorY: 0.23, hoodH: 0.88, noseY: 0.56, deckH: 0.95, roofH: 1.46,
      frontX: 2.02, rearX: -1.96, roofFrontX: 0.76, roofRearX: -1.78,
      cabZ: 0.58, bodyW: 0.89, wingY: 1.46, wingX: -1.82, seatY: 0.48, dashY: 0.86,
      spareTire: false, roofRails: false, boxy: true
    }
  };

  let activeSpec = BODY_STYLES.coupe;

  function archLift(x, sp) {
    let lift = 0;
    for (let i = 0; i < 2; i++) {
      const dx = Math.abs(x - sp.wheelX[i]);
      if (dx < sp.archR) {
        const yArch = sp.wheelY + Math.sqrt(Math.max(0, sp.archR * sp.archR - dx * dx));
        if (yArch > lift) lift = yArch;
      }
    }
    return lift;
  }

  function archFlare(x, sp) {
    let f = 0;
    for (let i = 0; i < 2; i++) {
      const dx = Math.abs(x - sp.wheelX[i]);
      if (dx < sp.archR + 0.12) {
        const t = 1 - dx / (sp.archR + 0.12);
        f = Math.max(f, 0.045 * Math.sin(t * Math.PI * 0.5));
      }
    }
    return f;
  }

  function sampleBodyStations(sp) {
    // 26 longitudinal stations from front bumper to rear bumper
    const xs = [];
    const n = 26;
    for (let i = 0; i <= n; i++) {
      xs.push(sp.frontX + (sp.rearX - sp.frontX) * (i / n));
    }
    return xs.map(function (x) {
      const tFront = Math.max(0, Math.min(1, (sp.frontX - x) / (sp.frontX - sp.wheelX[0] + 0.35)));
      const tRear = Math.max(0, Math.min(1, (x - sp.rearX) / (sp.wheelX[1] - sp.rearX + 0.35)));
      const noseTaper = Math.sin(tFront * Math.PI * 0.5);
      const rearTaper = Math.sin(tRear * Math.PI * 0.5);
      const wScale = 0.72 + 0.28 * Math.min(noseTaper, rearTaper);
      const flare = archFlare(x, sp);
      const wMid = sp.bodyW * wScale + flare;
      const wBot = wMid * 0.90;
      const wTop = wMid * 0.84;

      let yTop;
      if (x >= sp.wheelX[0] - 0.55) {
        const u = Math.max(0, Math.min(1, (sp.frontX - x) / (sp.frontX - (sp.wheelX[0] - 0.55))));
        yTop = sp.noseY + (sp.hoodH - sp.noseY) * Math.pow(u, 0.55);
      } else if (x <= sp.wheelX[1] + 0.55) {
        const u = Math.max(0, Math.min(1, (x - sp.rearX) / ((sp.wheelX[1] + 0.55) - sp.rearX)));
        yTop = (sp.deckH - 0.08) + 0.08 * Math.pow(u, 0.5);
      } else {
        yTop = sp.hoodH + (sp.deckH - sp.hoodH) * ((sp.wheelX[0] - 0.55 - x) / ((sp.wheelX[0] - 0.55) - (sp.wheelX[1] + 0.55)));
      }

      let yBot = sp.floorY;
      if (x > sp.frontX - 0.25) yBot += 0.06 * ((x - (sp.frontX - 0.25)) / 0.25);
      if (x < sp.rearX + 0.25) yBot += 0.08 * (((sp.rearX + 0.25) - x) / 0.25);
      const lift = archLift(x, sp);
      const yArchBot = Math.max(yBot, lift);
      const yMid = Math.max(yArchBot + 0.06, (yBot + yTop) * 0.54);

      // 11-point symmetric cross-section loop
      return [
        [x, yBot, 0],
        [x, yArchBot, wBot],
        [x, yMid, wMid],
        [x, yTop - 0.04, wTop],
        [x, yTop + 0.025, wTop * 0.42],
        [x, yTop + 0.04, 0],
        [x, yTop + 0.025, -wTop * 0.42],
        [x, yTop - 0.04, -wTop],
        [x, yMid, -wMid],
        [x, yArchBot, -wBot],
        [x, yBot, 0]
      ];
    });
  }

  function loftGeometry(stations, closeFrontRear) {
    const rows = stations.length;
    const cols = stations[0].length;
    const pos = [];
    const idx = [];
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const p = stations[i][j];
        pos.push(p[0], p[1], p[2]);
      }
    }
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        const b = (i + 1) * cols + j;
        const c = i * cols + (j + 1);
        const d = (i + 1) * cols + (j + 1);
        idx.push(a, c, b);
        idx.push(b, c, d);
      }
    }
    if (closeFrontRear) {
      // Front cap (i = 0)
      const fc = pos.length / 3;
      let fx = 0, fy = 0;
      for (let j = 0; j < cols - 1; j++) { fx += stations[0][j][0]; fy += stations[0][j][1]; }
      pos.push(fx / (cols - 1), fy / (cols - 1), 0);
      for (let j = 0; j < cols - 1; j++) idx.push(fc, j + 1, j);

      // Rear cap (i = rows - 1)
      const rc = pos.length / 3;
      const base = (rows - 1) * cols;
      let rx = 0, ry = 0;
      for (let j = 0; j < cols - 1; j++) { rx += stations[rows - 1][j][0]; ry += stations[rows - 1][j][1]; }
      pos.push(rx / (cols - 1), ry / (cols - 1), 0);
      for (let j = 0; j < cols - 1; j++) idx.push(rc, base + j, base + j + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  function loftCanopy(sp) {
    const stations = [];
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = sp.roofFrontX + (sp.roofRearX - sp.roofFrontX) * t;
      let h;
      if (sp.boxy) {
        if (t < 0.25) h = sp.hoodH + (sp.roofH - sp.hoodH) * (t / 0.25);
        else if (t > 0.85) h = sp.roofH - (sp.roofH - sp.deckH) * ((t - 0.85) / 0.15);
        else h = sp.roofH;
      } else {
        if (t < 0.35) h = sp.hoodH + (sp.roofH - sp.hoodH) * Math.sin((t / 0.35) * Math.PI * 0.5);
        else if (t > 0.55) h = sp.deckH + (sp.roofH - sp.deckH) * Math.cos(((t - 0.55) / 0.45) * Math.PI * 0.5);
        else h = sp.roofH;
      }
      const wBase = sp.bodyW * 0.78 * (1 - 0.12 * Math.abs(t - 0.45));
      const wRoof = wBase * (sp.boxy ? 0.84 : 0.72);
      const yBase = sp.hoodH + (sp.deckH - sp.hoodH) * t - 0.04;
      stations.push([
        [x, yBase, 0],
        [x, yBase, wBase],
        [x, (yBase + h) * 0.52, (wBase + wRoof) * 0.52],
        [x, h - 0.02, wRoof],
        [x, h + 0.02, 0],
        [x, h - 0.02, -wRoof],
        [x, (yBase + h) * 0.52, -(wBase + wRoof) * 0.52],
        [x, yBase, -wBase],
        [x, yBase, 0]
      ]);
    }
    return loftGeometry(stations, false);
  }

  function buildBrandGrille(g, sp, grille) {
    const gx = sp.frontX + 0.015;
    const gy = (sp.floorY + sp.noseY) * 0.52 + 0.04;
    if (grille === 'kidney') {
      [-1, 1].forEach(function (side) {
        g.add(box(0.05, 0.22, 0.25, mats.black, gx, gy + 0.03, side * 0.18));
        g.add(box(0.055, 0.24, 0.27, mats.alloy, gx - 0.01, gy + 0.03, side * 0.18));
      });
    } else if (grille === 'pantheon') {
      g.add(box(0.07, 0.34, 0.58, mats.alloy, gx + 0.01, gy + 0.08, 0));
      for (let i = -4; i <= 4; i++) {
        g.add(box(0.08, 0.30, 0.02, mats.black, gx + 0.02, gy + 0.08, i * 0.062));
      }
      g.add(box(0.035, 0.085, 0.025, mats.alloy, gx - 0.08, sp.hoodH - 0.04, 0));
    } else if (grille === 'jeep7') {
      g.add(box(0.06, 0.26, 0.88, mats.paint, gx, gy + 0.07, 0));
      for (let i = -3; i <= 3; i++) {
        g.add(box(0.07, 0.20, 0.06, mats.black, gx + 0.01, gy + 0.07, i * 0.11));
      }
    } else if (grille === 'star') {
      g.add(box(0.05, 0.19, 0.82, mats.black, gx, gy + 0.02, 0));
      for (let i = -5; i <= 5; i++) {
        g.add(box(0.058, 0.16, 0.016, mats.alloy, gx + 0.006, gy + 0.02, i * 0.068));
      }
      const badge = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.011, 8, 24), mats.alloy);
      badge.rotation.y = Math.PI / 2;
      badge.position.set(gx + 0.03, gy + 0.02, 0);
      g.add(badge);
    } else if (grille === 'tata') {
      g.add(box(0.05, 0.14, 1.06, mats.black, gx, gy + 0.01, 0));
      // Tata full-width Humanity Line LED DRL bar
      g.add(box(0.04, 0.022, 1.44, mats.headlight, gx - 0.02, sp.noseY + 0.06, 0));
    } else if (grille === 'lambo') {
      g.add(box(0.07, 0.13, 1.32, mats.black, gx, gy - 0.03, 0));
      [-1, 1].forEach(function (side) {
        const fin = box(0.11, 0.14, 0.03, mats.carbon, gx + 0.01, gy - 0.03, side * 0.40);
        fin.rotation.y = side * 0.25;
        g.add(fin);
      });
    } else if (grille === 'porsche') {
      g.add(box(0.05, 0.11, 1.18, mats.black, gx, sp.floorY + 0.08, 0));
      g.add(box(0.06, 0.02, 1.14, mats.carbon, gx + 0.01, sp.floorY + 0.08, 0));
    } else {
      g.add(box(0.05, 0.15, 0.98, mats.black, gx, gy + 0.01, 0));
      g.add(box(0.058, 0.022, 0.94, mats.alloy, gx + 0.005, gy + 0.035, 0));
      g.add(box(0.058, 0.018, 0.84, mats.alloy, gx + 0.005, gy - 0.025, 0));
    }
  }

  function buildBody(g, sp, grille) {
    // Smooth lofted automotive body shell
    const bodyMesh = mesh(loftGeometry(sampleBodyStations(sp), true), mats.paint);
    g.add(bodyMesh);
    holoEdges(bodyMesh);

    // Smooth lofted glass canopy
    const glass = mesh(loftCanopy(sp), mats.glass);
    glass.castShadow = false;
    g.add(glass);
    holoEdges(glass);

    // Flush painted roof cap + gloss black B-pillars
    const roofLen = sp.boxy ? Math.abs(sp.roofRearX) * 0.72 : 0.94;
    const roofCenterX = sp.boxy ? (sp.roofFrontX + sp.roofRearX) * 0.46 : -0.14;
    const roof = box(roofLen, 0.035, sp.bodyW * 1.12, mats.paint, roofCenterX, sp.roofH + 0.01, 0);
    g.add(roof);
    holoEdges(roof);

    [-1, 1].forEach(function (side) {
      // Flush B-pillar window divider
      g.add(box(0.08, (sp.roofH - sp.hoodH) * 0.85, 0.025, mats.trim, -0.12, (sp.roofH + sp.hoodH) * 0.5, side * (sp.bodyW * 0.68)));
      // Subtle door shut lines
      g.add(box(0.012, 0.42, 0.02, mats.trim, 0.58, sp.floorY + 0.34, side * (sp.bodyW * 0.96)));
      g.add(box(0.012, 0.42, 0.02, mats.trim, -0.78, sp.floorY + 0.34, side * (sp.bodyW * 0.96)));
    });

    if (sp.roofRails) {
      [-1, 1].forEach(function (side) {
        g.add(box(roofLen * 0.85, 0.036, 0.036, mats.trim, roofCenterX, sp.roofH + 0.035, side * (sp.bodyW * 0.52)));
      });
    }

    // Brand-specific front grille
    buildBrandGrille(g, sp, grille);

    // Indian HSRP front & rear number plates
    const fPlate = box(0.02, 0.11, 0.48, mats.plate, sp.frontX + 0.025, sp.floorY + 0.11, 0);
    const rPlate = box(0.02, 0.11, 0.48, mats.plate, sp.rearX - 0.025, sp.floorY + 0.28, 0);
    g.add(fPlate, rPlate);

    // Carbon side skirts & rear diffuser
    [-1, 1].forEach(function (side) {
      g.add(box(sp.wheelX[0] - sp.wheelX[1] - 0.96, 0.045, 0.09, mats.carbon, 0, sp.floorY - 0.02, side * (sp.bodyW * 0.92)));
    });
    const splitter = box(0.40, 0.028, sp.bodyW * 1.82, mats.carbon, sp.frontX - 0.08, sp.floorY - 0.025, 0);
    splitter.name = 'splitter';
    g.add(splitter);

    g.add(box(0.36, 0.05, sp.bodyW * 1.56, mats.carbon, sp.rearX + 0.08, sp.floorY + 0.02, 0));
    for (let i = -3; i <= 3; i++) {
      g.add(box(0.36, 0.12, 0.02, mats.carbon, sp.rearX + 0.03, sp.floorY + 0.07, i * 0.19));
    }

    // Dual/Quad Chrome Exhaust Tips
    [-1, 1].forEach(function (side) {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 20), mats.alloy);
      tip.rotation.z = Math.PI / 2;
      tip.position.set(sp.rearX - 0.02, sp.floorY + 0.08, side * 0.56);
      g.add(tip);
    });

    if (sp.spareTire) {
      const spare = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 16, 48), mats.rubber);
      spare.rotation.y = Math.PI / 2;
      spare.position.set(sp.rearX - 0.12, sp.floorY + 0.44, 0);
      g.add(spare);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.10, 24), mats.gunmetal);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(sp.rearX - 0.12, sp.floorY + 0.44, 0);
      g.add(hub);
    }

    // Wheel arch inner liners
    sp.wheelX.forEach(function (x) {
      [-1, 1].forEach(function (side) {
        const liner = new THREE.Mesh(new THREE.CylinderGeometry(sp.archR - 0.015, sp.archR - 0.015, 0.22, 40), mats.black);
        liner.rotation.x = Math.PI / 2;
        liner.position.set(x, sp.wheelY, side * (sp.trackZ - 0.14));
        g.add(liner);
      });
    });

    // Realistic Projector LED Headlights with clear lens
    [-1, 1].forEach(function (side) {
      const hx = sp.frontX - 0.22;
      const hy = sp.noseY + 0.12;
      if (grille === 'porsche' || grille === 'jeep7') {
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 24), mats.black);
        housing.rotation.z = Math.PI / 2;
        housing.position.set(hx + 0.18, hy + 0.04, side * 0.58);
        g.add(housing);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 24), mats.headlight);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(hx + 0.21, hy + 0.04, side * 0.58);
        g.add(ring);
      } else {
        const housing = box(0.46, 0.07, 0.24, mats.black, hx, hy, side * (sp.bodyW * 0.62));
        housing.rotation.z = -0.22;
        g.add(housing);
        const drl = box(0.42, 0.018, 0.18, mats.headlight, hx + 0.02, hy + 0.022, side * (sp.bodyW * 0.62));
        drl.rotation.z = -0.22;
        g.add(drl);
        const lens = box(0.47, 0.075, 0.25, mats.lens, hx + 0.01, hy, side * (sp.bodyW * 0.62));
        lens.rotation.z = -0.22;
        g.add(lens);
      }
    });

    // Smoked Rear LED Light Bar
    g.add(box(0.04, 0.065, sp.bodyW * 1.62, mats.black, sp.rearX - 0.01, sp.deckH - 0.18, 0));
    g.add(box(0.045, 0.028, sp.bodyW * 1.56, mats.taillight, sp.rearX - 0.02, sp.deckH - 0.18, 0));

    // Aerodynamic Side Mirrors
    [-1, 1].forEach(function (side) {
      g.add(box(0.07, 0.03, 0.16, mats.trim, 0.66, sp.hoodH + 0.04, side * (sp.bodyW * 0.88)));
      g.add(box(0.18, 0.075, 0.11, mats.paint, 0.63, sp.hoodH + 0.07, side * (sp.bodyW * 0.98)));
    });

    // Active rear wing
    const wing = new THREE.Group();
    wing.name = 'rearWing';
    const pivot = new THREE.Group();
    pivot.name = 'wingBlade';
    pivot.position.set(sp.wingX, sp.wingY, 0);
    pivot.add(box(0.38, 0.03, 1.50, mats.carbon, 0, 0, 0));
    wing.add(pivot);
    [-1, 1].forEach(function (side) {
      wing.add(box(0.045, 0.20, 0.04, mats.carbon, sp.wingX + 0.07, sp.wingY - 0.10, side * 0.40));
      wing.add(box(0.48, 0.13, 0.022, mats.carbon, sp.wingX, sp.wingY + 0.01, side * 0.76));
    });
    wing.visible = false;
    g.add(wing);
  }

  function buildInterior(g, sp) {
    const interior = new THREE.Group();
    interior.name = 'interior';

    // Dashboard & cowl (Indian-Spec Right-Hand Drive: +Z = 0.32)
    interior.add(box(0.42, 0.14, 1.18, mats.black, 0.42, sp.dashY, 0));
    // Digital driver cluster + center infotainment display on RHD side (+Z)
    interior.add(box(0.025, 0.11, 0.30, mats.screen, 0.25, sp.dashY + 0.10, 0.32));
    const centerScreen = box(0.025, 0.15, 0.24, mats.screen, 0.24, sp.dashY + 0.06, 0);
    centerScreen.rotation.z = -0.25;
    interior.add(centerScreen);

    // Racing bucket seats (visible inside recessed cockpit)
    [-1, 1].forEach(function (side) {
      interior.add(box(0.46, 0.10, 0.38, mats.seat, -0.18, sp.seatY, side * 0.32));
      const back = box(0.09, 0.56, 0.38, mats.seat, -0.44, sp.seatY + 0.27, side * 0.32);
      back.rotation.z = -0.20;
      interior.add(back);
      const headrest = box(0.08, 0.16, 0.22, mats.seat, -0.52, sp.seatY + 0.55, side * 0.32);
      headrest.rotation.z = -0.15;
      interior.add(headrest);
    });

    // Steering wheel ALWAYS on driver right-hand side (+Z = 0.32, Indian Spec RHD)
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.018, 10, 32), mats.black);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0.18, sp.dashY + 0.08, 0.32);
    interior.add(wheel);
    interior.add(box(0.04, 0.03, 0.24, mats.carbon, 0.18, sp.dashY + 0.08, 0.32));

    // Center tunnel console
    interior.add(box(0.92, 0.18, 0.18, mats.black, -0.06, sp.seatY + 0.08, 0));
    g.add(interior);

    // Cabin ambient LED strips (under dash, door sills, center console)
    const glow = new THREE.Group();
    glow.name = 'cabinGlow';
    glow.add(box(0.03, 0.025, 1.12, mats.cabinGlow, 0.26, sp.dashY - 0.04, 0));
    [-1, 1].forEach(function (side) {
      glow.add(box(1.12, 0.025, 0.03, mats.cabinGlow, -0.12, sp.seatY + 0.16, side * 0.56));
    });
    glow.add(box(0.75, 0.022, 0.028, mats.cabinGlow, -0.06, sp.seatY + 0.18, 0));
    glow.visible = false;
    g.add(glow);
  }

  function buildUnderglow(g) {
    const ug = new THREE.Group();
    ug.name = 'underglow';
    [-1, 1].forEach(function (side) {
      ug.add(box(2.15, 0.022, 0.035, mats.ugStrip, 0, 0.175, side * 0.84));
    });
    ug.add(box(0.035, 0.022, 1.48, mats.ugStrip, 1.65, 0.175, 0));
    ug.add(box(0.035, 0.022, 1.48, mats.ugStrip, -1.65, 0.175, 0));

    const plane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), mats.ugGlow);
    plane.name = 'ugPlane';
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.014;
    ug.add(plane);
    ug.visible = false;
    g.add(ug);
  }

  /* ---------- x-ray internals ---------- */
  function helix(cx, cy, cz, radius, height, turns) {
    const pts = [];
    const n = turns * 14;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push(new THREE.Vector3(
        cx + Math.cos(t * turns * Math.PI * 2) * radius,
        cy + (t - 0.5) * height,
        cz + Math.sin(t * turns * Math.PI * 2) * radius));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.012, 6, false);
  }

  function buildInternals(g) {
    const it = new THREE.Group();
    it.name = 'internals';

    // Flat floor battery pack + cell modules
    it.add(box(2.25, 0.09, 1.12, mats.battery, 0, 0.34, 0));
    for (let ix = 0; ix < 8; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        it.add(box(0.23, 0.05, 0.30, mats.cell, -0.98 + ix * 0.28, 0.405, -0.34 + iz * 0.34));
      }
    }
    // High-voltage busbars
    [-1, 1].forEach(function (side) {
      it.add(box(2.5, 0.025, 0.03, mats.amber, 0, 0.44, side * 0.16));
    });

    // Dual motors, gearboxes and half-shafts
    activeSpec.wheelX.forEach(function (x) {
      it.add(cylZ(0.17, 0.56, mats.motor, x, activeSpec.wheelY, 0));
      it.add(box(0.32, 0.26, 0.32, mats.motor, x, activeSpec.wheelY, 0));
      it.add(cylZ(0.032, 1.66, mats.alloy, x, activeSpec.wheelY, 0));
    });
    it.add(box(0.42, 0.14, 0.48, mats.amber, 0.72, 0.50, 0));

    // Suspension wishbones + coilover springs + dampers
    activeSpec.wheelX.forEach(function (x) {
      [-1, 1].forEach(function (side) {
        const upper = box(0.05, 0.03, 0.60, mats.alloy, x, activeSpec.wheelY + 0.22, side * 0.52);
        const lower = box(0.04, 0.03, 0.68, mats.alloy, x, activeSpec.wheelY - 0.14, side * 0.55);
        lower.rotation.x = side * 0.06;
        it.add(upper, lower);
        it.add(new THREE.Mesh(helix(x + 0.02, activeSpec.wheelY + 0.16, side * 0.58, 0.055, 0.38, 6), mats.amber));
        const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 12), mats.alloy);
        damper.position.set(x + 0.02, activeSpec.wheelY + 0.16, side * 0.58);
        it.add(damper);
      });
    });

    it.visible = false;
    g.add(it);
  }

  /* ---------- hotspot anchors ---------- */
  function addAnchors(g, sp) {
    [['hs-battery', 0, sp.floorY + 0.16, 0],
     ['hs-wing', sp.wingX, sp.wingY + 0.10, 0],
     ['hs-wheel', sp.wheelX[0], sp.wheelY, sp.trackZ + 0.14],
     ['hs-led', sp.frontX - 0.16, sp.hoodH - 0.08, 0.62]].forEach(function (a) {
      const o = new THREE.Object3D();
      o.name = a[0];
      o.position.set(a[1], a[2], a[3]);
      g.add(o);
    });
  }

  /* ---------- wheels ---------- */
  function buildWheel(design) {
    const w = new THREE.Group();
    const track = design === 'track-carbon';
    const forged = design === 'forged-split-spoke';

    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.09, 20, 64), mats.rubber);
    tire.scale.z = 1.55;
    tire.castShadow = true;
    w.add(tire);

    const barrelMat = track ? mats.carbon : mats.alloy;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.26, 48, 1, true), barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.material.side = THREE.DoubleSide;
    w.add(barrel);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.022, 12, 64), track ? mats.carbon : mats.alloy);
    lip.position.z = 0.13;
    w.add(lip);
    if (track) {
      const accent = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.008, 8, 64), mats.cyan);
      accent.position.z = 0.136;
      w.add(accent);
    }

    w.add(cylZ(0.26, 0.03, mats.black, 0, 0, -0.01));
    w.add(cylZ(0.215, 0.026, mats.disc, 0, 0, 0.032));

    if (design === 'aero-blade') {
      const BLADES = 10;
      for (let i = 0; i < BLADES; i++) {
        const pivot = new THREE.Group();
        pivot.rotation.z = (i / BLADES) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.04), mats.alloy);
        blade.position.set(0.16, 0, 0.095);
        blade.rotation.x = 0.52;
        pivot.add(blade);
        w.add(pivot);
      }
      w.add(cylZ(0.055, 0.05, mats.alloy, 0, 0, 0.115));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 24), mats.cyan);
      ring.position.z = 0.142;
      w.add(ring);
    } else if (forged) {
      for (let i = 0; i < 5; i++) {
        const pivot = new THREE.Group();
        pivot.rotation.z = (i / 5) * Math.PI * 2;
        [-1, 1].forEach(function (s) {
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.032, 0.045), mats.gunmetal);
          spoke.position.set(0.15, s * 0.032, 0.095);
          spoke.rotation.z = s * 0.11;
          pivot.add(spoke);
        });
        w.add(pivot);
      }
      w.add(cylZ(0.07, 0.04, mats.gunmetal, 0, 0, 0.112));
      const nut = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 8, 24), mats.gold);
      nut.position.z = 0.136;
      w.add(nut);
    } else {
      w.add(cylZ(0.262, 0.032, mats.carbon, 0, 0, 0.096));
      for (let i = 0; i < 12; i++) {
        const pivot = new THREE.Group();
        pivot.rotation.z = (i / 12) * Math.PI * 2;
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.026, 0.02), mats.black);
        slot.position.set(0.2, 0, 0.114);
        pivot.add(slot);
        w.add(pivot);
      }
      const lock = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 10, 32), mats.gold);
      lock.position.z = 0.126;
      w.add(lock);
      w.add(cylZ(0.035, 0.04, mats.gold, 0, 0, 0.126));
    }
    return w;
  }

  function addWheels(g, sp) {
    sp.wheelX.forEach(function (x) {
      [-1, 1].forEach(function (side) {
        const pivot = new THREE.Group();
        pivot.position.set(x, sp.wheelY, side * sp.trackZ);
        const spin = new THREE.Group();
        spin.name = 'spin';
        spin.userData.side = side;
        pivot.add(spin);
        g.add(pivot);

        // Fixed multi-piston brake caliper mounted around rotor
        const cal = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.06), mats.caliper);
        cal.position.set(x > 0 ? -0.15 : 0.15, 0.06, side * 0.035);
        pivot.add(cal);
      });
    });
  }

  function setWheel(design) {
    currentWheel = design;
    spinNodes.forEach(function (spin) {
      while (spin.children.length) spin.remove(spin.children[0]);
      const wheel = buildWheel(design);
      if (spin.userData.side < 0) wheel.rotation.y = Math.PI;
      spin.add(wheel);
    });
    if (glbWheelMats.length) {
      const hex = design === 'track-carbon' ? 0x151820 : design === 'forged-split-spoke' ? 0x4b5260 : 0xdce4ee;
      const metal = design === 'track-carbon' ? 0.30 : 0.92;
      const rough = design === 'track-carbon' ? 0.45 : 0.18;
      glbWheelMats.forEach(function (m) {
        if (m.map && !m.userData.keepMap) m.map = null;
        if (m.color) m.color.setHex(hex);
        if ('metalness' in m) m.metalness = metal;
        if ('roughness' in m) m.roughness = rough;
        m.needsUpdate = true;
      });
    }
  }

  function collectSpin(root) {
    const out = [];
    root.traverse(function (o) { if (o.name === 'spin') out.push(o); });
    return out;
  }

  /* ---------- showroom environment ---------- */
  function buildEnvironment() {
    scene.background = new THREE.Color(0x020204);
    fog = new THREE.Fog(0x020204, 18, 46);
    scene.fog = fog;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(
      new THREE.SphereGeometry(50, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0x06070d, side: THREE.BackSide })));
    function strip(w, h, color, intensity, x, y, z) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    }
    strip(30, 6, 0xffffff, 7, 0, 22, 0);
    strip(26, 4, 0xffffff, 4, 0, 14, -20);
    strip(4, 18, 0x19e6ff, 5, -22, 6, 4);
    strip(4, 18, 0x9b5cff, 5, 22, 6, -4);
    strip(14, 3, 0xffffff, 3, 0, 4, 24);
    scene.environment = pmrem.fromScene(envScene, 0.03).texture;
    pmrem.dispose();

    hemiLight = new THREE.HemisphereLight(0x7080ff, 0x05030a, 0.45);
    scene.add(hemiLight);
    keyLight = new THREE.DirectionalLight(0xffffff, 1.0);
    keyLight.position.set(4, 9, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -5; keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5; keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.camera.near = 1; keyLight.shadow.camera.far = 25;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    cyanSpot = new THREE.SpotLight(0x19e6ff, 1.7, 30, 0.7, 0.6);
    cyanSpot.position.set(-8, 5, 4);
    cyanSpot.target.position.set(0, 0.6, 0);
    scene.add(cyanSpot, cyanSpot.target);

    purpleSpot = new THREE.SpotLight(0x9b5cff, 1.8, 30, 0.7, 0.6);
    purpleSpot.position.set(8, 5, -5);
    purpleSpot.target.position.set(0, 0.6, 0);
    scene.add(purpleSpot, purpleSpot.target);

    envGroup = new THREE.Group();
    scene.add(envGroup);

    // Outer showroom floor ring (leaves turntable core open underneath for crisp reflection)
    const floor = new THREE.Mesh(new THREE.RingGeometry(3.62, 42, 72),
      new THREE.MeshStandardMaterial({ color: 0x05060a, metalness: 0.65, roughness: 0.34 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.13;
    floor.receiveShadow = true;
    envGroup.add(floor);

    // Deep dark well beneath turntable so inverted reflection never clips a shallow disk
    const wellWall = new THREE.Mesh(
      new THREE.CylinderGeometry(3.62, 3.62, 1.8, 72, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x020204, side: THREE.BackSide }));
    wellWall.position.y = -1.03;
    envGroup.add(wellWall);
    const wellBottom = new THREE.Mesh(
      new THREE.CircleGeometry(3.64, 72),
      new THREE.MeshBasicMaterial({ color: 0x020204 }));
    wellBottom.rotation.x = -Math.PI / 2;
    wellBottom.position.y = -1.93;
    envGroup.add(wellBottom);

    [5.2, 7.5, 10.2].forEach(function (r, i) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 160), i % 2 ? mats.purple : mats.cyan);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.12;
      envGroup.add(ring);
    });

    for (let i = -3; i <= 3; i++) {
      const strip3 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 26),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? 0x9b5cff : 0x19e6ff).multiplyScalar(1.2) }));
      strip3.position.set(i * 3, 9, 0);
      envGroup.add(strip3);
    }

    [0, 1].forEach(function (i) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(13 + i * 3, 0.07, 10, 120, Math.PI),
        i ? mats.purple : mats.cyan);
      arch.position.set(0, -0.1, -15 - i * 2);
      envGroup.add(arch);
    });

    // 360-degree futuristic VR showroom geodesic dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(26, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshBasicMaterial({ color: 0x132840, wireframe: true, transparent: true, opacity: 0.22 })
    );
    dome.position.y = -0.15;
    envGroup.add(dome);

    // 4 VR Teleport / Walkaround floor pads around the turntable
    [[4.6, 0], [-4.6, 0], [0, 4.6], [0, -4.6]].forEach(function (pt, idx) {
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.44, 32),
        idx % 2 ? mats.purple : mats.cyan
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(pt[0], -0.11, pt[1]);
      envGroup.add(pad);
    });
  }

  function buildCockpitRig() {
    const cr = new THREE.Group();
    cr.name = 'cockpitRig';
    cr.visible = false;

    // Dashboard cowl & lower trim (Indian RHD: driver on +Z = 0.32)
    cr.add(box(0.55, 0.14, 1.48, mats.black, 0.46, 0.78, 0));
    cr.add(box(0.32, 0.06, 1.46, mats.carbon, 0.26, 0.85, 0));
    // Driver hood / binnacle on right-hand side (+Z = 0.32)
    cr.add(box(0.24, 0.14, 0.44, mats.black, 0.28, 0.93, 0.32));
    // Digital driver instrument cluster
    cr.add(box(0.02, 0.10, 0.36, mats.screen, 0.165, 0.92, 0.32));
    // Central angled infotainment screen
    const midScreen = box(0.02, 0.15, 0.30, mats.screen, 0.18, 0.88, 0);
    midScreen.rotation.z = -0.22;
    cr.add(midScreen);

    // RHD Sports Steering Wheel (+Z = 0.32)
    const stCol = box(0.24, 0.06, 0.06, mats.black, 0.18, 0.87, 0.32);
    cr.add(stCol);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.019, 12, 40), mats.black);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(0.06, 0.88, 0.32);
    cr.add(rim);
    const topMarker = box(0.036, 0.018, 0.022, mats.cyan, 0.06, 1.035, 0.32);
    cr.add(topMarker);
    // Horizontal & vertical carbon spokes + center hub
    cr.add(box(0.022, 0.032, 0.27, mats.carbon, 0.06, 0.88, 0.32));
    cr.add(box(0.022, 0.12, 0.045, mats.carbon, 0.06, 0.80, 0.32));
    cr.add(cylZ(0.048, 0.035, mats.trim, 0.06, 0.88, 0.32));

    // A-pillars, roof header & rear-view mirror framing the open windshield
    [-1, 1].forEach(function (side) {
      const ap = box(0.06, 0.68, 0.055, mats.black, 0.22, 1.18, side * 0.68);
      ap.rotation.z = -0.68;
      ap.rotation.x = side * -0.10;
      cr.add(ap);
      // Side door sills & mirrors visible in peripheral vision
      cr.add(box(0.90, 0.10, 0.08, mats.black, -0.10, 0.72, side * 0.70));
      cr.add(box(0.14, 0.07, 0.09, mats.paint, 0.30, 0.86, side * 0.84));
    });
    cr.add(box(0.14, 0.05, 1.24, mats.black, -0.02, 1.42, 0));
    cr.add(box(0.04, 0.045, 0.18, mats.black, 0.08, 1.32, 0));

    // Cabin ambient LED strip across dashboard & console
    const cg = new THREE.Group();
    cg.name = 'cockpitAmbient';
    cg.add(box(0.02, 0.016, 1.40, mats.cabinGlow, 0.20, 0.80, 0));
    cg.add(box(0.65, 0.018, 0.02, mats.cabinGlow, -0.12, 0.64, 0));
    cr.add(cg);

    return cr;
  }

  function setLoaderVisible(on) {
    const el = document.getElementById('modelLoader');
    if (el) el.hidden = !on;
  }

  function applyLoadedGlb(root, vehicleId) {
    if (currentVehicleId !== vehicleId) return;
    setLoaderVisible(false);
    const box3 = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box3.getSize(size);
    const maxSpan = Math.max(size.x, size.z, 0.001);
    const scale = 4.4 / maxSpan;
    root.scale.setScalar(scale);
    if (size.z > size.x) root.rotation.y = Math.PI / 2;

    const scaledBox = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    const scaledSize = new THREE.Vector3();
    scaledBox.getCenter(center);
    scaledBox.getSize(scaledSize);
    root.position.x -= center.x;
    root.position.z -= center.z;
    root.position.y -= scaledBox.min.y;
    glbRoot = root;

    // Indian RHD Cockpit eye inside the dedicated RHD cockpit rig
    COCKPIT.eye.set(-0.26, 1.05, 0.32);

    const exactPaintRegex = /paint_material|car_paint|crpaint|red_paint|coloured_material|primary/i;
    const broadPaintRegex = /base_material|body|coat|exterior|chassis/i;
    const wheelRegex = /wheel|rim|llanta|alloy|spoke/i;
    const skipRegex = /glass|window|windshield|windscreen|tire|tyre|rubber|light|lamp|led|caliper|disk|disc|brake|grill|grille|interior|carpet|seat|console|cluster|plate|badge|logo|chrome|chromo|exhaust|engine|carbon|camera|sensor|mirror|leather|fabric|plastic|stitch|speaker|pedal|alu/i;
    const seenMats = new Set();
    const exactPaints = [];
    const broadPaints = [];
    const fallbackMats = [];

    glbPaintMats = [];
    glbWheelMats = [];
    glbAllMats = [];
    root.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        const matList = Array.isArray(o.material) ? o.material : [o.material];
        matList.forEach(function (m) {
          if (!m || seenMats.has(m)) return;
          seenMats.add(m);
          glbAllMats.push(m);
          const tag = (m.name || '') + ' ' + (o.name || '');
          if (wheelRegex.test(tag) && !/tire|tyre|rubber|disk|disc|caliper|bolt/i.test(tag)) {
            glbWheelMats.push(m);
          } else if (exactPaintRegex.test(tag)) {
            m.userData.clearMapForPaint = true;
            exactPaints.push(m);
          } else if (broadPaintRegex.test(tag)) {
            broadPaints.push(m);
          } else if (!skipRegex.test(tag) && m.color) {
            fallbackMats.push(m);
          }
        });
      }
    });
    glbPaintMats = exactPaints.length ? exactPaints
      : broadPaints.length ? broadPaints
      : (fallbackMats.length ? fallbackMats : glbAllMats.filter(function (m) { return !!m.color; }));

    if (car) turntable.remove(car);
    if (reflection) turntable.remove(reflection);

    car = new THREE.Group();
    car.add(root);

    // Fast contact shadow under the car for 60fps performance
    contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(scaledSize.x * 1.15, scaledSize.z * 1.25),
      new THREE.MeshBasicMaterial({ map: radialTexture(), color: 0x000000, transparent: true, opacity: 0.72, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.003;
    car.add(contactShadow);

    // Fitted carbon aero splitter & active rear wing for the loaded .glb
    const frontX = scaledSize.x * 0.49;
    const rearX = -scaledSize.x * 0.46;
    const splitter = box(0.36, 0.028, scaledSize.z * 0.88, mats.carbon, frontX - 0.12, 0.08, 0);
    splitter.name = 'splitter';
    car.add(splitter);

    const wing = new THREE.Group();
    wing.name = 'rearWing';
    const wingY = scaledSize.y * 0.72;
    const pivot = new THREE.Group();
    pivot.name = 'wingBlade';
    pivot.position.set(rearX + 0.12, wingY + 0.10, 0);
    pivot.add(box(0.34, 0.028, scaledSize.z * 0.76, mats.carbon, 0, 0, 0));
    wing.add(pivot);
    [-1, 1].forEach(function (side) {
      wing.add(box(0.04, 0.18, 0.035, mats.carbon, rearX + 0.18, wingY, side * scaledSize.z * 0.20));
      wing.add(box(0.42, 0.11, 0.02, mats.carbon, rearX + 0.12, wingY + 0.11, side * scaledSize.z * 0.38));
    });
    wing.visible = false;
    car.add(wing);

    // Volumetric headlight beams (VR Exclusive)
    beamsGroup = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xd8f8ff, transparent: true, opacity: 0.16,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    [-1, 1].forEach(function (side) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.2, 24, 1, true), beamMat);
      cone.rotation.z = Math.PI / 2 + 0.08;
      cone.position.set(frontX + 2.4, 0.48, side * scaledSize.z * 0.32);
      beamsGroup.add(cone);
    });
    beamsGroup.visible = beamsOn;
    car.add(beamsGroup);

    cockpitRig = buildCockpitRig();
    car.add(cockpitRig);
    buildUnderglow(car);
    buildInternals(car);
    addAnchors(car, activeSpec);
    car.visible = !(mode === 'ar' && arScanning);
    turntable.add(car);

    reflection = new THREE.Group();
    turntable.add(reflection);

    spinNodes = [];
    setWheel(currentWheel || 'aero-blade');
    if (window.Customizer && Customizer.state) Showroom.applyConfig(Customizer.state.config);
    if (xray) Showroom.setXray(true);
    if (currentView === 'cockpit') Showroom.setView('cockpit');
  }

  function rebuildCar(bodyStyle, grilleStyle, vehicleId) {
    activeSpec = BODY_STYLES[bodyStyle] || BODY_STYLES.coupe;
    COCKPIT.eye.set(-0.26, 1.05, 0.32);
    glbRoot = null;
    glbPaintMats = [];
    glbWheelMats = [];
    glbAllMats = [];

    if (car) turntable.remove(car);
    if (reflection) turntable.remove(reflection);
    car = new THREE.Group();
    reflection = new THREE.Group();
    turntable.add(car);
    turntable.add(reflection);

    if (vehicleId && glbCache[vehicleId]) {
      applyLoadedGlb(glbCache[vehicleId], vehicleId);
      return;
    }

    if (vehicleId && typeof THREE.GLTFLoader === 'function') {
      setLoaderVisible(true);
      if (!gltfLoader) {
        gltfLoader = new THREE.GLTFLoader();
        if (typeof THREE.DRACOLoader === 'function') {
          const draco = new THREE.DRACOLoader();
          draco.setDecoderPath('vendor/draco/');
          gltfLoader.setDRACOLoader(draco);
        }
      }
      gltfLoader.load('models/' + vehicleId + '.glb', function (gltf) {
        glbCache[vehicleId] = gltf.scene;
        applyLoadedGlb(gltf.scene, vehicleId);
      }, undefined, function () {
        setLoaderVisible(false);
        buildBody(car, activeSpec, grilleStyle || 'kidney');
        buildInterior(car, activeSpec);
        buildUnderglow(car);
        buildInternals(car);
        addAnchors(car, activeSpec);
        addWheels(car, activeSpec);
        cockpitRig = buildCockpitRig();
        car.add(cockpitRig);
        spinNodes = collectSpin(car);
        setWheel(currentWheel || 'aero-blade');
      });
    }
  }

  function buildStage() {
    turntable = new THREE.Group();
    scene.add(turntable);

    stageDeco = new THREE.Group();
    turntable.add(stageDeco);

    const sideMat = new THREE.MeshStandardMaterial({ color: 0x0c0e16, metalness: 0.85, roughness: 0.28 });
    const topMat = new THREE.MeshStandardMaterial({
      color: 0x070a12, metalness: 0.88, roughness: 0.10, transparent: true, opacity: 0.78
    });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(3.60, 3.72, 0.14, 96, 1, true), sideMat);
    rim.position.y = -0.07;
    stageDeco.add(rim);

    const topDisk = new THREE.Mesh(new THREE.CircleGeometry(3.60, 96), topMat);
    topDisk.rotation.x = -Math.PI / 2;
    topDisk.position.y = 0.001;
    topDisk.receiveShadow = true;
    stageDeco.add(topDisk);

    [3.56, 3.02].forEach(function (r, i) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 12, 128), i ? mats.purple : mats.cyan);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.006;
      stageDeco.add(ring);
    });

    const grid = new THREE.GridHelper(7.0, 35, 0x19e6ff, 0x0c5d6b);
    grid.name = 'blueprintGrid';
    grid.position.y = 0.008;
    grid.visible = false;
    stageDeco.add(grid);

    arShadow = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.ShadowMaterial({ opacity: 0.42 }));
    arShadow.rotation.x = -Math.PI / 2;
    arShadow.position.y = 0.001;
    arShadow.receiveShadow = true;
    arShadow.visible = false;
    turntable.add(arShadow);

    arGrid = new THREE.GridHelper(6.0, 12, 0x19e6ff, 0x19e6ff);
    arGrid.material.transparent = true;
    arGrid.material.opacity = 0.35;
    arGrid.position.y = 0.004;
    arGrid.visible = false;
    turntable.add(arGrid);

    arReticle = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.24, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x19e6ff, side: THREE.DoubleSide })
    );
    arReticle.matrixAutoUpdate = false;
    arReticle.visible = false;
    scene.add(arReticle);

    arScanRing = new THREE.Group();
    const sRing1 = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.64, 48).rotateX(-Math.PI / 2), mats.cyan);
    const sRing2 = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.27, 32).rotateX(-Math.PI / 2), mats.purple);
    arScanRing.add(sRing1, sRing2);
    arScanRing.position.y = 0.02;
    arScanRing.visible = false;
    turntable.add(arScanRing);

    rebuildCar('coupe', 'star', 'mercedes-amg-gt');
    currentVehicleId = 'mercedes-amg-gt';

    ugLight = new THREE.PointLight(0x19e6ff, 1.5, 6);
    ugLight.position.set(0, 0.25, 0);
    ugLight.visible = false;
    turntable.add(ugLight);

    cabinLight = new THREE.PointLight(0x19e6ff, 1.1, 3.2);
    cabinLight.position.set(-0.08, 0.92, 0);
    cabinLight.visible = false;
    turntable.add(cabinLight);
  }

  /* ---------- configuration ---------- */
  function setPaint(p) {
    const applyTo = function (m) {
      if (m.userData && m.userData.clearMapForPaint && m.map) m.map = null;
      m.color.set(p.hex);
      switch (p.finish) {
        case 'matte':
          m.metalness = 0.22; m.roughness = 0.78; m.clearcoat = 0; break;
        case 'gloss':
          m.metalness = 0.35; m.roughness = 0.16; m.clearcoat = 1; m.clearcoatRoughness = 0.04; break;
        case 'pearl':
          m.metalness = 0.45; m.roughness = 0.20; m.clearcoat = 1; m.clearcoatRoughness = 0.05; break;
        default:
          m.metalness = 0.90; m.roughness = 0.28; m.clearcoat = 1; m.clearcoatRoughness = 0.06;
      }
      m.needsUpdate = true;
    };
    applyTo(mats.paint);
    glbPaintMats.forEach(applyTo);
  }

  Showroom.setCatalog = function (options) { catalog = options; };

  Showroom.applyConfig = function (cfg) {
    if (!car) return;
    if (catalog && cfg.vehicleId && cfg.vehicleId !== currentVehicleId) {
      const veh = catalog.vehicles.find(function (v) { return v.id === cfg.vehicleId; });
      if (veh) {
        currentVehicleId = veh.id;
        rebuildCar(veh.bodyStyle, veh.grilleStyle, veh.id);
      }
    }
    if (catalog) {
      const paint = catalog.paints.find(function (p) { return p.id === cfg.paintId; });
      if (paint) setPaint(paint);
    }
    if (cfg.wheelId !== currentWheel) setWheel(cfg.wheelId);

    const lit = cfg.lighting !== 'off';
    const colour = LIGHT_COLOURS[cfg.lighting] || 0x19e6ff;
    mats.ugStrip.color.setHex(colour);
    mats.ugGlow.color.setHex(colour);
    mats.cabinGlow.color.setHex(colour);
    ugLight.color.setHex(colour);
    cabinLight.color.setHex(colour);

    trees().forEach(function (t) {
      const splitter = t.getObjectByName('splitter');
      if (splitter) splitter.visible = !!cfg.carbonSplitter;
      const wing = t.getObjectByName('rearWing');
      if (wing) wing.visible = !!cfg.activeRearWing;
      const ug = t.getObjectByName('underglow');
      if (ug) ug.visible = !!cfg.underglow && lit;
      const cg = t.getObjectByName('cabinGlow');
      if (cg) cg.visible = !!cfg.cabinAmbient && lit;
      const ca = t.getObjectByName('cockpitAmbient');
      if (ca) ca.visible = !!cfg.cabinAmbient && lit;
    });
    ugLight.visible = !!cfg.underglow && lit;
    cabinLight.visible = !!cfg.cabinAmbient && lit;
    wingTarget = WING_ANGLE[cfg.driveMode] != null ? WING_ANGLE[cfg.driveMode] : 0.12;
  };

  /* ---------- x-ray / blueprint ---------- */
  Showroom.setXray = function (on) {
    xray = !!on;
    mats.paint.transparent = xray;
    mats.paint.opacity = xray ? 0.12 : 1;
    mats.paint.depthWrite = !xray;
    mats.paint.needsUpdate = true;
    mats.glass.opacity = xray ? 0.06 : 0.48;
    mats.carbon.transparent = xray;
    mats.carbon.opacity = xray ? 0.30 : 1;
    mats.carbon.needsUpdate = true;
    glbAllMats.forEach(function (m) {
      m.transparent = xray;
      m.opacity = xray ? 0.22 : 1;
      m.depthWrite = !xray;
      m.needsUpdate = true;
    });
    trees().forEach(function (t) {
      t.traverse(function (o) {
        if (o.name === 'holo' || o.name === 'internals') o.visible = xray;
      });
    });
    const grid = stageDeco.getObjectByName('blueprintGrid');
    if (grid) grid.visible = xray;
  };
  Showroom.isXray = function () { return xray; };

  /* ---------- camera ---------- */
  function wrap(a) { return ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; }

  Showroom.setView = function (name) {
    currentView = name;
    setAutoRotate(false);
    turnLock = true;
    tTurn = Math.round(turntable.rotation.y / (Math.PI * 2)) * Math.PI * 2;
    const isCockpit = name === 'cockpit';
    if (glbRoot) glbRoot.visible = !isCockpit;
    if (cockpitRig) cockpitRig.visible = isCockpit;
    if (isCockpit) {
      orbit.fpv = true;
      orbit.theta = orbit.tTheta = COCKPIT.theta;
      orbit.phi = orbit.tPhi = COCKPIT.phi;
      camera.fov = 70;
      camera.near = 0.05;
      camera.updateProjectionMatrix();
      return;
    }
    const v = VIEWS[name];
    if (!v) return;
    camera.fov = 38;
    camera.near = 0.1;
    camera.updateProjectionMatrix();
    if (orbit.fpv) {
      orbit.fpv = false;
      orbit.theta = v.theta; orbit.phi = v.phi; orbit.radius = v.radius;
      orbit.target.set(v.target[0], v.target[1], v.target[2]);
    }
    orbit.tTheta = orbit.theta + wrap(v.theta - orbit.theta);
    orbit.tPhi = v.phi;
    orbit.tRadius = v.radius;
    orbit.tTarget.set(v.target[0], v.target[1], v.target[2]);
  };
  Showroom.getView = function () { return currentView; };
  Showroom.resetCamera = function () { Showroom.setView('threeQuarter'); };

  Showroom.zoomBy = function (factor) {
    if (orbit.fpv) return;
    orbit.tRadius = Math.min(16, Math.max(2.4, orbit.tRadius * factor));
  };

  function updateCamera() {
    if (renderer.xr.isPresenting) return;
    const k = 0.1;
    orbit.theta += (orbit.tTheta - orbit.theta) * k;
    orbit.phi += (orbit.tPhi - orbit.phi) * k;
    if (landAnim > 0 && car) {
      landAnim = Math.max(0, landAnim - dt * 3.2);
      car.position.y = landAnim * landAnim;
    }
    if (arScanning && arScanRing) {
      const s = 1 + 0.14 * Math.sin(t * 4.5);
      arScanRing.scale.set(s, 1, s);
      arScanRing.rotation.y += dt * 1.4;
    }
    if (walkVR && !orbit.fpv) {
      const sp = Math.sin(orbit.phi);
      camera.position.copy(walkPos);
      camera.lookAt(walkPos.x + sp * Math.sin(orbit.theta),
                    walkPos.y + Math.cos(orbit.phi),
                    walkPos.z + sp * Math.cos(orbit.theta));
      return;
    }
    if (orbit.fpv) {
      const sp = Math.sin(orbit.phi);
      camera.position.copy(COCKPIT.eye);
      camera.lookAt(COCKPIT.eye.x + sp * Math.sin(orbit.theta),
                    COCKPIT.eye.y + Math.cos(orbit.phi),
                    COCKPIT.eye.z + sp * Math.cos(orbit.theta));
      return;
    }
    orbit.radius += (orbit.tRadius - orbit.radius) * k;
    orbit.target.lerp(orbit.tTarget, k);
    const sp = Math.sin(orbit.phi);
    camera.position.set(
      orbit.target.x + orbit.radius * sp * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * sp * Math.cos(orbit.theta));
    camera.lookAt(orbit.target);
  }

  function bindInput(el) {
    let dragging = false, moved = false, lx = 0, ly = 0;
    const raycaster = new THREE.Raycaster();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPt = new THREE.Vector3();

    el.addEventListener('pointerdown', function (e) {
      dragging = true; moved = false; lx = e.clientX; ly = e.clientY;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      if (Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly) > 3) moved = true;
      turnLock = false;
      orbit.tTheta -= (e.clientX - lx) * (orbit.fpv || walkVR ? 0.004 : 0.006);
      if (orbit.fpv || walkVR) {
        if (orbit.fpv) orbit.tTheta = Math.min(COCKPIT.theta + 1.6, Math.max(COCKPIT.theta - 1.6, orbit.tTheta));
        orbit.tPhi = Math.min(2.2, Math.max(0.85, orbit.tPhi - (e.clientY - ly) * 0.004));
      } else {
        orbit.tPhi = Math.min(1.50, Math.max(0.25, orbit.tPhi - (e.clientY - ly) * 0.005));
      }
      lx = e.clientX; ly = e.clientY;
    });
    window.addEventListener('keydown', function (e) { walkKeys[e.code] = true; });
    window.addEventListener('keyup', function (e) { walkKeys[e.code] = false; });
    window.addEventListener('deviceorientation', function (e) {
      if (!gyroVR || e.alpha == null || e.beta == null) return;
      orbit.tTheta = THREE.MathUtils.degToRad(e.alpha);
      orbit.tPhi = Math.min(2.1, Math.max(0.9, THREE.MathUtils.degToRad(180 - e.beta)));
    });
    function end(e) {
      if (dragging && !moved && mode === 'ar' && arPlacementMode && !orbit.fpv) {
        const rect = el.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(ndc, camera);
        if (raycaster.ray.intersectPlane(floorPlane, hitPt)) {
          Showroom.landCarAt(
            Math.max(-3.5, Math.min(3.5, hitPt.x)),
            Math.max(-3.5, Math.min(3.5, hitPt.z))
          );
          if (Showroom.onArLand) Showroom.onArLand();
        }
      }
      dragging = false;
      try { el.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      Showroom.zoomBy(1 + Math.sign(e.deltaY) * 0.08);
    }, { passive: false });
  }

  /* ---------- rotation, modes, XR ---------- */
  function setAutoRotate(on) {
    autoRotate = !!on;
    if (autoRotate) turnLock = false;
    if (Showroom.onAutoRotateChange) Showroom.onAutoRotateChange(autoRotate);
  }
  Showroom.setAutoRotate = setAutoRotate;
  Showroom.isAutoRotating = function () { return autoRotate; };

  Showroom.setCarYaw = function (rad) {
    autoRotate = false; turnLock = false;
    turntable.rotation.y = rad;
    if (Showroom.onAutoRotateChange) Showroom.onAutoRotateChange(false);
  };
  Showroom.getCarYaw = function () { return turntable.rotation.y; };
  Showroom.setCarScale = function (s) { turntable.scale.setScalar(s); };
  Showroom.setCarOffset = function (x, y) {
    if (turntable) {
      turntable.position.x = x || 0;
      turntable.position.y = y || 0;
    }
  };
  Showroom.setArTilt = function (deg) {
    if (!orbit.fpv) {
      orbit.tPhi = Math.min(1.50, Math.max(0.60, (90 - Number(deg || 0)) * Math.PI / 180));
    }
  };
  Showroom.setArGrid = function (on) {
    if (arGrid) arGrid.visible = !!on && mode === 'ar';
  };
  Showroom.setArPlacement = function (on) { arPlacementMode = !!on; };
  Showroom.setArScanning = function (on) {
    arScanning = !!on && mode === 'ar';
    if (car) car.visible = !arScanning;
    if (arScanRing) arScanRing.visible = arScanning;
  };
  Showroom.landCarAt = function (x, z) {
    arScanning = false;
    if (arScanRing) arScanRing.visible = false;
    if (turntable) {
      turntable.position.x = x || 0;
      turntable.position.z = z || 0;
    }
    if (car) {
      car.visible = true;
      landAnim = 1.25;
      car.position.y = landAnim;
    }
  };
  Showroom.setBeams = function (on) {
    beamsOn = !!on;
    if (beamsGroup) beamsGroup.visible = beamsOn;
  };
  Showroom.isBeams = function () { return beamsOn; };
  const THEMES = [
    { name: 'Cyber', bg: 0x020204, c1: 0x19e6ff, c2: 0x9b5cff, hemi: 0.45, key: 1.0 },
    { name: 'Gold', bg: 0x0b0803, c1: 0xffb830, c2: 0xff6a00, hemi: 0.55, key: 1.25 },
    { name: 'Arctic', bg: 0x17202c, c1: 0xe6f4ff, c2: 0x70c5ff, hemi: 0.95, key: 1.45 }
  ];
  Showroom.cycleSpinSpeed = function () {
    spinSpeed = spinSpeed === 1 ? 2 : spinSpeed === 2 ? 0.5 : 1;
    setAutoRotate(true);
    return spinSpeed + 'x';
  };
  Showroom.cycleTheme = function () {
    themeIdx = (themeIdx + 1) % THEMES.length;
    const th = THEMES[themeIdx];
    if (mode !== 'ar') {
      scene.background = new THREE.Color(th.bg);
      if (fog) fog.color.setHex(th.bg);
    }
    if (cyanSpot) cyanSpot.color.setHex(th.c1);
    if (purpleSpot) purpleSpot.color.setHex(th.c2);
    if (hemiLight && mode !== 'ar') hemiLight.intensity = th.hemi;
    if (keyLight && mode !== 'ar') keyLight.intensity = th.key;
    return th.name;
  };
  Showroom.setStereoVR = function (on) {
    stereoVR = !!on;
    if (stereoVR && !stereoCam) {
      stereoCam = new THREE.StereoCamera();
      stereoCam.eyeSep = 0.064;
    }
    resize();
  };
  Showroom.isStereoVR = function () { return stereoVR; };
  Showroom.setWalkVR = function (on) {
    walkVR = !!on;
    if (walkVR) {
      orbit.fpv = false;
      walkPos.set(3.8, 1.62, 3.8);
      orbit.theta = orbit.tTheta = Math.atan2(-walkPos.x, -walkPos.z);
      orbit.phi = orbit.tPhi = Math.PI / 2 + 0.08;
      camera.fov = 65;
      camera.updateProjectionMatrix();
      setAutoRotate(false);
    } else if (currentView !== 'cockpit') {
      camera.fov = 38;
      camera.updateProjectionMatrix();
    }
  };
  Showroom.isWalkVR = function () { return walkVR; };
  Showroom.setGyroVR = function (on) { gyroVR = !!on; };

  Showroom.setMode = function (m) {
    mode = m;
    const ar = m === 'ar';
    envGroup.visible = !ar;
    stageDeco.visible = !ar;
    reflection.visible = !ar;
    arShadow.visible = ar;
    if (arGrid) arGrid.visible = ar;
    if (!ar) {
      arScanning = false;
      if (arScanRing) arScanRing.visible = false;
      if (car) car.visible = true;
    }
    if (ar) Showroom.setStereoVR(false);
    const th = THEMES[themeIdx];
    scene.background = ar ? null : new THREE.Color(th.bg);
    scene.fog = ar ? null : fog;
    renderer.setClearColor(0x000000, ar ? 0 : 1);
    renderer.setClearAlpha(ar ? 0 : 1);
    if (hemiLight) hemiLight.intensity = ar ? 0.85 : th.hemi;
    if (keyLight) keyLight.intensity = ar ? 1.45 : th.key;
    if (ar) {
      turntable.position.set(0, -0.18, 0);
      if (!orbit.fpv) {
        orbit.tTheta = 0.68;
        orbit.tPhi = 1.34;
        orbit.tRadius = 7.4;
        orbit.tTarget.set(0, 0.56, 0);
      }
    } else {
      turntable.position.set(0, 0, 0);
      turntable.scale.setScalar(1);
    }
  };
  Showroom.getMode = function () { return mode; };

  Showroom.supportsXR = function () {
    if (!navigator.xr || !navigator.xr.isSessionSupported) return Promise.resolve(false);
    return navigator.xr.isSessionSupported('immersive-vr').catch(function () { return false; });
  };

  Showroom.supportsAR = function () {
    if (!navigator.xr || !navigator.xr.isSessionSupported) return Promise.resolve(false);
    return navigator.xr.isSessionSupported('immersive-ar').catch(function () { return false; });
  };

  Showroom.enterAR = function () {
    return navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay'],
      domOverlay: { root: document.body }
    }).then(function (session) {
      Showroom.setMode('ar');
      xrHitTestRequested = false;
      xrHitTestSource = null;
      renderer.xr.setReferenceSpaceType('local');
      session.addEventListener('select', function () {
        if (arReticle && arReticle.visible) {
          turntable.position.setFromMatrixPosition(arReticle.matrix);
        }
      });
      session.addEventListener('end', function () {
        xrHitTestRequested = false;
        xrHitTestSource = null;
        if (arReticle) arReticle.visible = false;
      });
      return renderer.xr.setSession(session);
    });
  };

  Showroom.enterXR = function () {
    return navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] })
      .then(function (session) {
        Showroom.setMode('vr');
        renderer.xr.setReferenceSpaceType('local-floor');
        session.addEventListener('end', function () {
          rig.position.set(0, 0, 0);
          rig.rotation.set(0, 0, 0);
        });
        return renderer.xr.setSession(session).then(function () {
          rig.position.set(3.7, 0, 3.7);
          rig.rotation.y = Math.PI / 4;
        });
      });
  };

  /* ---------- hotspot projection ---------- */
  const tmp = new THREE.Vector3();
  Showroom.project = function (name) {
    const o = car && car.getObjectByName(name);
    if (!o) return null;
    o.getWorldPosition(tmp);
    tmp.project(camera);
    if (tmp.z > 1 || tmp.z < -1) return { visible: false, x: 0, y: 0 };
    const w = container.clientWidth, h = container.clientHeight;
    return { visible: true, x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h };
  };

  /* ---------- loop ---------- */
  function resize() {
    if (renderer.xr.isPresenting) return;
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function frame(timestamp, xrFrame) {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    if (autoRotate) {
      turntable.rotation.y += dt * 0.28 * spinSpeed;
    } else if (turnLock) {
      turntable.rotation.y += (tTurn - turntable.rotation.y) * 0.08;
    }
    spinNodes.forEach(function (n) { n.rotation.z -= dt * 2.8; });

    wingAngle += (wingTarget - wingAngle) * 0.08;
    trees().forEach(function (tr) {
      const blade = tr.getObjectByName('wingBlade');
      if (blade) blade.rotation.z = wingAngle;
    });
    mats.ugGlow.opacity = 0.55 + 0.15 * Math.sin(t * 3);
    if (xray) mats.holo.opacity = 0.65 + 0.3 * Math.sin(t * 2.4);

    if (xrFrame && renderer.xr.isPresenting && mode === 'ar') {
      const session = renderer.xr.getSession();
      const refSpace = renderer.xr.getReferenceSpace();
      if (session && !xrHitTestRequested) {
        xrHitTestRequested = true;
        session.requestReferenceSpace('viewer').then(function (vSpace) {
          session.requestHitTestSource({ space: vSpace }).then(function (src) {
            xrHitTestSource = src;
          });
        }).catch(function () { /* ignore */ });
      }
      if (xrHitTestSource && refSpace) {
        const hits = xrFrame.getHitTestResults(xrHitTestSource);
        if (hits.length > 0 && arReticle) {
          arReticle.visible = true;
          arReticle.matrix.fromArray(hits[0].getPose(refSpace).transform.matrix);
        } else if (arReticle) {
          arReticle.visible = false;
        }
      }
    }

    if (landAnim > 0 && car) {
      landAnim = Math.max(0, landAnim - dt * 3.2);
      car.position.y = landAnim * landAnim;
    }
    if (arScanning && arScanRing) {
      const s = 1 + 0.14 * Math.sin(t * 4.5);
      arScanRing.scale.set(s, 1, s);
      arScanRing.rotation.y += dt * 1.4;
    }
    if (walkVR && !orbit.fpv) {
      const spd = dt * 3.4;
      const fx = Math.sin(orbit.theta), fz = Math.cos(orbit.theta);
      const rx = Math.cos(orbit.theta), rz = -Math.sin(orbit.theta);
      if (walkKeys.KeyW || walkKeys.ArrowUp) { walkPos.x += fx * spd; walkPos.z += fz * spd; }
      if (walkKeys.KeyS || walkKeys.ArrowDown) { walkPos.x -= fx * spd; walkPos.z -= fz * spd; }
      if (walkKeys.KeyA || walkKeys.ArrowLeft) { walkPos.x += rx * spd; walkPos.z += rz * spd; }
      if (walkKeys.KeyD || walkKeys.ArrowRight) { walkPos.x -= rx * spd; walkPos.z -= rz * spd; }
      const r = Math.hypot(walkPos.x, walkPos.z);
      if (r < 2.8) { walkPos.x *= 2.8 / r; walkPos.z *= 2.8 / r; }
      if (r > 13.5) { walkPos.x *= 13.5 / r; walkPos.z *= 13.5 / r; }
    }

    updateCamera();
    if (stereoVR && stereoCam && !renderer.xr.isPresenting) {
      const w = container.clientWidth, h = container.clientHeight;
      camera.updateMatrixWorld();
      stereoCam.update(camera);
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, w / 2, h);
      renderer.setViewport(0, 0, w / 2, h);
      renderer.render(scene, stereoCam.cameraL);
      renderer.setScissor(w / 2, 0, w / 2, h);
      renderer.setViewport(w / 2, 0, w / 2, h);
      renderer.render(scene, stereoCam.cameraR);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, w, h);
    } else {
      renderer.render(scene, camera);
    }
    if (Showroom.onFrame) Showroom.onFrame();
  }

  Showroom.init = function (el) {
    container = el;
    const isMobile = window.innerWidth <= 900;
    renderer = new THREE.WebGLRenderer({ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = false;
    renderer.xr.enabled = true;
    container.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    rig = new THREE.Group();
    rig.add(camera);
    scene.add(rig);
    clock = new THREE.Clock();

    makeMaterials();
    buildEnvironment();
    buildStage();
    bindInput(container);
    window.addEventListener('resize', resize);
    resize();
    renderer.setAnimationLoop(frame);
  };
})();
