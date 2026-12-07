/* Camera views, zoom controls, blueprint toggle, VR/AR mode switching and webcam overlay. */
(function () {
  'use strict';

  const Cam = {};
  window.Cam = Cam;
  const $ = function (id) { return document.getElementById(id); };
  let stream = null;
  let mode = 'vr';
  let useFrontCam = false;
  let tourTimer = null;

  function setPressed(btn, on) {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
  }

  /* ---------- views and toggles ---------- */
  function wireViews() {
    const buttons = document.querySelectorAll('[data-view]');
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        Showroom.setView(b.dataset.view);
        buttons.forEach(function (o) { o.classList.toggle('is-on', o === b); });
        $('hint').textContent = b.dataset.view === 'cockpit'
          ? 'Drag to look around the cabin.'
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
  }

  /* ---------- webcam ---------- */
  function stopWebcam() {
    if (stream) {
      stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null;
    }
    const v = $('arVideo');
    v.srcObject = null;
    v.hidden = true;
  }

  function showDemoBackground(reason) {
    $('arVideo').hidden = true;
    $('arDemo').hidden = false;
    $('arStatus').textContent = reason + ' Showing demo backdrop instead.';
  }

  async function startWebcam() {
    stopWebcam();
    $('arStatus').textContent = 'Requesting camera access';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showDemoBackground('This browser cannot open a webcam (requires https or localhost).');
      return;
    }
    try {
      const facing = useFrontCam ? 'user' : 'environment';
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing }, audio: false
        });
      } catch (_) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      if (mode !== 'ar') { stopWebcam(); return; }
      const v = $('arVideo');
      v.muted = true;
      v.playsInline = true;
      v.autoplay = true;
      v.removeAttribute('hidden');
      v.hidden = false;
      v.style.display = 'block';
      v.classList.toggle('is-front', useFrontCam);
      v.srcObject = stream;
      $('arDemo').hidden = true;
      v.onloadedmetadata = function () { v.play().catch(function () {}); };
      await v.play().catch(function () { /* muted autoplay allowed */ });
      $('arStatus').textContent = 'Live camera active. Drag to rotate or tap to place car.';
    } catch (err) {
      console.warn('Webcam unavailable:', err);
      const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      showDemoBackground(denied ? 'Camera permission was denied.' : 'No camera device could be opened.');
    }
  }

  /* ---------- VR / AR / Real Photos mode ---------- */
  function setMode(next) {
    if (next === mode) return;
    mode = next;
    const ar = mode === 'ar';
    const photos = mode === 'photos';
    document.body.classList.toggle('mode-ar', ar);
    document.body.classList.toggle('mode-vr', mode === 'vr');
    document.body.classList.toggle('mode-photos', photos);
    setPressed($('modeVr'), mode === 'vr');
    setPressed($('modeAr'), ar);
    setPressed($('modePhotos'), photos);
    $('arControls').hidden = !ar;
    $('arHud').hidden = !ar;
    $('photoStage').hidden = !photos;
    Showroom.setMode(ar ? 'ar' : 'vr');
    if (ar) {
      Showroom.setXray(false);
      Showroom.setStereoVR(false);
      document.body.classList.remove('stereo-vr');
      setPressed($('btnStereoVr'), false);
      $('btnStereoVr').textContent = 'Stereo VR: off';
      setPressed($('btnXray'), false);
      $('btnXray').textContent = 'Blueprint: off';
      $('arRotate').value = String(Math.round(((Showroom.getCarYaw() % 6.2832) + 6.2832) % 6.2832 * 180 / Math.PI));
      $('arScale').value = '100';
      $('arPosX').value = '0';
      $('arPosY').value = '0';
      $('arTilt').value = '16';
      Showroom.setArGrid(true);
      Showroom.setArPlacement(true);
      Showroom.landCarAt(0, 0);
      setPressed($('arLandBtn'), true);
      setPressed($('arScanBtn'), false);
      setPressed($('arGridBtn'), true);
      $('arGridBtn').textContent = 'Grid: on';
      setPressed($('arPlaceBtn'), true);
      $('arPlaceBtn').textContent = 'Tap place: on';
      startWebcam();
    } else {
      stopWebcam();
      $('arDemo').hidden = true;
    }
  }

  function wireModes() {
    $('modeVr').addEventListener('click', function () { setMode('vr'); });
    $('modeAr').addEventListener('click', function () { setMode('ar'); });
    $('modePhotos').addEventListener('click', function () { setMode('photos'); });
    $('thumbExtBtn').addEventListener('click', function () { setMode('photos'); });
    $('thumbIntBtn').addEventListener('click', function () { setMode('photos'); });
    $('arRotate').addEventListener('input', function (e) {
      Showroom.setCarYaw(Number(e.target.value) * Math.PI / 180);
    });
    $('arScale').addEventListener('input', function (e) {
      Showroom.setCarScale(Number(e.target.value) / 100);
    });
    function updateArOffset() {
      Showroom.setCarOffset(Number($('arPosX').value) / 100, Number($('arPosY').value) / 100);
    }
    $('arPosX').addEventListener('input', updateArOffset);
    $('arPosY').addEventListener('input', updateArOffset);
    $('arTilt').addEventListener('input', function (e) {
      Showroom.setArTilt(e.target.value);
    });
    let arGridOn = true, arPlaceOn = true;
    $('arGridBtn').addEventListener('click', function () {
      arGridOn = !arGridOn;
      Showroom.setArGrid(arGridOn);
      setPressed($('arGridBtn'), arGridOn);
      $('arGridBtn').textContent = 'Grid: ' + (arGridOn ? 'on' : 'off');
    });
    $('arPlaceBtn').addEventListener('click', function () {
      arPlaceOn = !arPlaceOn;
      Showroom.setArPlacement(arPlaceOn);
      setPressed($('arPlaceBtn'), arPlaceOn);
      $('arPlaceBtn').textContent = 'Tap place: ' + (arPlaceOn ? 'on' : 'off');
    });
    $('arLandBtn').addEventListener('click', function () {
      Showroom.landCarAt(0, 0);
      setPressed($('arLandBtn'), true);
      setPressed($('arScanBtn'), false);
      $('arStatus').textContent = 'Car landed on surface. Drag to rotate or tap elsewhere to move.';
    });
    $('arScanBtn').addEventListener('click', function () {
      Showroom.setArScanning(true);
      setPressed($('arLandBtn'), false);
      setPressed($('arScanBtn'), true);
      $('arStatus').textContent = 'Scanning surface — tap anywhere on a flat surface to land the car.';
    });
    $('arFlipCam').addEventListener('click', function () {
      useFrontCam = !useFrontCam;
      $('arFlipCam').textContent = useFrontCam ? 'Camera: Front' : 'Camera: Rear / World';
      if (mode === 'ar') startWebcam();
    });
    Showroom.onArLand = function () {
      setPressed($('arLandBtn'), true);
      setPressed($('arScanBtn'), false);
      $('arStatus').textContent = 'Car landed on surface! Drag to orbit or tap to reposition.';
    };
    $('arReset').addEventListener('click', function () {
      $('arRotate').value = '45';
      $('arScale').value = '100';
      $('arPosX').value = '0';
      $('arPosY').value = '0';
      $('arTilt').value = '16';
      Showroom.setCarYaw(45 * Math.PI / 180);
      Showroom.setCarScale(1);
      Showroom.setCarOffset(0, 0);
      Showroom.setArTilt(16);
      Showroom.landCarAt(0, 0);
      Showroom.setView('threeQuarter');
    });
    window.addEventListener('pagehide', stopWebcam);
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
    Showroom.supportsAR().then(function (ok) {
      if (!ok) return;
      const b = $('btnXrAr');
      b.hidden = false;
      b.addEventListener('click', function () {
        setMode('ar');
        Showroom.enterAR().catch(function (err) { Customizer.toast('Could not start WebXR AR: ' + err.message, true); });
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
