/* Start-up, hotspots and the shared modal. */
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  const statusEl = $('apiStatus');

  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.className = 'status ' + (kind || '');
  }

  /* ---------- hotspots ---------- */
  const HOTSPOTS = [
    { id: 'hs-battery', label: 'Battery Core', text: function () {
      const v = Customizer.vehicle;
      return v.batteryKwh + ' kWh liquid-cooled pack mounted flat under the floor. Keeping the heaviest part low '
        + 'lowers the centre of gravity and helps the car stay planted in corners. Cell layout shown in blueprint mode.'; } },
    { id: 'hs-wing', label: 'Aero Wing', text: function () {
      const s = Customizer.state;
      const on = s && s.config.activeRearWing;
      return on
        ? 'The active rear wing is fitted. Its angle follows the drive mode: nearly flat in Eco, steeper in Sport and '
          + 'steepest in Track. Current downforce rating: ' + s.quote.downforceRating + ' out of 100.'
        : 'No active rear wing fitted. Turn on "Active rear wing" in Features to add it. The small fixed ducktail '
          + 'spoiler stays on every build.'; } },
    { id: 'hs-wheel', label: 'Forged Wheels', text: function () {
      const s = Customizer.state, o = Customizer.options;
      const w = o.wheels.find(function (x) { return x.id === s.config.wheelId; });
      return w.name + ': ' + w.description + '. Brake discs and red calipers sit behind the spokes.'; } },
    { id: 'hs-led', label: 'LED Matrix', text: function () {
      return 'Slim LED headlight units with a cyan light signature. Each strip is built from many small emitters '
        + 'so sections can dim or sharpen individually (illustrative description for this demo).'; } }
  ];

  const hotspotButtons = [];
  let openSpot = null;

  function buildHotspots() {
    const box = $('hotspots');
    HOTSPOTS.forEach(function (h) {
      const b = document.createElement('button');
      b.className = 'hotspot';
      b.setAttribute('aria-label', h.label);
      b.title = h.label;
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        openSpot = h;
        showSpot();
      });
      box.appendChild(b);
      hotspotButtons.push(b);
    });
    $('hotspotClose').addEventListener('click', function () { openSpot = null; $('hotspotInfo').hidden = true; });
  }

  function showSpot() {
    if (!openSpot) return;
    $('hotspotTitle').textContent = openSpot.label;
    $('hotspotBody').textContent = openSpot.text();
    $('hotspotInfo').hidden = false;
  }

  function updateHotspots() {
    const show = Cam.getMode() === 'vr' && Showroom.getView() !== 'cockpit';
    HOTSPOTS.forEach(function (h, i) {
      const b = hotspotButtons[i];
      const p = show ? Showroom.project(h.id) : null;
      if (!p || !p.visible) { b.style.display = 'none'; return; }
      b.style.display = '';
      b.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
    });
  }

  /* ---------- modal ---------- */
  function closeModal() { $('modal').hidden = true; }

  function wireModal() {
    $('modalClose').addEventListener('click', closeModal);
    $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) closeModal(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeModal(); openSpot = null; $('hotspotInfo').hidden = true; }
    });
  }

  /* ---------- start ---------- */
  async function start() {
    try {
      Showroom.init($('stage'));
    } catch (err) {
      console.error(err);
      $('carTagline').textContent = 'WebGL could not start in this browser.';
      setStatus('WebGL unavailable', 'err');
      return;
    }
    Cam.init();
    buildHotspots();
    wireModal();
    Showroom.onFrame = updateHotspots;
    Customizer.onRender = showSpot;

    try {
      await Customizer.init();
      setStatus('Java API connected', 'ok');
    } catch (err) {
      console.error(err);
      $('carTagline').textContent = 'Backend not reachable. Start it with: mvn spring-boot:run';
      setStatus('Java API offline', 'err');
    }
  }

  start();
})();
