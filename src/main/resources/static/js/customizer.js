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
        run(async function () { apply(await api('POST', '/api/session/' + sid + '/preset/' + p.id)); });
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
      run(async function () { apply(await api('POST', '/api/session/' + sid + '/undo')); });
    });
    $('btnReset').addEventListener('click', function () {
      run(async function () {
        apply(await api('POST', '/api/session/' + sid + '/reset'));
        C.toast('Build reset to showroom default');
      });
    });
    $('btnSave').addEventListener('click', saveBuildModal);
    $('btnCompare').addEventListener('click', compareBuild);
    $('btnPdf').addEventListener('click', exportPdf);
  }

  function change(option, value) {
    run(async function () {
      apply(await api('POST', '/api/session/' + sid + '/change', { option: option, value: value }));
    });
  }

  async function exportPdf() {
    try {
      const res = await fetch('/api/session/' + sid + '/export.pdf');
      if (!res.ok) throw new Error('PDF export failed (' + res.status + ')');
      const blob = await res.blob();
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

  /* ---------- start ---------- */
  C.init = async function () {
    sid = sessionId();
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
  };
})();
