/* Camera views, zoom controls, blueprint toggle, VR Walkaround, Stereo VR, Gyro, and Real Photos mode. */
(function () {
  'use strict';

  const Cam = {};
  window.Cam = Cam;
  const $ = function (id) { return document.getElementById(id); };
  let mode = 'vr';
  let tourTimer = null;
  let gyroOn = false;

  function setPressed(btn, on) {
    if (!btn) return;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
  }

  /* ---------- views and VR toggles ---------- */
  function wireViews() {
    const buttons = document.querySelectorAll('[data-view]');
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        Showroom.setView(b.dataset.view);
        buttons.forEach(function (o) { o.classList.toggle('is-on', o === b); });
        $('hint').textContent = b.dataset.view === 'cockpit'
          ? 'Indian RHD Cockpit: Drag to look around the cabin.'
          : 'Drag to orbit. Scroll or +/- to zoom. Select a glowing marker for engineering notes.';
      });
    });

    $('btnZoomIn').addEventListener('click', function () { Showroom.zoomBy(0.84); });
    $('btnZoomOut').addEventListener('click', function () { Showroom.zoomBy(1.19); });

    $('btnXray').addEventListener('click', function () {
      const on = !Showroom.isXray();
      Showroom.setXray(on);
      setPressed($('btnXray'), on);
      $('btnXray').textContent = 'Blueprint: ' + (on ? 'on' : 'off');
    });

    const rot = $('btnRotate');
    rot.addEventListener('click', function () {
      Showroom.setAutoRotate(!Showroom.isAutoRotating());
    });
    Showroom.onAutoRotateChange = function (on) {
      setPressed(rot, on);
      rot.textContent = 'Auto rotate: ' + (on ? 'on' : 'off');
    };

    const walkBtn = $('btnWalkVr');
    walkBtn.addEventListener('click', function () {
      if (mode !== 'vr') setMode('vr');
      const on = !Showroom.isWalkVR();
      Showroom.setWalkVR(on);
      setPressed(walkBtn, on);
      walkBtn.textContent = 'Walk VR: ' + (on ? 'on' : 'off');
      $('hint').textContent = on
        ? 'VR Walkaround: Use W/A/S/D or Arrow keys to walk around the car, drag to look 360°.'
        : 'Drag to orbit. Scroll or +/- to zoom. Select a glowing marker for engineering notes.';
    });

    const stereoBtn = $('btnStereoVr');
    stereoBtn.addEventListener('click', function () {
      if (mode !== 'vr') setMode('vr');
      const on = !Showroom.isStereoVR();
      Showroom.setStereoVR(on);
      document.body.classList.toggle('stereo-vr', on);
      setPressed(stereoBtn, on);
      stereoBtn.textContent = 'Stereo VR: ' + (on ? 'on' : 'off');
    });

    const gyroBtn = $('btnGyroVr');
    if (gyroBtn) {
      gyroBtn.addEventListener('click', async function () {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          try { await DeviceOrientationEvent.requestPermission(); } catch (_) { /* ignore */ }
        }
        gyroOn = !gyroOn;
        Showroom.setGyroVR(gyroOn);
        setPressed(gyroBtn, gyroOn);
        gyroBtn.textContent = 'Gyro: ' + (gyroOn ? 'on' : 'off');
      });
    }

    const tourBtn = $('btnTour');
    tourBtn.addEventListener('click', function () {
      if (mode !== 'vr') setMode('vr');
      const on = !tourTimer;
      setPressed(tourBtn, on);
      tourBtn.textContent = 'Tour: ' + (on ? 'on' : 'off');
      if (on) {
        const seq = ['threeQuarter', 'wheel', 'rear', 'cockpit'];
        let idx = 0;
        tourTimer = setInterval(function () {
          idx = (idx + 1) % seq.length;
          Showroom.setView(seq[idx]);
          buttons.forEach(function (o) { o.classList.toggle('is-on', o.dataset.view === seq[idx]); });
        }, 4200);
      } else {
        clearInterval(tourTimer);
        tourTimer = null;
      }
    });

    const beamsBtn = $('btnBeams');
    beamsBtn.addEventListener('click', function () {
      const on = !Showroom.isBeams();
      Showroom.setBeams(on);
      setPressed(beamsBtn, on);
      beamsBtn.textContent = 'Beams: ' + (on ? 'on' : 'off');
    });

    const themeBtn = $('btnTheme');
    themeBtn.addEventListener('click', function () {
      const label = Showroom.cycleTheme();
      themeBtn.textContent = 'Studio: ' + label;
    });

    const spinBtn = $('btnSpinSpeed');
    if (spinBtn) {
      spinBtn.addEventListener('click', function () {
        spinBtn.textContent = 'Spin: ' + Showroom.cycleSpinSpeed();
      });
    }

    $('btnRev').addEventListener('click', function () {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        const isEv = Customizer.vehicle && Customizer.vehicle.batteryKwh > 20;
        osc1.type = isEv ? 'sine' : 'sawtooth';
        osc2.type = isEv ? 'triangle' : 'square';
        const now = ctx.currentTime;
        osc1.frequency.setValueAtTime(isEv ? 140 : 58, now);
        osc1.frequency.exponentialRampToValueAtTime(isEv ? 520 : 185, now + 0.55);
        osc1.frequency.exponentialRampToValueAtTime(isEv ? 160 : 65, now + 1.35);
        osc2.frequency.setValueAtTime(isEv ? 280 : 116, now);
        osc2.frequency.exponentialRampToValueAtTime(isEv ? 1040 : 370, now + 0.55);
        osc2.frequency.exponentialRampToValueAtTime(isEv ? 320 : 130, now + 1.35);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
        osc1.connect(gain); osc2.connect(gain); gain.connect(ctx.destination);
        osc1.start(now); osc2.start(now);
        osc1.stop(now + 1.45); osc2.stop(now + 1.45);
        Customizer.toast(isEv ? 'EV Dual-Motor Whine' : 'V8 / Turbo Engine Rev');
      } catch (_) { Customizer.toast('Audio blocked by browser', true); }
    });

    $('btnSnap').addEventListener('click', function () {
      const canvas = document.querySelector('#stage canvas');
      if (!canvas) return;
      requestAnimationFrame(function () {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = (Customizer.vehicle ? Customizer.vehicle.id : 'vr-car') + '-showroom.png';
        a.click();
        Customizer.toast('Showroom snapshot saved!');
      });
    });
  }

  /* ---------- VR / Real Photos mode ---------- */
  function setMode(next) {
    if (next === mode) return;
    mode = next;
    const photos = mode === 'photos';
    document.body.classList.toggle('mode-vr', mode === 'vr');
    document.body.classList.toggle('mode-photos', photos);
    setPressed($('modeVr'), mode === 'vr');
    setPressed($('modePhotos'), photos);
    $('photoStage').hidden = !photos;
    Showroom.setMode('vr');
  }

  function wireModes() {
    $('modeVr').addEventListener('click', function () { setMode('vr'); });
    $('modePhotos').addEventListener('click', function () { setMode('photos'); });
    $('thumbExtBtn').addEventListener('click', function () { setMode('photos'); });
    $('thumbIntBtn').addEventListener('click', function () { setMode('photos'); });
  }

  function wireXr() {
    Showroom.supportsXR().then(function (ok) {
      if (!ok) return;
      const b = $('btnXr');
      b.hidden = false;
      b.addEventListener('click', function () {
        setMode('vr');
        Showroom.enterXR().catch(function (err) { Customizer.toast('Could not start VR: ' + err.message, true); });
      });
    });
  }

  Cam.init = function () {
    wireViews();
    wireModes();
    wireXr();
  };
  Cam.getMode = function () { return mode; };
})();
