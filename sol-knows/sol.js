// Sol: eyes, lids, brows, mouth, sunglasses, rays, sleeves and hands. Set the targets in `want`; update() eases towards them.
import * as THREE from 'three';
import { Mouth, robeStripe } from './art.js';

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

class Sleeve {
  constructor(parent, mat, cuffMat) {
    this.n = 22; this.m = 18; const g = this.g = new THREE.BufferGeometry(), c = (this.n + 1) * (this.m + 1), ix = [], uv = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(c * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i <= this.n; i++) for (let j = 0; j <= this.m; j++) { uv.push(j / this.m, i / this.n); if (i < this.n && j < this.m) { const k = i * (this.m + 1) + j; ix.push(k, k + 1, k + this.m + 1, k + 1, k + this.m + 2, k + this.m + 1); } }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh);
    this.cuff = new THREE.Mesh(new THREE.TorusGeometry(.0335, .0125, 14, 32), cuffMat); this.cuff.scale.z = 1.35; this.cuff.castShadow = true; this.hole = new THREE.Mesh(new THREE.CircleGeometry(.034, 28), new THREE.MeshStandardMaterial({ color: '#2b4a5e', roughness: 1, side: THREE.DoubleSide })); parent.add(this.cuff, this.hole);
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.c = new THREE.Vector3(); this.e = new THREE.Vector3(); this.t = new THREE.Vector3(); this.p = new THREE.Vector3(); this.u = new THREE.Vector3(); this.s = new THREE.Vector3(); this.q = new THREE.Quaternion();
  }
  update(from, to, dir, side) {   // from the shoulder, out over the elbow, straight into the wrist
    const { a, b, c, e, t, p, u, s } = this; a.copy(from); a.x *= .42; a.y -= .012; c.copy(to); b.copy(from); b.x += side * .085; b.y -= .035; b.z += .02; e.copy(c).addScaledVector(dir, -.085); e.x += side * .012; const P = this.g.attributes.position, N = this.g.attributes.normal; let k = 0;
    for (let i = 0; i <= this.n; i++) {
      const w = i / this.n, v = 1 - w; p.set(0, 0, 0).addScaledVector(a, v * v * v).addScaledVector(b, 3 * v * v * w).addScaledVector(e, 3 * v * w * w).addScaledVector(c, w * w * w); t.set(0, 0, 0).addScaledVector(a, -v * v).addScaledVector(b, v * v - 2 * v * w).addScaledVector(e, 2 * v * w - w * w).addScaledVector(c, w * w).normalize();
      s.set(0, 1, 0).cross(t); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); u.copy(t).cross(s).normalize(); const cap = Math.min(1, w / .2), r = (lerp(.056, .036, w) + .003 * Math.sin(w * 9)) * Math.sqrt(1 - (1 - cap) ** 2);
      for (let j = 0; j <= this.m; j++) { const h = j / this.m * Math.PI * 2, x = Math.cos(h), y = Math.sin(h); N.setXYZ(k, s.x * x + u.x * y, s.y * x + u.y * y, s.z * x + u.z * y); P.setXYZ(k, p.x + N.getX(k) * r, p.y + N.getY(k) * r * 1.06, p.z + N.getZ(k) * r); k++; }
    }
    P.needsUpdate = N.needsUpdate = true; this.q.setFromUnitVectors(s.set(0, 0, 1), t); this.cuff.position.copy(c); this.cuff.quaternion.copy(this.q); this.hole.position.copy(c).addScaledVector(t, -.004); this.hole.quaternion.copy(this.q);
  }
}

// How far from the middle of the ball a hand sits when it just touches. Worked out once per tilt from the real hand shape.
const BALL = .0985 / 1.24, PALM = .05, REST = { el: .5, az: .3, tilt: .3 };
function reach(hand) {
  const g = []; hand.traverse(o => { if (o.isMesh) g.push(o); }); const P = g[0].geometry.attributes.position, pts = []; for (let i = 0; i < P.count; i += 3) pts.push([P.getX(i), P.getY(i), P.getZ(i) - PALM]);
  const at = tilt => { const y = Math.cos(tilt), z = -Math.sin(tilt); let D = 0; for (const p of pts) { const k = p[1] * y + p[2] * z, q = BALL * BALL - (p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - k * k); if (q > 0) D = Math.max(D, Math.sqrt(q) - k); } return D - .002; };
  const T = Array.from({ length: 13 }, (_, i) => at(i * .05)); return tilt => { const x = clamp(tilt / .05, 0, 11.99), i = Math.floor(x); return lerp(T[i], T[i + 1], x - i); };
}

export class Sol {
  constructor(get, mats) {
    this.root = get('sol'); this.head = get('head'); this.glasses = get('glasses'); this.mouth = new Mouth(); get('mouth').material = new THREE.MeshStandardMaterial({ map: this.mouth.tex, transparent: true, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2 });
    this.robe = get('robe'); this.g0 = this.glasses.position.clone(); this.rays = []; this.head.traverse(o => { if (/^ray_/.test(o.name)) this.rays.push({ o, z: o.rotation.z, v: 0, s: 1, k: Math.random() * 6 }); });
    this.eyes = ['L', 'R'].map(n => {
      const e = get('eye_' + n), r = .037, iris = new THREE.Group(); const cap = (th, col, k, rough) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r + k, 36, 14, 0, Math.PI * 2, 0, th).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: col, roughness: rough, clearcoat: 1, clearcoatRoughness: .05 })); iris.add(m); };
      cap(.62, '#0b3d4d', .0002, .3); cap(.55, '#1f9fb5', .0004, .3); cap(.34, '#05090c', .0006, .15); const hi = new THREE.Mesh(new THREE.SphereGeometry(.0062, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' })); hi.position.set(-.012, .0145, r - .003); hi.scale.z = .35; e.add(iris, hi); e.scale.setScalar(1.16); return { e, iris, lid: get('lid_' + n), low: get('lowlid_' + n), brow: get('brow_' + n), b0: get('brow_' + n).position.clone(), side: n === 'L' ? 1 : -1 };
    });
    const stripe = mats.sleeve = new THREE.MeshPhysicalMaterial({ map: robeStripe(4), roughness: .95, sheen: .5, sheenRoughness: .6, side: THREE.DoubleSide });
    this.arms = ['L', 'R'].map(n => { const hand = get('hand_' + n), sh = get('shoulder_' + n), side = n === 'L' ? 1 : -1; const v = () => new THREE.Vector3(); return { hand, sh: sh.position.clone(), side, off: 0, reach: reach(hand), sleeve: new Sleeve(this.root, stripe, mats.collar), w: v(), d: v(), f: v(), X: v(), Y: v(), Z: v(), M: new THREE.Matrix4() }; });
    for (const k of [-1, 1]) get('collar_l' + k).visible = false;   // the shawl only showed as slivers under the sleeves
    this.ballW = get('float').getWorldPosition(new THREE.Vector3()); this.ball = new THREE.Vector3();
    this.want = { awake: 0, shades: 0, look: new THREE.Vector2(), smile: .35, wide: .35, hands: 0, perk: 0, lean: 0, brow: 0 }; this.now = { awake: 0, shades: 0, lx: 0, ly: 0, smile: .3, wide: .3, hands: 0, perk: 0, lean: 0, brow: 0, open: 0, yaw: 0, pitch: 0, roll: 0 };
    this.talk = 0; this.blink = 0; this.nextBlink = 2; this.flinch = 0; this.dart = new THREE.Vector2(); this.nextDart = 1; this.y0 = this.root.position.y;
  }
  jolt(f = 1) { this.flinch = f; for (const r of this.rays) r.v += (Math.random() - .5) * 9 * f; }
  update(dt, t) {
    const w = this.want, n = this.now; for (const k of ['awake', 'shades', 'smile', 'wide', 'hands', 'perk', 'lean', 'brow']) n[k] = ease(n[k], w[k], k === 'shades' ? 9 : 5, dt); n.open = ease(n.open, this.talk, 26, dt); this.flinch = ease(this.flinch, 0, 5, dt);
    if (t > this.nextDart) { this.nextDart = t + .7 + Math.random() * 2.2; this.dart.set((Math.random() - .5) * .22, (Math.random() - .5) * .12); }
    const a = n.awake, sleep = 1 - a, br = Math.sin(t * lerp(1.15, 1.9, a)); n.lx = ease(n.lx, clamp(w.look.x, -1, 1) * a, 8, dt); n.ly = ease(n.ly, clamp(w.look.y, -1, 1) * a, 8, dt);
    n.yaw = ease(n.yaw, n.lx * .42, 4, dt); n.pitch = ease(n.pitch, -n.ly * .2 + n.lean * .16, 4, dt); n.roll = ease(n.roll, sleep * .17 + a * .035 * Math.sin(t * .7), 2.5, dt);
    this.root.position.y = this.y0 + br * .0028 - this.flinch * .02; this.robe.scale.set(1 + br * .006, 1, 1 + br * .011); this.root.rotation.x = n.lean * .06; const bob = n.open * .03;
    this.head.rotation.set(n.pitch + sleep * (.17 + br * .03) - bob - this.flinch * .16, n.yaw, n.roll, 'YXZ'); this.head.position.y = .262 - sleep * .012 + n.open * .003;
    if (t > this.nextBlink) { this.blink = 1; this.nextBlink = t + 1.6 + Math.random() * 3.6; } this.blink = Math.max(0, this.blink - dt * 7.5); const bl = Math.sin(Math.min(1, this.blink) * Math.PI);
    for (const e of this.eyes) {
      e.iris.rotation.set(-n.ly * .3 - this.dart.y * a, n.lx * .36 + this.dart.x * a, 0); const closed = clamp(sleep + bl * a, 0, 1), up = lerp(-.47 - n.perk * .45 - n.brow * .2 + n.ly * -.16 + .12 * Math.max(0, n.smile), .74, closed); e.lid.rotation.x = up; e.low.rotation.x = lerp(.72 - Math.max(0, n.smile) * .26, -.52, closed);
      e.brow.position.y = e.b0.y + n.brow * .016 + n.perk * .013 - sleep * .006 - n.open * -.004; e.brow.rotation.z = e.side * (-n.brow * .16 + .05); }
    const s = n.shades; this.glasses.position.set(this.g0.x, this.g0.y + (1 - s) * .098, this.g0.z - (1 - s) * .026); this.glasses.rotation.x = -(1 - s) * .56;   // 1 = on the nose, 0 = pushed up
    for (const r of this.rays) { r.v += (-r.o.userData.d || 0) * 0; const target = Math.sin(t * 1.4 + r.k) * .035 * a + Math.sin(t * 19 + r.k * 3) * .02 * n.perk; r.p = r.p ?? 0; r.v += ((target - r.p) * 130 - r.v * 9) * dt; r.p += r.v * dt; r.o.rotation.z = r.z + r.p; r.s = ease(r.s, lerp(.93, 1, a) + n.perk * .15 + n.open * .05, 9, dt); r.o.scale.y = r.s; }
    const talkSmile = n.smile * (1 - n.open * .4); this.mouth.set(clamp(n.open + sleep * (.12 + .05 * br), 0, 1), talkSmile * a + .12 * sleep, lerp(n.wide, .1, Math.min(1, n.open * .5)) * a + .02);
    // hands: they rest on the ball, and lift off to circle it while he reads
    const m = n.hands, B = this.ball; this.root.updateWorldMatrix(true, false); this.root.worldToLocal(B.copy(this.ballW));
    for (const h of this.arms) {
      const { d, f, X, Y, Z } = h, c = t * 1.9 + (h.side > 0 ? 0 : 2.1), tap = Math.max(0, Math.sin(t * .83 + h.side * 2)) ** 24 * a * (1 - m), el = lerp(REST.el - sleep * .1, .62 + .3 * Math.sin(c), m), az = lerp(REST.az, .12 + .42 * Math.cos(c), m), tilt = lerp(REST.tilt, .2 + .12 * Math.sin(c * 1.3), m);
      const off = m * (.03 + .014 * Math.sin(c * .7 + 1)) + tap * .006 + this.flinch * .075; h.off = ease(h.off, off, off > h.off ? 16 : 7, dt);
      d.set(h.side * Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)); f.set(-h.side * .3, -.25, 1); f.addScaledVector(d, -f.dot(d)).normalize(); X.crossVectors(d, f); const ct = Math.cos(tilt), st = Math.sin(tilt); Y.copy(d).multiplyScalar(ct).addScaledVector(f, st); Z.copy(f).multiplyScalar(ct).addScaledVector(d, -st);
      h.hand.quaternion.setFromRotationMatrix(h.M.makeBasis(X, Y, Z)); h.hand.position.copy(B).addScaledVector(d, h.reach(tilt) + h.off).addScaledVector(Z, -PALM); h.w.copy(h.hand.position).addScaledVector(Z, -.012).addScaledVector(Y, .004); h.sleeve.update(h.sh, h.w, Z, h.side); }
  }
}
