// Mini Sebastian: a small 3D character built with three.js that lives in the
// hero and follows the visitor around the page. He looks at the cursor, and
// when something is clicked he turns, points at it and says a short line.
//
// Usage (needs an import map that maps "three" and "three/addons/"):
//   import { initBuddy } from './assets/js/buddy.js';
//   initBuddy({ slot: '#buddySlot', greeting: 'Hi!' });
// Elements can set data-say="..." for what he says when they are clicked,
// and data-buddy="thumb" | "cheer" | "none" to pick his reaction.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const COLORS = {
  skin: 0xf3b68c, skinShade: 0xe49d74, blush: 0xff8f8f,
  hair: 0x17120f, shirt: 0xd62631, shirtDark: 0xa81c25,
  pants: 0xf4f2ee, shoe: 0xfbfbfb, sole: 0xd9dde5,
  eye: 0x141414, mouth: 0x7c1d22, tongue: 0xf08a8a,
  base: 0x2563eb, baseTop: 0xffffff, ring: 0x22c55e,
};

const GENERIC_LINES = ['Good pick!', 'Over here!', 'Take a look!', 'Nice choice!', 'This one!'];

function mat(color, rough = 0.55) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
}
function capsule(r, len, m) {
  return new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 20), m);
}
function sphere(r, m, w = 28, h = 20) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m);
}
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---------------------------------------------------------------- model --
function buildCharacter() {
  const M = {
    skin: mat(COLORS.skin, 0.6), skinShade: mat(COLORS.skinShade, 0.6),
    hair: mat(COLORS.hair, 0.45), shirt: mat(COLORS.shirt, 0.7), shirtDark: mat(COLORS.shirtDark, 0.7),
    pants: mat(COLORS.pants, 0.75), shoe: mat(COLORS.shoe, 0.5), sole: mat(COLORS.sole, 0.6),
    eye: mat(COLORS.eye, 0.15), white: mat(0xffffff, 0.3), mouth: mat(COLORS.mouth, 0.5),
    tongue: mat(COLORS.tongue, 0.5),
    blush: new THREE.MeshStandardMaterial({ color: COLORS.blush, roughness: 1, transparent: true, opacity: 0.35 }),
  };

  const root = new THREE.Group();   // moves with jumps / turns
  const body = new THREE.Group();   // breathing
  root.add(body);

  // shoes + legs
  for (const s of [-1, 1]) {
    const shoe = capsule(0.13, 0.2, M.shoe);
    shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.25, 1, 0.9);
    shoe.position.set(0.21 * s, 0.13, 0.07);
    const sole = capsule(0.135, 0.2, M.sole);
    sole.rotation.x = Math.PI / 2; sole.scale.set(1.28, 1.02, 0.35);
    sole.position.set(0.21 * s, 0.05, 0.07);
    const leg = capsule(0.165, 0.6, M.pants);
    leg.position.set(0.2 * s, 0.66, 0);
    root.add(shoe, sole, leg);
  }

  // hips + belt line
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.38, 0.42, 28), M.pants);
  hips.scale.z = 0.78; hips.position.y = 1.2;
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.022, 8, 40), mat(0xe4e4df, 0.7));
  belt.rotation.x = Math.PI / 2; belt.scale.y = 0.78; belt.position.y = 1.39;
  body.add(hips, belt);

  // torso (shirt)
  const torso = capsule(0.42, 0.62, M.shirt);
  torso.scale.set(1, 1, 0.76); torso.position.y = 1.8;
  body.add(torso);
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.03), M.shirtDark);
  placket.position.set(0, 1.8, 0.322);
  body.add(placket);
  [2.14, 1.96, 1.78, 1.6].forEach((y) => {
    const b = sphere(0.028, M.white, 12, 8); b.scale.z = 0.5; b.position.set(0, y, 0.34); body.add(b);
  });
  // collar
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.17), M.shirt);
    c.position.set(0.1 * s, 2.36, 0.2); c.rotation.set(-0.5, 0.45 * s, -0.55 * s);
    body.add(c);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.22, 20), M.skinShade);
  neck.position.y = 2.42; body.add(neck);

  // arms: shoulder -> elbow -> hand, each a pivot group
  function makeArm(s) {
    const shoulder = new THREE.Group(); shoulder.position.set(0.5 * s, 2.24, 0);
    const upper = capsule(0.135, 0.3, M.shirt); upper.position.y = -0.2; shoulder.add(upper);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.05, 10, 24), M.shirt);
    cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.44; shoulder.add(cuff);
    const elbow = new THREE.Group(); elbow.position.y = -0.46; shoulder.add(elbow);
    const fore = capsule(0.1, 0.24, M.skin); fore.position.y = -0.17; elbow.add(fore);
    const hand = new THREE.Group(); hand.position.y = -0.4; elbow.add(hand);
    const fist = sphere(0.135, M.skin); fist.scale.set(1, 1.05, 0.92); hand.add(fist);
    const finger = capsule(0.04, 0.13, M.skin); finger.position.y = -0.17; finger.scale.setScalar(0.001); hand.add(finger);
    // thumb pivot: geometry sits along +Y so it can be aimed straight up
    const thumbPivot = new THREE.Group(); thumbPivot.position.set(-0.05 * s, 0.03, 0.05); hand.add(thumbPivot);
    const thumb = capsule(0.056, 0.09, M.skin); thumb.position.y = 0.11; thumbPivot.add(thumb);
    thumbPivot.scale.setScalar(0.001);
    body.add(shoulder);
    return { s, shoulder, elbow, hand, finger, thumbPivot,
      q: new THREE.Quaternion(), qTarget: new THREE.Quaternion(),
      elbowE: new THREE.Vector3(), elbowTarget: new THREE.Vector3(),
      fingerAmt: 0, fingerTarget: 0, thumbAmt: 0, thumbTarget: 0, wave: false };
  }
  const armL = makeArm(-1); // screen left
  const armR = makeArm(1);  // screen right

  // head
  const head = new THREE.Group(); head.position.y = 2.98; body.add(head);
  const skull = sphere(0.63, M.skin, 40, 30); skull.scale.set(1.04, 0.98, 0.96); head.add(skull);
  for (const s of [-1, 1]) {
    const ear = sphere(0.14, M.skin); ear.scale.set(0.55, 1, 0.8); ear.position.set(0.64 * s, -0.04, -0.02); head.add(ear);
    const eye = sphere(0.085, M.eye); eye.scale.set(0.82, 1.12, 0.5); eye.position.set(0.21 * s, 0.03, 0.57); head.add(eye);
    const glint = sphere(0.024, M.white, 10, 8); glint.position.set(0.21 * s + 0.03, 0.08, 0.61); head.add(glint);
    const brow = capsule(0.034, 0.14, M.hair); brow.rotation.z = Math.PI / 2 + 0.12 * s; brow.position.set(0.22 * s, 0.22, 0.535); head.add(brow);
    const cheek = sphere(0.09, M.blush); cheek.scale.set(1.1, 0.65, 0.2); cheek.position.set(0.33 * s, -0.13, 0.5); head.add(cheek);
    head.userData['eye' + s] = eye; head.userData['glint' + s] = glint; head.userData['brow' + s] = brow;
  }
  const nose = sphere(0.065, M.skinShade); nose.scale.set(1, 0.85, 0.8); nose.position.set(0, -0.07, 0.62); head.add(nose);

  // open smile: lower half ellipse, teeth strip and a tongue, bent onto the face
  const A = 0.63 * 1.04, Bv = 0.63 * 0.98, Cz = 0.63 * 0.96, MY = -0.24;
  const surfZ = (x, y) => Cz * Math.sqrt(Math.max(0, 1 - (x / A) ** 2 - (y / Bv) ** 2));
  function wrap(geo, lift) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, surfZ(pos.getX(i), MY + pos.getY(i)) + lift);
    pos.needsUpdate = true; geo.computeVertexNormals(); return geo;
  }
  const mouth = new THREE.Group(); mouth.position.set(0, MY, 0); head.add(mouth);
  const mShape = new THREE.Shape(); mShape.absellipse(0, 0, 0.145, 0.11, Math.PI, Math.PI * 2, false);
  mouth.add(new THREE.Mesh(wrap(new THREE.ShapeGeometry(mShape, 24), 0.004), M.mouth));
  mouth.add(new THREE.Mesh(wrap(new THREE.PlaneGeometry(0.23, 0.034, 12, 1).translate(0, -0.018, 0), 0.007), M.white));
  const tShape = new THREE.Shape(); tShape.absellipse(0, -0.078, 0.07, 0.03, 0, Math.PI * 2, false);
  mouth.add(new THREE.Mesh(wrap(new THREE.ShapeGeometry(tShape, 20), 0.007), M.tongue));

  // hair: smooth, even volume like the photo: a cap over the top and back,
  // a raised quiff swept up and back, and soft rounded locks (no sharp spikes)
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.675, 40, 24, 0, Math.PI * 2, 0, 1.22), M.hair);
  cap.scale.set(1.04, 1, 0.98); cap.rotation.x = -0.1; cap.position.y = 0.02; head.add(cap);
  const back = sphere(0.645, M.hair); back.scale.set(1.03, 0.86, 0.9); back.position.set(0, 0.04, -0.13); head.add(back);
  const locks = [
    // x, y, z, rotX, rotZ, scale x/y/z  (unit spheres stretched into soft locks)
    [0.0, 0.56, 0.22, -0.35, 0.0, 0.5, 0.26, 0.42],     // main volume over the top
    [0.0, 0.62, 0.0, 0.0, 0.0, 0.52, 0.26, 0.48],
    [-0.3, 0.5, 0.08, -0.1, 0.45, 0.32, 0.24, 0.42],     // sides
    [0.3, 0.5, 0.08, -0.1, -0.45, 0.32, 0.24, 0.42],
    [0.03, 0.72, 0.3, 0.6, -0.12, 0.38, 0.22, 0.28],     // front quiff, swept up
    [-0.17, 0.72, 0.2, 0.4, 0.25, 0.26, 0.18, 0.27],
    [0.21, 0.73, 0.18, 0.4, -0.3, 0.26, 0.18, 0.27],
    [-0.02, 0.78, 0.06, 0.15, 0.08, 0.26, 0.15, 0.28],   // crown
    [0.0, 0.62, -0.3, -0.5, 0.0, 0.36, 0.2, 0.3],        // back of the crown
    [-0.4, 0.52, 0.0, 0.0, 0.8, 0.2, 0.14, 0.32],        // locks flicking out a little
    [0.4, 0.52, 0.0, 0.0, -0.8, 0.2, 0.14, 0.32],
  ];
  locks.forEach(([x, y, z, rx, rz, sx, sy, sz]) => {
    const l = sphere(1, M.hair, 28, 18); l.scale.set(sx, sy, sz); l.position.set(x, y, z); l.rotation.set(rx, 0, rz); head.add(l);
  });
  // small fringe lock on the forehead, like the photo
  const fringe = sphere(1, M.hair, 20, 14); fringe.scale.set(0.16, 0.08, 0.1);
  fringe.position.set(-0.12, 0.42, 0.56); fringe.rotation.set(0.5, 0, 0.5); head.add(fringe);
  for (const s of [-1, 1]) {
    const side = sphere(0.2, M.hair, 16, 12); side.scale.set(0.35, 0.8, 0.75);
    side.position.set(0.58 * s, 0.2, 0.04); head.add(side);
  }

  return { root, body, head, armL, armR, mouth, M };
}

function buildBase() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.32, 48), mat(COLORS.base, 0.35));
  base.position.y = -0.17;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.04, 48), mat(COLORS.baseTop, 0.4));
  top.position.y = 0.0;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.045, 12, 64),
    new THREE.MeshStandardMaterial({ color: COLORS.ring, emissive: COLORS.ring, emissiveIntensity: 0.9, roughness: 0.3 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.1;
  // soft contact shadow
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grd = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(11,27,79,0.45)'); grd.addColorStop(1, 'rgba(11,27,79,0)');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.025;
  g.add(base, top, ring, shadow);
  return { group: g, ring, shadow };
}

// ------------------------------------------------------------ the buddy --
export function initBuddy(opts = {}) {
  const slot = typeof opts.slot === 'string' ? document.querySelector(opts.slot) : opts.slot;
  if (!slot) return null;

  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return null; // keep the fallback image

  injectStyles();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // stage: holds the canvas and the speech bubble, moves between hero slot and dock
  const stage = document.createElement('div');
  stage.className = 'buddy-stage';
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', 'Animated 3D cartoon of Sebastian');
  const bubble = document.createElement('div');
  bubble.className = 'buddy-bubble';
  bubble.setAttribute('aria-live', 'polite');
  const dock = document.createElement('div');
  dock.className = 'buddy-dock';
  document.body.appendChild(dock);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.className = 'buddy-canvas';
  stage.append(canvas, bubble);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9fbfff, 1.1));
  const key = new THREE.DirectionalLight(0xfff2e6, 2.1); key.position.set(3, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fd8ff, 1.6); rim.position.set(-4, 3, -4); scene.add(rim);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const C = buildCharacter();
  const B = buildBase();
  scene.add(C.root, B.group);

  // ---------------- sizing + placement
  let docked = false;
  function frame() {
    const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // fit the character (about 4.1 units tall incl. base) into the view
    const fitH = 5.1, fitW = 3.2;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const distH = fitH / 2 / Math.tan(vFov / 2);
    const distW = fitW / 2 / Math.tan(vFov / 2) / camera.aspect;
    const dist = Math.max(distH, distW);
    camera.position.set(0, 2.45, dist);
    camera.lookAt(0, 2.0, 0);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(frame).observe(stage);

  function place(toDock) {
    if (toDock === docked && stage.parentNode) return;
    docked = toDock;
    (docked ? dock : slot).appendChild(stage);
    stage.classList.toggle('is-docked', docked);
    dock.classList.toggle('show', docked);
    if (docked && !reduced) { stage.classList.remove('pop'); void stage.offsetWidth; stage.classList.add('pop'); }
    frame();
  }
  place(false);
  const fallback = slot.querySelector('.buddy-fallback');
  if (fallback) fallback.style.display = 'none';
  new IntersectionObserver(([e]) => place(e.intersectionRatio < 0.35), { threshold: [0, 0.35, 0.6, 1] }).observe(slot);

  // ---------------- poses
  const REST_L = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0, -0.14));
  const REST_R = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0, 0.14));
  C.armL.qTarget.copy(REST_L); C.armL.q.copy(REST_L); C.armL.elbowTarget.set(-0.25, 0, 0);
  C.armR.qTarget.copy(REST_R); C.armR.q.copy(REST_R); C.armR.elbowTarget.set(-0.25, 0, 0);

  const state = {
    turn: 0, turnTarget: 0, look: new THREE.Vector2(), lookTarget: new THREE.Vector2(),
    jumpT: -1, jumpH: 0.35, talkUntil: 0, poseUntil: 0, nextBlink: 1.5, blinkT: -1,
    browUp: 0, browTarget: 0, pointer: null, lockLookUntil: 0,
  };

  function relax(arm) {
    arm.qTarget.copy(arm.s < 0 ? REST_L : REST_R);
    arm.elbowTarget.set(-0.25, 0, 0);
    arm.fingerTarget = 0; arm.thumbTarget = 0; arm.wave = false;
  }
  function relaxAll() { relax(C.armL); relax(C.armR); state.turnTarget = 0; state.browTarget = 0; }

  function jump(h = 0.35) { if (reduced) return; state.jumpT = 0; state.jumpH = h; }

  // screen point -> world point in front of the character
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.2);
  function screenToWorld(x, y) {
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const p = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, p) ? p : null;
  }
  function screenDir(x, y) {
    const r = canvas.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.32;
    const sx = Math.max(innerWidth, 600) * 0.5, sy = Math.max(innerHeight, 600) * 0.5;
    return { x: THREE.MathUtils.clamp((x - cx) / sx, -1, 1), y: THREE.MathUtils.clamp((y - cy) / sy, -1, 1) };
  }

  const tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  function aimArm(arm, worldPoint) {
    C.root.updateMatrixWorld(true);
    const sp = arm.shoulder.getWorldPosition(new THREE.Vector3());
    const dir = worldPoint.clone().sub(sp).normalize();
    // keep the arm from going through the body
    if (dir.x * arm.s < 0.15) dir.x = 0.15 * arm.s;
    dir.normalize();
    arm.shoulder.parent.getWorldQuaternion(tmpQ).invert();
    dir.applyQuaternion(tmpQ);
    arm.qTarget.setFromUnitVectors(down, dir);
    arm.elbowTarget.set(0, 0, 0);
    arm.fingerTarget = 1; arm.thumbTarget = 0; arm.wave = false;
  }

  // ---------------- speech
  let bubbleTimer = 0;
  function say(text, ms = 2600) {
    if (!text) return;
    bubble.textContent = text;
    bubble.classList.remove('show'); void bubble.offsetWidth; bubble.classList.add('show');
    state.talkUntil = performance.now() + Math.min(ms, 400 + text.length * 45);
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms);
  }

  // ---------------- public actions
  function pointAt(target, text) {
    const rect = target.getBoundingClientRect ? target.getBoundingClientRect() : target;
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    const p = screenToWorld(x, y);
    const cr = canvas.getBoundingClientRect();
    const right = x > cr.left + cr.width / 2;
    relaxAll();
    const arm = right ? C.armR : C.armL;
    state.turnTarget = right ? 0.3 : -0.3;
    if (p) aimArm(arm, p);
    const d = screenDir(x, y);
    state.lookTarget.set(d.x, d.y); state.lockLookUntil = performance.now() + 1600;
    state.browTarget = 1;
    state.poseUntil = performance.now() + 1700;
    jump(0.18);
    say(text);
  }
  function thumbsUp(text) {
    relaxAll();
    const a = C.armR;
    a.qTarget.setFromEuler(new THREE.Euler(-0.55, 0, 0.35));
    a.elbowTarget.set(-1.9, 0, 0.25);
    a.thumbTarget = 1;
    state.turnTarget = -0.15;
    state.poseUntil = performance.now() + 1700;
    state.browTarget = 1;
    jump(0.22);
    say(text);
  }
  function wave(text, ms = 2200) {
    relaxAll();
    const a = C.armR;
    a.qTarget.setFromEuler(new THREE.Euler(0, 0, 2.55));
    a.elbowTarget.set(0, 0, 0.35);
    a.wave = true;
    state.poseUntil = performance.now() + ms;
    say(text, ms + 600);
  }
  function cheer(text) {
    relaxAll();
    C.armL.qTarget.setFromEuler(new THREE.Euler(0, 0, -2.7));
    C.armR.qTarget.setFromEuler(new THREE.Euler(0, 0, 2.7));
    C.armL.elbowTarget.set(0, 0, -0.2); C.armR.elbowTarget.set(0, 0, 0.2);
    C.armL.thumbTarget = 1; C.armR.thumbTarget = 1;
    state.poseUntil = performance.now() + 2000;
    state.browTarget = 1;
    jump(0.5); setTimeout(() => jump(0.35), 650);
    say(text, 3000);
  }

  // ---------------- input
  addEventListener('pointermove', (e) => { state.pointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.addEventListener('click', (e) => {
    if (stage.contains(e.target)) {
      const lines = opts.pokeLines || ['Hi there!', 'Hey! Click around, I’ll show you.', 'That tickles!'];
      if (Math.random() < 0.5) wave(lines[Math.floor(Math.random() * lines.length)]);
      else cheer(lines[Math.floor(Math.random() * lines.length)]);
      return;
    }
    const el = e.target.closest('[data-say], [data-buddy], button, a, summary, [role="tab"], label');
    if (!el || el.closest('[data-buddy="none"]')) return;
    const mode = el.dataset.buddy;
    let text = el.dataset.say;
    if (!text) {
      const label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim();
      text = label && label.length < 34 ? label.replace(/[→←↓↑↗›‹]/g, '').trim() + '!' : GENERIC_LINES[Math.floor(Math.random() * GENERIC_LINES.length)];
    }
    // wait a tick so the page can show the new content first
    requestAnimationFrame(() => {
      if (mode === 'thumb') thumbsUp(text);
      else if (mode === 'cheer') cheer(text);
      else pointAt(el, text);
    });
  }, true);

  // ---------------- loop
  const clock = new THREE.Clock();
  let running = true;
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) { clock.getDelta(); loop(); } });
  const thumbUpQ = new THREE.Quaternion();
  const worldUp = new THREE.Vector3(0, 1, 0);

  function updateArm(a, dt, t) {
    a.q.slerp(a.qTarget, 1 - Math.exp(-10 * dt));
    a.shoulder.quaternion.copy(a.q);
    a.elbowE.x = damp(a.elbowE.x, a.elbowTarget.x, 10, dt);
    a.elbowE.y = damp(a.elbowE.y, a.elbowTarget.y, 10, dt);
    a.elbowE.z = damp(a.elbowE.z, a.elbowTarget.z, 10, dt);
    const waveZ = a.wave && !reduced ? Math.sin(t * 11) * 0.45 : 0;
    a.elbow.rotation.set(a.elbowE.x, a.elbowE.y, a.elbowE.z + waveZ);
    a.fingerAmt = damp(a.fingerAmt, a.fingerTarget, 14, dt);
    a.thumbAmt = damp(a.thumbAmt, a.thumbTarget, 14, dt);
    a.finger.scale.setScalar(Math.max(0.001, a.fingerAmt));
    a.thumbPivot.scale.setScalar(Math.max(0.001, a.thumbAmt));
    if (a.thumbAmt > 0.01) {
      // aim the thumb straight up in world space, whatever the arm is doing
      a.hand.updateMatrixWorld(true);
      a.hand.getWorldQuaternion(thumbUpQ).invert();
      tmpV.copy(worldUp).applyQuaternion(thumbUpQ);
      a.thumbPivot.quaternion.setFromUnitVectors(worldUp, tmpV);
    }
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const now = performance.now();

    if (state.poseUntil && now > state.poseUntil) { state.poseUntil = 0; relaxAll(); }

    // look at the cursor unless he's busy pointing
    if (now > state.lockLookUntil && state.pointer) {
      const d = screenDir(state.pointer.x, state.pointer.y);
      state.lookTarget.set(d.x, d.y);
    }
    state.look.x = damp(state.look.x, state.lookTarget.x, 6, dt);
    state.look.y = damp(state.look.y, state.lookTarget.y, 6, dt);
    C.head.rotation.y = state.look.x * 0.45;
    C.head.rotation.x = state.look.y * 0.32;
    C.head.rotation.z = -state.look.x * 0.06 + (reduced ? 0 : Math.sin(t * 1.3) * 0.03);

    state.turn = damp(state.turn, state.turnTarget + state.look.x * 0.18, 5, dt);
    C.root.rotation.y = state.turn;

    // idle breathing + gentle float on the base
    const breathe = reduced ? 0 : Math.sin(t * 2.2);
    C.body.scale.set(1 + breathe * 0.008, 1 + breathe * 0.012, 1);
    let y = reduced ? 0 : Math.sin(t * 1.6) * 0.025 + 0.025;
    if (state.jumpT >= 0) {
      state.jumpT += dt / 0.5;
      if (state.jumpT >= 1) state.jumpT = -1;
      else y += Math.sin(state.jumpT * Math.PI) * state.jumpH;
    }
    C.root.position.y = y;
    const s = 1 - Math.min(y, 0.5) * 0.6;
    B.shadow.scale.set(s, s, 1);
    B.shadow.material.opacity = s;
    B.ring.material.emissiveIntensity = 0.7 + Math.sin(t * 3) * 0.25;

    updateArm(C.armL, dt, t);
    updateArm(C.armR, dt, t);

    // blink
    state.nextBlink -= dt;
    if (state.nextBlink <= 0 && state.blinkT < 0) { state.blinkT = 0; state.nextBlink = 2 + Math.random() * 3; }
    let eyeY = 1;
    if (state.blinkT >= 0) { state.blinkT += dt / 0.16; eyeY = Math.abs(1 - state.blinkT * 2); if (state.blinkT >= 1) state.blinkT = -1; }
    for (const sd of [-1, 1]) {
      C.head.userData['eye' + sd].scale.y = 1.12 * Math.max(0.08, eyeY);
      C.head.userData['glint' + sd].visible = eyeY > 0.5;
    }
    state.browUp = damp(state.browUp, state.browTarget, 8, dt);
    C.head.userData['brow-1'].position.y = 0.22 + state.browUp * 0.04;
    C.head.userData['brow1'].position.y = 0.22 + state.browUp * 0.04;

    // talking mouth
    const talking = now < state.talkUntil && !reduced;
    const target = talking ? 0.75 + Math.abs(Math.sin(t * 16)) * 0.5 : 1;
    C.mouth.scale.y = damp(C.mouth.scale.y, target, 18, dt);

    renderer.render(scene, camera);
  }
  frame();
  loop();

  // first hello
  setTimeout(() => wave(opts.greeting || 'Hi! I’m Sebastian.', 2400), reduced ? 0 : 700);

  const api = { say, pointAt, thumbsUp, wave, cheer };
  window.buddy = api;
  return api;
}

function injectStyles() {
  if (document.getElementById('buddy-css')) return;
  const css = `
  .buddy-stage{position:absolute; inset:0;}
  .buddy-canvas{display:block; width:100%; height:100%; cursor:pointer; touch-action:pan-y;}
  .buddy-dock{position:fixed; right:14px; bottom:14px; width:150px; height:190px; z-index:60; pointer-events:none;}
  .buddy-dock .buddy-canvas{cursor:default;}
  .buddy-dock::before{content:""; position:absolute; inset:18% 6% 0; border-radius:50% 50% 30px 30px; background:radial-gradient(ellipse at 50% 70%, rgba(37,99,235,.18), transparent 70%); opacity:0; transition:opacity .3s;}
  .buddy-dock.show::before{opacity:1;}
  .buddy-stage.pop{animation:buddyPop .45s cubic-bezier(.3,1.6,.5,1);}
  @keyframes buddyPop{from{transform:scale(.4) translateY(30px); opacity:0;} to{transform:none; opacity:1;}}
  .buddy-bubble{position:absolute; left:50%; top:0; transform:translate(-50%,-100%) scale(.6); opacity:0; pointer-events:none;
    max-width:240px; width:max-content; background:#fff; color:#0B1B4F; font:700 14px/1.3 'Outfit','Inter',sans-serif; text-align:center;
    padding:10px 14px; border-radius:16px; box-shadow:0 10px 30px rgba(11,27,79,.18), 0 0 0 2px #DBEAFE; transition:transform .25s cubic-bezier(.3,1.5,.5,1), opacity .2s;}
  .buddy-bubble::after{content:""; position:absolute; left:50%; bottom:-8px; width:16px; height:16px; background:#fff; transform:translateX(-50%) rotate(45deg); box-shadow:2px 2px 0 #DBEAFE; border-radius:3px;}
  .buddy-bubble.show{opacity:1; transform:translate(-50%,-100%) scale(1);}
  .buddy-dock .buddy-bubble{left:auto; right:30%; transform:translate(0,-100%) scale(.6); transform-origin:bottom right; max-width:200px; font-size:13px;}
  .buddy-dock .buddy-bubble.show{transform:translate(0,-100%) scale(1);}
  .buddy-dock .buddy-bubble::after{left:auto; right:22px; transform:rotate(45deg);}
  @media (max-width:680px){ .buddy-dock{width:96px; height:124px; right:6px; bottom:8px;} .buddy-dock .buddy-bubble{max-width:170px; font-size:12.5px;} }
  @media print{ .buddy-dock{display:none;} }
  `;
  const st = document.createElement('style'); st.id = 'buddy-css'; st.textContent = css;
  document.head.appendChild(st);
}
