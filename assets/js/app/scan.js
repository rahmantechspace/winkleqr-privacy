// Scan panel: camera or image -> browser BarcodeDetector -> result card. No frame ever leaves the page.
import { createDetector, detectInImage } from '../lib/qr/detect.js';
import { $ } from '../lib/dom.js';
import { renderResult } from './result.js';

const SCAN_INTERVAL_MS = 160;

export function initScan() {
  const video = $('#camera');
  const viewfinder = $('#viewfinder');
  const toggle = $('#camera-toggle');
  const fileInput = $('#image-input');
  const error = $('#scan-error');
  const resultBox = $('#scan-result');

  let stream = null;
  let timer = null;
  let lastValue = null;

  const showError = (message) => {
    error.textContent = message;
    error.hidden = !message;
  };

  const detectorReady = createDetector().then((detector) => {
    if (!detector) {
      toggle.disabled = true;
      fileInput.disabled = true;
      fileInput.closest('label').setAttribute('aria-disabled', 'true');
      showError(
        "This browser can't read codes on its own yet. Chrome or Edge (on Android, Windows, Mac or ChromeOS) and " +
          'Samsung Internet can. Making codes works everywhere.',
      );
    }
    return detector;
  });

  function show(code) {
    if (!code) return;
    if (code.rawValue === lastValue) return; // the camera sees the same code many times a second
    lastValue = code.rawValue;
    renderResult(resultBox, code);
    navigator.vibrate?.(40);
  }

  async function start() {
    const detector = await detectorReady;
    if (!detector) return;
    showError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      showError('Camera access needs a secure (https) page and a browser that supports it.');
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    } catch (e) {
      showError(
        e?.name === 'NotAllowedError'
          ? 'Camera permission was refused. You can still read a picture, or allow the camera in your browser settings.'
          : 'No camera could be opened. You can still read a picture instead.',
      );
      return;
    }
    video.srcObject = stream;
    await video.play().catch(() => {});
    viewfinder.classList.add('live');
    toggle.textContent = 'Stop camera';
    lastValue = null;

    const tick = async () => {
      if (!stream) return;
      if (video.readyState >= 2) {
        try {
          const [code] = await detector.detect(video);
          show(code);
        } catch { /* a dropped frame is fine; try the next one */ }
      }
      timer = setTimeout(tick, SCAN_INTERVAL_MS);
    };
    tick();
  }

  function stop() {
    clearTimeout(timer);
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
    viewfinder.classList.remove('live');
    toggle.textContent = 'Start camera';
  }

  async function readImage(blob) {
    const detector = await detectorReady;
    if (!detector || !blob) return;
    showError('');
    try {
      const code = await detectInImage(detector, blob);
      if (!code) {
        showError('No code found in that picture. Try a sharper or closer image.');
        return;
      }
      lastValue = null;
      show(code);
    } catch {
      showError("That file couldn't be opened as an image.");
    }
  }

  toggle.addEventListener('click', () => (stream ? stop() : start()));
  fileInput.addEventListener('change', () => {
    readImage(fileInput.files[0]);
    fileInput.value = '';
  });
  document.addEventListener('paste', (event) => {
    if ($('#panel-scan').hidden) return;
    const item = [...(event.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
    if (item) readImage(item.getAsFile());
  });
  // Release the camera when the tab is hidden; it is never left running in the background.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });

  return { onVisibilityChange: (visible) => { if (!visible) stop(); } };
}
