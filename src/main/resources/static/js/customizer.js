/* Customisation UI. The Java backend is the source of truth: every click is sent to the API,
   and the returned configuration and quote are what get drawn on screen and in 3D. */
(function () {
  'use strict';

  const C = {};
  window.Customizer = C;

  const $ = function (id) { return document.getElementById(id); };
  let sid, options, vehicle, presets;
  let chain = Promise.resolve();
  C.state = null;
  C.options = null;
  C.vehicle = null;
  C.onRender = null;

  /* ---------- helpers ---------- */
  function sessionId() {
    let id = null;
    try { id = localStorage.getItem('showroom.sid'); } catch (_) { /* storage blocked */ }
    if (!id) {
      id = (window.crypto && window.crypto.randomUUID) ? window.crypto.randomUUID()
        : 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem('showroom.sid', id); } catch (_) { /* ignore */ }
    }
    return id;
  }

  async function api(method, url, body) {
    const res = await fetch(url, {
      method: method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
    let data = null;
    try { data = await res.json(); } catch (_) { /* no body */ }
    if (!res.ok) throw new Error((data && data.error) || (method + ' ' + url + ' failed (' + res.status + ')'));
    return data;
  }

  let toastTimer = null;
  C.toast = function (msg, isError) {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'toast' + (isError ? ' err' : '');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  };

  function run(task) {
    chain = chain.then(task).catch(function (err) {
      console.error(err);
      C.toast(err.message || 'Something went wrong', true);
    });
    return chain;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function inr(n) {
    const s = String(Math.abs(n));
    const last3 = s.slice(-3), rest = s.slice(0, -3);
    const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3;
    return '\u20B9' + grouped;
  }

  function configsMatch(a, b) {
    if (!a || !b) return false;
    return a.paintId === b.paintId
      && a.wheelId === b.wheelId
      && a.driveMode === b.driveMode
      && !!a.carbonSplitter === !!b.carbonSplitter
      && !!a.activeRearWing === !!b.activeRearWing
      && !!a.underglow === !!b.underglow
      && !!a.cabinAmbient === !!b.cabinAmbient
      && a.lighting === b.lighting;
  }

  /* ---------- building the controls once ---------- */
  function button(label, cls, onClick) {
    const b = el('button', 'btn ' + (cls || ''), label);
    b.addEventListener('click', onClick);
    return b;
  }

  function buildControls() {
    const vehicleSel = $('vehicleSelect');
    options.vehicles.forEach(function (v) {
      const opt = document.createElement('option');
      opt.value = v.id;
      opt.textContent = v.brand + ' — ' + v.name + ' (' + v.formattedBasePrice + ')';
      vehicleSel.appendChild(opt);
    });
    vehicleSel.addEventListener('change', function () {
      change('vehicle', vehicleSel.value);
    });

    const presetBox = $('presetOpts');
    presets.forEach(function (p) {
      const b = button(p.name, '', function () {
        run(async function () {
          if (staticMode) {
            staticUndo.push(Object.assign({}, staticCfg));
            staticCfg = Object.assign({}, p.config, { vehicleId: staticCfg.vehicleId });
            apply(staticState());
          } else {
            apply(await api('POST', '/api/session/' + sid + '/preset/' + p.id));
          }
        });
      });
      b.dataset.id = p.id;
      b.title = p.description;
      presetBox.appendChild(b);
    });

    const paintBox = $('paintOpts');
    options.paints.forEach(function (p) {
      const b = el('button', 'swatch');
      b.style.background = p.hex;
      b.dataset.id = p.id;
      b.title = p.name + (p.price ? ' (+' + inr(p.price) + ')' : ' (included)');
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', function () { change('paint', p.id); });
      paintBox.appendChild(b);
    });

    const wheelBox = $('wheelOpts');
    options.wheels.forEach(function (w) {
      const b = el('button', 'btn');
      b.dataset.id = w.id;
      b.title = w.description;
      b.appendChild(el('span', null, w.name));
      b.appendChild(el('small', null, w.price ? '+' + inr(w.price) : 'included'));
      b.addEventListener('click', function () { change('wheel', w.id); });
      wheelBox.appendChild(b);
    });

    const modeBox = $('modeOpts');
    options.driveModes.forEach(function (m) {
      const b = button(m.label, '', function () { change('driveMode', m.id); });
      b.dataset.id = m.id;
      b.title = m.description;
      modeBox.appendChild(b);
    });

    const featureBox = $('featureOpts');
    [['carbonSplitter', 'Carbon front splitter'], ['activeRearWing', 'Active rear wing'],
     ['underglow', 'Underglow'], ['cabinAmbient', 'Cabin ambient lighting']].forEach(function (f) {
      const b = el('button', 'btn toggle');
      b.dataset.key = f[0];
      b.appendChild(el('span', null, f[1]));
      b.appendChild(el('small', null, '+' + inr(options.featurePrices[f[0]])));
      b.addEventListener('click', function () {
        change(f[0], String(!(C.state && C.state.config[f[0]])));
      });
      featureBox.appendChild(b);
    });

    const lightBox = $('lightOpts');
    options.lightingColours.forEach(function (c) {
      const b = button(c.charAt(0).toUpperCase() + c.slice(1), '', function () { change('lighting', c); });
      b.dataset.id = c;
      lightBox.appendChild(b);
    });

    $('btnUndo').addEventListener('click', function () {
      run(async function () {
        if (staticMode) {
          if (staticUndo.length) { staticCfg = staticUndo.pop(); apply(staticState()); }
        } else {
          apply(await api('POST', '/api/session/' + sid + '/undo'));
        }
      });
    });
    $('btnReset').addEventListener('click', function () {
      run(async function () {
        if (staticMode) {
          staticUndo.push(Object.assign({}, staticCfg));
          staticCfg = {
            vehicleId: 'mercedes-amg-gt', paintId: 'cyber-silver', wheelId: 'aero-blade',
            driveMode: 'SPORT', carbonSplitter: false, activeRearWing: false,
            underglow: false, cabinAmbient: false, lighting: 'cyan'
          };
          apply(staticState());
        } else {
          apply(await api('POST', '/api/session/' + sid + '/reset'));
        }
        C.toast('Build reset to showroom default');
      });
    });
    $('btnSave').addEventListener('click', saveBuildModal);
    $('btnCompare').addEventListener('click', compareBuild);
    $('btnPdf').addEventListener('click', exportPdf);
  }

  function change(option, value) {
    run(async function () {
      if (staticMode) {
        staticUndo.push(Object.assign({}, staticCfg));
        const map = { vehicle: 'vehicleId', paint: 'paintId', wheel: 'wheelId', driveMode: 'driveMode', lighting: 'lighting' };
        if (map[option]) staticCfg[map[option]] = value;
        else staticCfg[option] = value === 'true';
        apply(staticState());
        return;
      }
      apply(await api('POST', '/api/session/' + sid + '/change', { option: option, value: value }));
    });
  }

  function buildStaticPdf(cfg, q) {
    const v = STATIC_CATALOG.vehicles.find(function (x) { return x.id === cfg.vehicleId; }) || STATIC_CATALOG.vehicles[0];
    const p = STATIC_CATALOG.paints.find(function (x) { return x.id === cfg.paintId; }) || STATIC_CATALOG.paints[0];
    const w = STATIC_CATALOG.wheels.find(function (x) { return x.id === cfg.wheelId; }) || STATIC_CATALOG.wheels[0];
    const esc = function (s) { return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); };
    const rs = function (s) { return String(s).replace(/\u20B9/g, 'Rs. '); };
    const lines = [];
    let y = 760;
    const add = function (bold, size, x, txt) {
      lines.push('BT ' + (bold ? '/F2 ' : '/F1 ') + size + ' Tf ' + x + ' ' + y + ' Td (' + esc(txt) + ') Tj ET');
    };
    add(true, 18, 42, v.name + ' - Specification Sheet'); y -= 20;
    add(false, 10, 42, v.tagline + ' | ' + v.driveSide); y -= 28;
    add(true, 12, 42, 'Configuration'); y -= 18;
    [
      ['Brand / Model', v.brand + ' - ' + v.name],
      ['Body Paint', p.name + ' (' + p.finish + ')'],
      ['Wheels', w.name],
      ['Drive Mode', q.driveModeLabel],
      ['Carbon Front Splitter', cfg.carbonSplitter ? 'Yes' : 'No'],
      ['Active Rear Wing', cfg.activeRearWing ? 'Yes' : 'No'],
      ['Underglow', cfg.underglow ? 'Yes' : 'No'],
      ['Cabin Ambient Lighting', cfg.cabinAmbient ? 'Yes' : 'No'],
      ['Lighting Colour', cfg.lighting]
    ].forEach(function (r) { add(false, 10, 48, r[0] + ':'); add(false, 10, 260, r[1]); y -= 16; });
    y -= 10;
    add(true, 12, 42, 'Performance (Illustrative Simulated Values)'); y -= 18;
    [
      ['0 to 100 km/h', q.acceleration0to100.toFixed(1) + ' s'],
      ['Estimated Range', q.rangeKm + ' km'],
      ['Downforce Rating', q.downforceRating + ' / 100'],
      ['Top Speed', v.topSpeedKmh + ' km/h'],
      ['Drivetrain', v.driveTrain]
    ].forEach(function (r) { add(false, 10, 48, r[0] + ':'); add(false, 10, 260, r[1]); y -= 16; });
    y -= 12;
    add(true, 13, 42, 'Total Ex-Showroom Price: ' + rs(q.formattedPrice)); y -= 22;
    add(false, 8, 42, q.disclaimer);

    const stream = lines.join('\n');
    const objs = [
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
      '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
      '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj\n',
      '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
      '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n',
      '6 0 obj << /Length ' + stream.length + ' >> stream\n' + stream + '\nendstream endobj\n'
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objs.forEach(function (o) { offsets.push(pdf.length); pdf += o; });
    const xrefPos = pdf.length;
    pdf += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    for (let i = 1; i <= objs.length; i++) {
      pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += 'trailer << /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF';
    return new Blob([pdf], { type: 'application/pdf' });
  }

  async function exportPdf() {
    try {
      let blob;
      if (staticMode) {
        blob = buildStaticPdf(staticCfg, staticQuote(staticCfg));
      } else {
        const res = await fetch('/api/session/' + sid + '/export.pdf');
        if (!res.ok) throw new Error('PDF export failed (' + res.status + ')');
        blob = await res.blob();
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nyx-gt-specification.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      C.toast('Specification PDF downloaded');
    } catch (err) {
      console.error(err);
      C.toast(err.message || 'Could not export PDF', true);
    }
  }

  /* ---------- drawing a state ---------- */
  function mark(container, selector, test) {
    container.querySelectorAll(selector).forEach(function (b) {
      const on = test(b);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function apply(state) {
    const prevPrice = C.state ? C.state.quote.totalPrice : null;
    C.state = state;
    const cfg = state.config, q = state.quote;

    Showroom.applyConfig(cfg);

    const veh = options.vehicles.find(function (v) { return v.id === cfg.vehicleId; }) || vehicle;
    if (veh) {
      C.vehicle = veh;
      $('vehicleSelect').value = veh.id;
      $('carName').innerHTML = '';
      $('carName').appendChild(document.createTextNode(veh.name + ' '));
      $('carName').appendChild(el('span', 'rhd-pill', 'IND RHD'));
      $('carTagline').textContent = veh.tagline;
      $('specBattery').textContent = veh.batteryKwh > 0 ? veh.batteryKwh + ' kWh' : 'ICE / Petrol-Diesel';
      $('specMotor').textContent = veh.motorKw + ' kW';
      $('specSpeed').textContent = veh.topSpeedKmh + ' km/h';
      $('vehicleMeta').textContent = veh.brand + ' | ' + veh.bodyStyle.toUpperCase() + ' | ' + veh.driveTrain;
      const extUrl = 'images/cars/' + veh.id + '-ext.jpg';
      const intUrl = 'images/cars/' + veh.id + '-int.jpg';
      $('realExtImg').src = extUrl;
      $('realIntImg').src = intUrl;
      $('thumbExtImg').src = extUrl;
      $('thumbIntImg').src = intUrl;
      $('realExtCaption').textContent = veh.name;
      $('realIntCaption').textContent = veh.name + ' (Indian RHD)';
    }

    const priceEl = $('price');
    priceEl.textContent = q.formattedPrice;
    if (prevPrice !== null && prevPrice !== q.totalPrice) {
      priceEl.classList.remove('flash');
      void priceEl.offsetWidth;
      priceEl.classList.add('flash');
    }
    $('specAccel').textContent = q.acceleration0to100.toFixed(1) + ' s';
    $('specRange').textContent = q.rangeKm + ' km';
    $('specDown').textContent = q.downforceRating + ' / 100';
    $('specMode').textContent = q.driveModeLabel;
    $('disclaimer').textContent = q.disclaimer;

    mark($('presetOpts'), '.btn', function (b) {
      const p = presets.find(function (x) { return x.id === b.dataset.id; });
      return p ? configsMatch(p.config, cfg) : false;
    });
    mark($('paintOpts'), '.swatch', function (b) { return b.dataset.id === cfg.paintId; });
    const paint = options.paints.find(function (p) { return p.id === cfg.paintId; });
    $('paintName').textContent = paint ? paint.name + ' (' + paint.finish + ')' : '';
    mark($('wheelOpts'), '.btn', function (b) { return b.dataset.id === cfg.wheelId; });
    mark($('modeOpts'), '.btn', function (b) { return b.dataset.id === cfg.driveMode; });
    mark($('featureOpts'), '.btn', function (b) { return !!cfg[b.dataset.key]; });
    mark($('lightOpts'), '.btn', function (b) { return b.dataset.id === cfg.lighting; });

    const lightNote = $('lightNote');
    if (cfg.lighting === 'off' && (cfg.underglow || cfg.cabinAmbient)) {
      lightNote.textContent = 'Lighting is Off — select Cyan, Magenta, or Amber to illuminate glow strips.';
      lightNote.hidden = false;
    } else {
      lightNote.hidden = true;
    }

    $('btnUndo').disabled = state.undoDepth === 0;

    $('hudPrice').textContent = q.formattedPrice;
    $('hudSpecs').textContent = q.driveModeLabel + '  |  0-100 in ' + q.acceleration0to100.toFixed(1)
      + ' s  |  ' + q.rangeKm + ' km  |  downforce ' + q.downforceRating;

    refreshHistory();
    if (C.onRender) C.onRender(state);
  }

  async function refreshHistory() {
    try {
      const rows = await api('GET', '/api/session/' + sid + '/history');
      const ol = $('historyList');
      ol.innerHTML = '';
      if (!rows.length) { ol.appendChild(el('li', null, 'No changes yet.')); return; }
      rows.slice(0, 8).forEach(function (r) { ol.appendChild(el('li', null, r.detail)); });
    } catch (err) { console.error(err); }
  }

  async function refreshSaved() {
    try {
      const rows = await api('GET', '/api/configs');
      const box = $('savedList');
      box.innerHTML = '';
      if (!rows.length) { box.appendChild(el('p', 'opt-note', 'Nothing saved yet.')); return; }
      rows.slice(0, 6).forEach(function (r) {
        const row = el('div', 'saved-item');
        const b = el('button', 'btn saved-load');
        b.appendChild(el('span', null, r.name));
        b.appendChild(el('small', null, r.formattedPrice));
        b.title = 'Saved ' + r.createdAt + ' (UTC). Select to load.';
        b.addEventListener('click', function () {
          run(async function () {
            apply(await api('POST', '/api/session/' + sid + '/load/' + r.id));
            C.toast('Loaded ' + r.name);
          });
        });

        const del = el('button', 'btn saved-del', '\u00D7');
        del.title = 'Delete ' + r.name;
        del.setAttribute('aria-label', 'Delete ' + r.name);
        del.addEventListener('click', function () {
          run(async function () {
            await api('DELETE', '/api/configs/' + r.id);
            C.toast('Deleted ' + r.name);
            await refreshSaved();
          });
        });

        row.appendChild(b);
        row.appendChild(del);
        box.appendChild(row);
      });
    } catch (err) { console.error(err); }
  }

  /* ---------- save, compare ---------- */
  C.openModal = function (title, node) {
    $('modalTitle').textContent = title;
    const body = $('modalBody');
    body.innerHTML = '';
    body.appendChild(node);
    $('modal').hidden = false;
    $('modalClose').focus();
  };

  function saveBuildModal() {
    const form = el('form', 'save-form');
    const label = el('label', 'opt-note', 'Give your custom Nyx GT configuration a name:');
    const input = el('input', 'save-input');
    input.type = 'text';
    input.maxLength = 60;
    input.value = 'My ' + (C.vehicle ? C.vehicle.name : 'Indian RHD Build');
    input.required = true;
    input.setAttribute('aria-label', 'Build name');

    const actions = el('div', 'save-actions');
    const cancel = button('Cancel', '', function () { $('modal').hidden = true; });
    cancel.type = 'button';
    const submit = button('Save to SQLite', 'is-on', function () {});
    submit.type = 'submit';
    actions.appendChild(cancel);
    actions.appendChild(submit);

    form.appendChild(label);
    form.appendChild(input);
    form.appendChild(actions);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) return;
      $('modal').hidden = true;
      run(async function () {
        const saved = await api('POST', '/api/session/' + sid + '/save', { name: name });
        C.toast('Saved "' + saved.name + '" (' + saved.formattedPrice + ')');
        await refreshSaved();
        await refreshHistory();
      });
    });

    C.openModal('Save vehicle configuration', form);
    setTimeout(function () { input.focus(); input.select(); }, 20);
  }

  function compareBuild() {
    run(async function () {
      const d = await api('GET', '/api/session/' + sid + '/compare');
      const wrap = el('div');
      wrap.appendChild(el('p', 'cmp-summary', d.formattedDifference + ' vs ' + d.baseName));
      const table = el('table', 'cmp');
      const head = el('tr');
      ['', d.baseName, 'Your build', 'Difference'].forEach(function (h) { head.appendChild(el('th', null, h)); });
      table.appendChild(head);
      d.rows.forEach(function (r) {
        const tr = el('tr');
        tr.appendChild(el('th', null, r.label));
        tr.appendChild(el('td', null, r.base));
        tr.appendChild(el('td', null, r.build));
        const cls = r.change === 'same' ? '' : r.change === 'changed' ? 'chg' : r.change.charAt(0) === '+' ? 'up' : 'down';
        tr.appendChild(el('td', cls, r.change));
        table.appendChild(tr);
      });
      wrap.appendChild(table);
      C.openModal('Build vs base', wrap);
    });
  }

  /* ---------- static fallback for GitHub Pages (when Java backend is not running) ---------- */
  const STATIC_CATALOG = {
    vehicles: [
      { id: 'mercedes-amg-gt', brand: 'Mercedes-Benz', name: 'Mercedes-AMG GT 63', tagline: 'Indian-Spec RHD V8 Biturbo Performance Coupe', bodyStyle: 'coupe', grilleStyle: 'star', driveSide: 'Right-Hand Drive (Indian Spec)', basePrice: 30000000, formattedBasePrice: '\u20B93,00,00,000', batteryKwh: 6.1, motorKw: 430, topSpeedKmh: 315, driveTrain: '4.0L V8 Biturbo 4MATIC+ (RHD)', accel: 3.2, range: 490, df: 45 },
      { id: 'audi-rs-etron', brand: 'Audi', name: 'Audi RS e-tron GT', tagline: 'Indian-Spec RHD Quattro Electric Grand Tourer', bodyStyle: 'sedan', grilleStyle: 'audi', driveSide: 'Right-Hand Drive (Indian Spec)', basePrice: 19500000, formattedBasePrice: '\u20B91,95,00,000', batteryKwh: 93.4, motorKw: 475, topSpeedKmh: 250, driveTrain: '93.4 kWh Quattro Dual-Motor (RHD)', accel: 3.3, range: 480, df: 44 },
      { id: 'tata-safari', brand: 'Tata', name: 'Tata Safari Accomplished+', tagline: 'Indian-Spec RHD Flagship Kryotec 7-Seater SUV', bodyStyle: 'suv', grilleStyle: 'tata', driveSide: 'Right-Hand Drive (Indian Spec)', basePrice: 2734000, formattedBasePrice: '\u20B927,34,000', batteryKwh: 0, motorKw: 125, topSpeedKmh: 185, driveTrain: '2.0L Kryotec Turbo Diesel 6AT (RHD)', accel: 9.8, range: 760, df: 18 },
      { id: 'tata-harrier-ev', brand: 'Tata', name: 'Tata Harrier.ev QWD', tagline: 'Indian-Spec RHD Dual-Motor AWD Electric SUV', bodyStyle: 'suv', grilleStyle: 'tata', driveSide: 'Right-Hand Drive (Indian Spec)', basePrice: 2899000, formattedBasePrice: '\u20B928,99,000', batteryKwh: 75, motorKw: 235, topSpeedKmh: 180, driveTrain: '75 kWh Quad-Wheel-Drive Dual-Motor EV (RHD)', accel: 6.3, range: 622, df: 22 },
      { id: 'tata-curvv-ev', brand: 'Tata', name: 'Tata Curvv.ev Empowered+', tagline: 'Indian-Spec RHD Indigenous Coupe SUV EV', bodyStyle: 'suv', grilleStyle: 'tata', driveSide: 'Right-Hand Drive (Indian Spec)', basePrice: 2199000, formattedBasePrice: '\u20B921,99,000', batteryKwh: 55, motorKw: 123, topSpeedKmh: 160, driveTrain: '55 kWh Permanent Magnet FWD (RHD)', accel: 8.6, range: 585, df: 20 },
      { id: 'kia-ev6-gt', brand: 'Kia', name: 'Kia EV6 GT Line', tagline: 'Indian-Spec RHD All-Electric Performance Crossover', bodyStyle: 'suv', grilleStyle: 'kia', driveSide: 'Right-Hand Drive (Indian Spec)', basePrice: 6595000, formattedBasePrice: '\u20B965,95,000', batteryKwh: 77.4, motorKw: 239, topSpeedKmh: 192, driveTrain: '77.4 kWh Dual-Motor AWD EV (RHD)', accel: 5.2, range: 708, df: 28 },
      { id: 'hyundai-ioniq5', brand: 'Hyundai', name: 'Hyundai Ioniq 5', tagline: 'Indian-Spec RHD 800V Electric Crossover', bodyStyle: 'hatchback', grilleStyle: 'hyundai', driveSide: 'Right-Hand Drive (Indian Spec)', basePrice: 4605000, formattedBasePrice: '\u20B946,05,000', batteryKwh: 72.6, motorKw: 160, topSpeedKmh: 185, driveTrain: '72.6 kWh RWD Electric (RHD)', accel: 7.6, range: 631, df: 22 },
      { id: 'mg-cyberster', brand: 'MG', name: 'MG Cyberster', tagline: 'Indian-Spec RHD All-Electric Scissor-Door Roadster', bodyStyle: 'supercar', grilleStyle: 'mg', driveSide: 'Right-Hand Drive (Indian Spec)', basePrice: 7499000, formattedBasePrice: '\u20B974,99,000', batteryKwh: 77, motorKw: 375, topSpeedKmh: 200, driveTrain: '77 kWh Dual-Motor AWD EV (RHD)', accel: 3.2, range: 580, df: 40 },
      { id: 'maruti-swift', brand: 'Maruti Suzuki', name: 'Maruti Suzuki Swift ZXi+', tagline: 'Indian-Spec RHD City Sport Hatchback', bodyStyle: 'hatchback', grilleStyle: 'suzuki', driveSide: 'Right-Hand Drive (Indian Spec)', basePrice: 964000, formattedBasePrice: '\u20B99,64,000', batteryKwh: 0, motorKw: 60, topSpeedKmh: 165, driveTrain: '1.2L Z-Series DualJet FWD (RHD)', accel: 11.2, range: 780, df: 12 }
    ],
    paints: [
      { id: 'obsidian-matte', name: 'Obsidian Matte', hex: '#16171b', finish: 'matte', price: 0 },
      { id: 'cyber-silver', name: 'Cyber Silver Metallic', hex: '#b9c2cf', finish: 'metallic', price: 85000 },
      { id: 'electric-crimson', name: 'Electric Crimson', hex: '#d3102f', finish: 'gloss', price: 120000 },
      { id: 'neon-cobalt', name: 'Neon Cobalt', hex: '#1f4dff', finish: 'metallic', price: 120000 },
      { id: 'pearl-white', name: 'Pearl White', hex: '#f1f1ec', finish: 'pearl', price: 95000 },
      { id: 'solar-gold', name: 'Solar Gold', hex: '#d9a42a', finish: 'metallic', price: 150000 },
      { id: 'british-green', name: 'British Racing Green', hex: '#0d3b26', finish: 'metallic', price: 135000 },
      { id: 'midnight-purple', name: 'Midnight Purple', hex: '#3b125e', finish: 'metallic', price: 145000 },
      { id: 'frozen-turquoise', name: 'Frozen Turquoise', hex: '#0ea5a4', finish: 'matte', price: 160000 },
      { id: 'nardo-grey', name: 'Nardo Grey', hex: '#7a808a', finish: 'gloss', price: 110000 }
    ],
    wheels: [
      { id: 'aero-blade', name: 'Aero Blade', description: 'Standard alloy with blade-style spokes', price: 0, rangeFactor: 1.0, downforcePoints: 2, accelDeltaSeconds: 0 },
      { id: 'forged-split-spoke', name: 'Forged Split-Spoke', description: 'Lightweight forged alloy, twin-spoke pattern', price: 185000, rangeFactor: 0.99, downforcePoints: 1, accelDeltaSeconds: -0.05 },
      { id: 'track-carbon', name: 'Track Carbon', description: 'Carbon-fibre barrel, lowest unsprung weight', price: 340000, rangeFactor: 1.02, downforcePoints: 4, accelDeltaSeconds: -0.1 }
    ],
    driveModes: [
      { id: 'ECO', label: 'Eco', description: 'Smooth throttle, maximised range' },
      { id: 'SPORT', label: 'Sport', description: 'Balanced response and agile handling' },
      { id: 'TRACK', label: 'Track', description: 'Maximum power and active aero' }
    ],
    lightingColours: ['cyan', 'magenta', 'amber', 'off'],
    featurePrices: { carbonSplitter: 95000, activeRearWing: 145000, underglow: 45000, cabinAmbient: 35000 }
  };

  let staticMode = false;
  const staticUndo = [];
  let staticCfg = {
    vehicleId: 'mercedes-amg-gt', paintId: 'cyber-silver', wheelId: 'aero-blade',
    driveMode: 'SPORT', carbonSplitter: false, activeRearWing: false,
    underglow: false, cabinAmbient: false, lighting: 'cyan'
  };

  function staticQuote(cfg) {
    const v = STATIC_CATALOG.vehicles.find(function (x) { return x.id === cfg.vehicleId; }) || STATIC_CATALOG.vehicles[0];
    const p = STATIC_CATALOG.paints.find(function (x) { return x.id === cfg.paintId; }) || STATIC_CATALOG.paints[0];
    const w = STATIC_CATALOG.wheels.find(function (x) { return x.id === cfg.wheelId; }) || STATIC_CATALOG.wheels[0];
    const fp = STATIC_CATALOG.featurePrices;
    const total = v.basePrice + p.price + w.price
      + (cfg.carbonSplitter ? fp.carbonSplitter : 0)
      + (cfg.activeRearWing ? fp.activeRearWing : 0)
      + (cfg.underglow ? fp.underglow : 0)
      + (cfg.cabinAmbient ? fp.cabinAmbient : 0);
    const mf = cfg.driveMode === 'ECO' ? 1.15 : cfg.driveMode === 'TRACK' ? 0.9 : 1.0;
    const rf = cfg.driveMode === 'ECO' ? 1.12 : cfg.driveMode === 'TRACK' ? 0.85 : 1.0;
    const dfm = cfg.driveMode === 'ECO' ? 0 : cfg.driveMode === 'TRACK' ? 20 : 8;
    const accel = Math.max(2.2, Math.round((v.accel * mf + w.accelDeltaSeconds) * 10) / 10);
    const range = Math.round(v.range * rf * w.rangeFactor);
    const df = Math.min(100, v.df + w.downforcePoints + dfm + (cfg.carbonSplitter ? 12 : 0) + (cfg.activeRearWing ? 22 : 0));
    return {
      totalPrice: total, formattedPrice: inr(total), acceleration0to100: accel, rangeKm: range,
      downforceRating: df, driveModeLabel: cfg.driveMode.charAt(0) + cfg.driveMode.slice(1).toLowerCase(),
      disclaimer: 'Static GitHub Pages demo (illustrative simulated values).'
    };
  }

  function staticState() {
    return { sessionId: sid, config: Object.assign({}, staticCfg), quote: staticQuote(staticCfg), undoDepth: staticUndo.length };
  }

  /* ---------- start ---------- */
  C.init = async function () {
    sid = sessionId();
    const isStaticHost = location.hostname.endsWith('github.io') || location.protocol === 'file:';
    try {
      if (isStaticHost) throw new Error('static');
      const loaded = await Promise.all([
        api('GET', '/api/options'), api('GET', '/api/vehicle'),
        api('GET', '/api/presets'), api('GET', '/api/session/' + sid)]);
      options = loaded[0]; vehicle = loaded[1]; presets = loaded[2];
      C.options = options; C.vehicle = vehicle;
      $('carName').textContent = vehicle.name;
      $('carTagline').textContent = vehicle.tagline;
      $('specBattery').textContent = vehicle.batteryKwh + ' kWh';
      $('specMotor').textContent = vehicle.motorKw + ' kW';
      $('specSpeed').textContent = vehicle.topSpeedKmh + ' km/h';
      Showroom.setCatalog(options);
      buildControls();
      apply(loaded[3]);
      refreshSaved();
    } catch (_) {
      staticMode = true;
      options = STATIC_CATALOG;
      vehicle = STATIC_CATALOG.vehicles[0];
      presets = [
        { id: 'base-commuter', name: 'Base Commuter', description: 'Eco mode, standard alloys, basic paint', config: { paintId: 'obsidian-matte', wheelId: 'aero-blade', driveMode: 'ECO', carbonSplitter: false, activeRearWing: false, underglow: false, cabinAmbient: false, lighting: 'cyan' } },
        { id: 'street-performance', name: 'Street Performance', description: 'Sport mode, forged wheels, active rear wing', config: { paintId: 'electric-crimson', wheelId: 'forged-split-spoke', driveMode: 'SPORT', carbonSplitter: false, activeRearWing: true, underglow: false, cabinAmbient: false, lighting: 'cyan' } },
        { id: 'track-edition', name: 'Track Edition', description: 'Track mode, carbon wheels, full aero, cyan underglow', config: { paintId: 'neon-cobalt', wheelId: 'track-carbon', driveMode: 'TRACK', carbonSplitter: true, activeRearWing: true, underglow: true, cabinAmbient: false, lighting: 'cyan' } }
      ];
      C.options = options; C.vehicle = vehicle;
      Showroom.setCatalog(options);
      buildControls();
      apply(staticState());
      const st = $('apiStatus');
      if (st) { st.textContent = 'Static Demo (GitHub Pages)'; st.className = 'status ok'; }
    }
  };
})();
