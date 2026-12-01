import { drawBird } from './birds.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const ui = Object.fromEntries(['camera', 'view', 'status', 'shape', 'hint', 'pause'].map(id => [id, document.getElementById(id)]));
const video = document.querySelector('video');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const touchDisplay = matchMedia('(pointer: coarse)');
const palettes = { gold: '#ffce84', white: '#fff9ec' };
const tau = Math.PI * 2;
const mix = (a, b, factor) => a + (b - a) * factor;
const stars = Array.from({ length: 570 }, () => [Math.random(), Math.random(), Math.random()]);
const flock = Array.from({ length: 168 }, (_, i) => ({
  a: Math.random() * tau, r: Math.sqrt(Math.random()), phase: Math.random() * tau,
  arm: i % 5, depth: Math.random(), profile: i % 3 === 0,
  x: 0, y: 0, vx: 0, vy: 0, flightX: 0, flightY: 0, heading: 0, bank: 0
}));
const target = { x: .5, y: .48, active: false };
let width, height, dpr, background, frame = 0, last = 0, time = 0;
let pattern = 'orbit', fallback = 'orbit', palette = 'gold', paused = reducedMotion.matches;
let cx = .5, cy = .48, velocity = 0;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  const pixelBudget = touchDisplay.matches ? 950_000 : 2_400_000;
  dpr = Math.min(devicePixelRatio, 2, Math.sqrt(pixelBudget / Math.max(1, width * height)));
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  background = document.createElement('canvas');
  background.width = Math.ceil(width);
  background.height = Math.ceil(height);
  const sky = background.getContext('2d');
  sky.fillStyle = '#060710';
  sky.fillRect(0, 0, width, height);
  for (const [x, y, size, color] of [
    [.42, .55, .65, '#24224f'], [.78, .22, .45, '#23183a'], [.25, .76, .34, '#131d38']
  ]) {
    const glow = sky.createRadialGradient(width * x, height * y, 0, width * x, height * y, Math.max(width, height) * size);
    glow.addColorStop(0, color);
    glow.addColorStop(1, '#08091400');
    sky.fillStyle = glow;
    sky.fillRect(0, 0, width, height);
  }
  for (const [x, y, light] of stars) {
    sky.fillStyle = `rgba(201,207,255,${.08 + light ** 3 * .45})`;
    const size = .5 + light ** 5 * 1.5;
    sky.fillRect(x * width, y * height, size, size);
  }
  if (!frame) draw(performance.now(), true);
}

function geometry(p, radius) {
  const turn = p.a + time * .19;
  switch (pattern) {
    case 'vortex': {
      const curl = p.arm * tau / 5 + p.r * 6.5 - time * 1.5 + Math.sin(p.phase) * .19;
      return [Math.cos(curl) * p.r * radius, Math.sin(curl) * p.r * radius, curl + .95];
    }
    case 'bloom': {
      const petal = (.42 + .53 * Math.abs(Math.sin(turn * 3))) * radius * (.65 + p.r * .38);
      const pulse = 1 + Math.sin(time * 2 + p.r * 8) * .07;
      return [Math.cos(turn) * petal * pulse, Math.sin(turn) * petal * pulse, turn];
    }
    case 'wave': {
      const x = Math.cos(p.a) * p.r * radius * 1.1;
      const phase = x / radius * 4.3 + time * 1.7;
      const y = Math.sin(phase) * radius * .24 + (p.arm - 2) * radius * .14 + Math.sin(p.phase) * radius * .065;
      return [x, y, Math.atan(Math.cos(phase))];
    }
    default: {
      const angle = turn + p.arm * .064;
      const r = radius * (.22 + p.r * .73);
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r * .53;
      return [x - y * .33, y + x * .27, angle + Math.PI / 2];
    }
  }
}

function draw(now, snap = false) {
  frame = 0;
  const elapsed = snap ? 16.67 : Math.max(0, now - (last || now - 16.67));
  const step = Math.min(2, Math.max(.2, elapsed / 16.67));
  last = now;
  if (!paused && !snap) time += Math.min(elapsed, 120) / 1000;
  const nextX = target.active ? target.x : .5 + Math.sin(time * .52) * .09;
  const nextY = target.active ? target.y : .48 + Math.sin(time * .71) * .055;
  velocity = mix(velocity, Math.hypot(cx - nextX, cy - nextY), .08 * step);
  const previousX = cx;
  const previousY = cy;
  const response = snap ? 1 : 1 - (target.active ? .38 : .91) ** step;
  cx = mix(cx, nextX, response);
  cy = mix(cy, nextY, response);
  const driftX = (cx - previousX) * width;
  const driftY = (cy - previousY) * height;
  ctx.drawImage(background, 0, 0, width, height);
  const radius = Math.min(width, height) * (.39 + Math.min(.07, velocity * .2));
  const color = palettes[palette];
  const count = width < 560 ? 76 : touchDisplay.matches ? 104 : flock.length;
  const scale = Math.max(.78, Math.min(1.25, Math.min(width, height) / 570));
  for (let i = 0; i < count; i++) {
    const p = flock[i];
    const [x, y, angle] = geometry(p, radius);
    const tx = width * cx + x;
    const ty = height * cy + y;
    if (snap || !p.x || paused) {
      p.x = tx;
      p.y = ty;
      p.vx = p.vy = 0;
    } else {
      // Move the formation's center immediately. Springs still shape the flock around it.
      p.x += driftX;
      p.y += driftY;
      const damping = .76 ** step;
      p.vx = (p.vx + (tx - p.x) * .05 * step) * damping;
      p.vy = (p.vy + (ty - p.y) * .05 * step) * damping;
      p.x += p.vx * step;
      p.y += p.vy * step;
    }
    const steering = 1 - .83 ** step;
    p.flightX = mix(p.flightX, p.vx + driftX / step, steering);
    p.flightY = mix(p.flightY, p.vy + driftY / step, steering);
    const speed = Math.hypot(p.flightX, p.flightY);
    const direction = snap || paused ? angle + Math.PI / 2
      : speed > .65 ? Math.atan2(p.flightX, -p.flightY) : p.heading;
    const turn = Math.atan2(Math.sin(direction - p.heading), Math.cos(direction - p.heading));
    p.heading += snap || paused ? turn : Math.max(-.13 * step, Math.min(.13 * step, turn));
    p.bank = mix(p.bank, Math.max(-1, Math.min(1, turn * .55)), .09 * step);
    const phase = time * (9 + p.depth * 4) + p.phase;
    const glide = .5 + .5 * Math.sin(time * (1.05 + p.depth) + p.phase);
    const beat = .52 + glide * .4;
    drawBird(ctx, {
      x: p.x,
      y: p.y + Math.sin(phase) * beat * 1.5,
      heading: p.heading,
      bank: p.bank,
      phase,
      beat,
      size: (4.5 + p.depth ** 1.45 * 19 + Math.min(speed, 6) * .3) * scale,
      light: .35 + p.depth * .63,
      profile: p.profile
    }, color);
  }
  if (!paused) frame = requestAnimationFrame(draw);
}

function refresh() {
  if (paused && background) draw(performance.now(), true);
}

function selectPattern(value, manual = false) {
  if (manual) fallback = value;
  if (pattern === value) return;
  pattern = value;
  ui.shape.textContent = value[0].toUpperCase() + value.slice(1);
  document.querySelectorAll('[data-pattern]').forEach(button => button.setAttribute('aria-pressed', button.dataset.pattern === value));
  refresh();
}

function move(event) {
  if (stream && tracked) return;
  const bounds = canvas.getBoundingClientRect();
  target.x = Math.max(.04, Math.min(.96, (event.clientX - bounds.left) / width));
  target.y = Math.max(.04, Math.min(.96, (event.clientY - bounds.top) / height));
  target.active = true;
  refresh();
}

canvas.addEventListener('pointerdown', event => {
  canvas.setPointerCapture(event.pointerId);
  move(event);
});
canvas.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse' || canvas.hasPointerCapture(event.pointerId)) move(event);
});
const releasePointer = () => { if (!tracked) target.active = false; };
for (const event of ['pointerleave', 'pointerup', 'pointercancel']) canvas.addEventListener(event, releasePointer);
document.querySelectorAll('[data-pattern]').forEach(button => button.onclick = () => selectPattern(button.dataset.pattern, true));
document.querySelectorAll('[data-light]').forEach(button => button.onclick = () => {
  palette = button.dataset.light;
  document.querySelectorAll('[data-light]').forEach(item => item.setAttribute('aria-pressed', item === button));
  refresh();
});
function setPaused(value) {
  paused = value;
  ui.pause.textContent = paused ? 'Play' : 'Pause';
  ui.pause.setAttribute('aria-pressed', paused);
  if (paused) {
    cancelAnimationFrame(frame);
    frame = 0;
  } else if (!frame && background) {
    last = 0;
    frame = requestAnimationFrame(draw);
  }
}
ui.pause.onclick = () => setPaused(!paused);
setPaused(paused);
function followMotionPreference(event) {
  setPaused(event.matches);
}
if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', followMotionPreference);
else reducedMotion.addListener(followMotionPreference);

const cdn = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304';
const model = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
let stream, tracker, pendingTracker, cameraFrame, tracked = false, generation = 0, starting = false;

function loadTracker() {
  pendingTracker ??= import(cdn + '/vision_bundle.mjs').then(async ({ FilesetResolver, HandLandmarker }) => {
    const files = await FilesetResolver.forVisionTasks(cdn + '/wasm');
    return HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: model }, runningMode: 'VIDEO', numHands: 1
    });
  }).catch(error => {
    pendingTracker = undefined;
    throw error;
  });
  return pendingTracker;
}

const usesVideoFrames = typeof video.requestVideoFrameCallback === 'function' &&
  typeof video.cancelVideoFrameCallback === 'function';

function scheduleDetection(callback) {
  return usesVideoFrames ? video.requestVideoFrameCallback(callback) : requestAnimationFrame(callback);
}

function stopCamera(message = 'Pointer mode') {
  generation++;
  starting = false;
  if (cameraFrame !== undefined) {
    if (usesVideoFrames) video.cancelVideoFrameCallback(cameraFrame);
    else cancelAnimationFrame(cameraFrame);
    cameraFrame = undefined;
  }
  stream?.getTracks().forEach(track => track.stop());
  stream = undefined;
  video.srcObject = null;
  ui.view.hidden = true;
  tracked = target.active = false;
  selectPattern(fallback);
  ui.camera.textContent = 'Enable camera';
  ui.camera.setAttribute('aria-pressed', 'false');
  ui.hint.textContent = 'Move your mouse or drag on the canvas';
  ui.status.textContent = message;
}

function classify(hand) {
  const aspect = video.videoWidth / video.videoHeight;
  const delta = (a, b) => [(hand[a].x - hand[b].x) * aspect, hand[a].y - hand[b].y];
  const distance = (a, b) => Math.hypot(...delta(a, b));
  const palm = Math.max(distance(0, 9), distance(5, 17), .001);
  if (distance(4, 8) / palm < (pattern === 'vortex' ? .32 : .23)) return 'vortex';

  const extended = (base, joint, tip) => {
    const [ax, ay] = delta(joint, base);
    const [bx, by] = delta(tip, joint);
    const length = Math.hypot(ax, ay) * Math.hypot(bx, by);
    return length > 0 && (ax * bx + ay * by) / length > .68 &&
      distance(0, tip) > distance(0, joint) * 1.1;
  };
  const index = extended(5, 6, 8);
  const middle = extended(9, 10, 12);
  const ring = extended(13, 14, 16);
  const pinky = extended(17, 18, 20);
  if (index && middle && ring && pinky) return 'bloom';
  if (index && middle && !ring && !pinky) return 'wave';
  if (index && !middle && !ring && !pinky) return 'orbit';
  return null;
}

function steerHand(hand, firstSample) {
  // The palm stays in the same place when fingers curl or extend.
  const x = (hand[0].x + hand[5].x + hand[9].x + hand[17].x) / 4;
  const y = (hand[0].y + hand[5].y + hand[9].y + hand[17].y) / 4;
  const map = value => Math.max(.04, Math.min(.96, (value - .5) * 1.65 + .5));
  const nextX = map(1 - x);
  const nextY = map(y);
  const distance = Math.hypot(nextX - target.x, nextY - target.y);
  if (!firstSample && distance < .008) return;
  const response = firstSample ? 1 : Math.min(.84, .3 + distance * 5);
  target.x = mix(target.x, nextX, response);
  target.y = mix(target.y, nextY, response);
}

async function toggleCamera() {
  if (stream || starting) {
    stopCamera();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    stopCamera('Camera requires HTTPS and a supported browser.');
    return;
  }
  const attempt = ++generation;
  starting = true;
  ui.status.textContent = 'Starting camera…';
  ui.camera.textContent = 'Cancel';
  try {
    const input = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: 'user', frameRate: { ideal: 30, max: 30 }, width: { ideal: 480 }, height: { ideal: 360 } }
    });
    if (attempt !== generation) {
      input.getTracks().forEach(track => track.stop());
      return;
    }
    stream = input;
    input.getVideoTracks()[0].addEventListener('ended', () => {
      if (attempt === generation) stopCamera('Camera disconnected. Pointer mode is available.');
    }, { once: true });
    video.srcObject = stream;
    await video.play();
    if (attempt !== generation) return;
    ui.status.textContent = 'Loading hand tracking…';
    tracker = await loadTracker();
    if (attempt !== generation) return;
    starting = false;
    ui.camera.textContent = 'Stop camera';
    ui.camera.setAttribute('aria-pressed', 'true');
    ui.view.hidden = false;
    ui.status.textContent = 'Show one hand to the camera';
    ui.hint.textContent = 'Move your whole hand to steer. Change your pose to switch patterns.';
    let lastDetection = -Infinity, previousVideo = -1, lastHand = -Infinity;
    let candidate = '', consecutive = 0;

    function detect(now) {
      if (attempt !== generation) return;
      if (now - lastDetection >= 24 && video.readyState >= 2 && video.currentTime !== previousVideo) {
        lastDetection = now;
        previousVideo = video.currentTime;
        let hand;
        try {
          hand = tracker.detectForVideo(video, now).landmarks[0];
        } catch {
          stopCamera('Hand tracking stopped. Pointer mode is available.');
          return;
        }
        if (hand) {
          if (!tracked) ui.status.textContent = 'Hand tracking active';
          steerHand(hand, !tracked);
          tracked = target.active = true;
          lastHand = now;
          const next = classify(hand);
          consecutive = next === candidate ? consecutive + 1 : 1;
          candidate = next;
          if (next && consecutive >= 3) selectPattern(next);
          refresh();
        } else if (tracked && now - lastHand > 550) {
          tracked = target.active = false;
          consecutive = 0;
          ui.status.textContent = 'Show one hand to the camera';
        }
      }
      cameraFrame = scheduleDetection(detect);
    }
    cameraFrame = scheduleDetection(detect);
  } catch (error) {
    if (attempt !== generation) return;
    const message = error.name === 'NotAllowedError'
      ? 'Camera permission unavailable. You can still use touch or mouse.'
      : 'Could not start hand tracking. You can still use touch or mouse.';
    stopCamera(message);
  }
}

ui.camera.onclick = toggleCamera;
window.addEventListener('pagehide', () => stopCamera());
if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
else window.addEventListener('resize', resize);
resize();
