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
function createFlockControl() {
  return { x: .5, y: .48, cx: .5, cy: .48, velocity: 0, pattern: 'orbit',
    lastSeen: -Infinity, candidate: null, consecutive: 0, label: '' };
}
const target = { ...createFlockControl(), active: false };
const handControls = [createFlockControl(), createFlockControl()];
let visibleHands = [];
let width, height, dpr, background, frame = 0, last = 0, time = 0;
let palette = 'gold', paused = reducedMotion.matches;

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

function geometry(p, radius, pattern) {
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
  ctx.drawImage(background, 0, 0, width, height);
  const count = width < 560 ? 76 : touchDisplay.matches ? 104 : flock.length;
  const scale = Math.max(.78, Math.min(1.25, Math.min(width, height) / 570));
  const controls = visibleHands.length ? visibleHands : [target];
  controls.forEach((control, index) => {
    drawFlock(control, index, controls.length, count, scale, step, snap);
  });
  if (!paused) frame = requestAnimationFrame(draw);
}

function drawFlock(control, index, groups, count, scale, step, snap) {
  const active = control !== target || target.active;
  const nextX = active ? control.x : .5 + Math.sin(time * .52) * .09;
  const nextY = active ? control.y : .48 + Math.sin(time * .71) * .055;
  control.velocity = mix(control.velocity, Math.hypot(control.cx - nextX, control.cy - nextY), .08 * step);
  const previousX = control.cx;
  const previousY = control.cy;
  const response = snap ? 1 : 1 - (active ? .38 : .91) ** step;
  control.cx = mix(control.cx, nextX, response);
  control.cy = mix(control.cy, nextY, response);
  const driftX = (control.cx - previousX) * width;
  const driftY = (control.cy - previousY) * height;
  const radius = Math.min(width, height) * (.39 + Math.min(.07, control.velocity * .2)) * (groups === 2 ? .72 : 1);
  const color = palettes[palette];
  for (let i = index; i < count; i += groups) {
    const p = flock[i];
    const [x, y, angle] = geometry(p, radius, control.pattern);
    const tx = width * control.cx + x;
    const ty = height * control.cy + y;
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
}

function refresh() {
  if (paused && background) draw(performance.now(), true);
}

const patternName = value => value[0].toUpperCase() + value.slice(1);

function showPatterns() {
  const patterns = visibleHands.length ? visibleHands.map(control => control.pattern) : [target.pattern];
  const label = patterns.map(patternName).join(' + ');
  if (ui.shape.textContent === label) return;
  ui.shape.textContent = label;
  document.querySelectorAll('[data-pattern]').forEach(button => {
    button.setAttribute('aria-pressed', patterns.includes(button.dataset.pattern));
  });
}

function move(event) {
  if (stream && visibleHands.length) return;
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
const releasePointer = () => { if (!visibleHands.length) target.active = false; };
for (const event of ['pointerleave', 'pointerup', 'pointercancel']) canvas.addEventListener(event, releasePointer);
document.querySelectorAll('[data-pattern]').forEach(button => button.onclick = () => {
  target.pattern = button.dataset.pattern;
  visibleHands.forEach(control => { control.pattern = target.pattern; });
  showPatterns();
  refresh();
});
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
let stream, tracker, pendingTracker, cameraFrame, generation = 0, starting = false;

function loadTracker() {
  pendingTracker ??= import(cdn + '/vision_bundle.mjs').then(async ({ FilesetResolver, HandLandmarker }) => {
    const files = await FilesetResolver.forVisionTasks(cdn + '/wasm');
    return HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: model }, runningMode: 'VIDEO', numHands: 2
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
  target.active = false;
  visibleHands = [];
  handControls.forEach(control => Object.assign(control, createFlockControl()));
  showPatterns();
  refresh();
  ui.camera.textContent = 'Enable camera';
  ui.camera.setAttribute('aria-pressed', 'false');
  ui.hint.textContent = 'Move your mouse or drag on the canvas';
  ui.status.textContent = message;
}

function classify(hand, pattern) {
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

function palmPosition(hand) {
  const x = (hand[0].x + hand[5].x + hand[9].x + hand[17].x) / 4;
  const y = (hand[0].y + hand[5].y + hand[9].y + hand[17].y) / 4;
  const map = value => Math.max(.04, Math.min(.96, (value - .5) * 1.65 + .5));
  return { x: map(1 - x), y: map(y) };
}

function updateHands(result, now) {
  const samples = result.landmarks.slice(0, 2).map((hand, index) => ({
    hand, ...palmPosition(hand), label: result.handedness?.[index]?.[0]?.categoryName ?? ''
  }));
  const recent = control => now - control.lastSeen <= 450;
  const cost = (control, sample) => {
    if (!recent(control)) return .65;
    const mismatch = control.label && sample.label && control.label !== sample.label;
    return Math.hypot(control.x - sample.x, control.y - sample.y) + (mismatch ? .45 : 0);
  };
  const [first, second] = handControls;
  if (samples.length) {
    const same = cost(first, samples[0]) + (samples[1] ? cost(second, samples[1]) : 0);
    const swap = cost(second, samples[0]) + (samples[1] ? cost(first, samples[1]) : 0);
    const order = swap < same ? [second, first] : handControls;
    samples.forEach((sample, index) => {
      const control = order[index];
      const wasVisible = recent(control);
      if (!wasVisible) {
        control.pattern = target.pattern;
        control.candidate = null;
        control.consecutive = 0;
        control.label = sample.label;
      } else if (!control.label) control.label = sample.label;
      const distance = Math.hypot(sample.x - control.x, sample.y - control.y);
      if (!wasVisible || distance >= .008) {
        const response = wasVisible ? Math.min(.84, .3 + distance * 5) : 1;
        control.x = mix(control.x, sample.x, response);
        control.y = mix(control.y, sample.y, response);
      }
      control.lastSeen = now;
      const next = classify(sample.hand, control.pattern);
      control.consecutive = next === control.candidate ? control.consecutive + 1 : 1;
      control.candidate = next;
      if (next && control.consecutive >= 3) control.pattern = next;
    });
  }
  const previousCount = visibleHands.length;
  visibleHands = handControls.filter(recent);
  if (visibleHands.length !== previousCount) {
    target.active = false;
    ui.status.textContent = ['Show one or two hands', 'Tracking one hand', 'Tracking two hands'][visibleHands.length];
  }
  showPatterns();
  refresh();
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
    ui.status.textContent = 'Show one or two hands';
    ui.hint.textContent = 'Steer with your palms. Each hand can make its own pattern.';
    let lastDetection = -Infinity, previousVideo = -1;

    function detect(now) {
      if (attempt !== generation) return;
      if (now - lastDetection >= 24 && video.readyState >= 2 && video.currentTime !== previousVideo) {
        lastDetection = now;
        previousVideo = video.currentTime;
        let result;
        try {
          result = tracker.detectForVideo(video, now);
        } catch {
          stopCamera('Hand tracking stopped. Pointer mode is available.');
          return;
        }
        updateHands(result, now);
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
