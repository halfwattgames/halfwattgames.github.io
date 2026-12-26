import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { View, assets, materials, meshes, fixColors, trees, halos, U } from './view.js';
import { buildCity, SHORE } from './city.js';
import { backdrop, water, Fleet, MODELS, PAINTS, decals, Crowd, boats } from './world.js';
import { Lights, Traffic, Walks } from './sim.js';
import { RX, RZ, HW, legs, junction } from './net.js';
import { rng } from './kit.js';

// ---------- data (all made up) ----------
const COMPANIES = [
  { id:'fin', name:'Northgate Lending', sub:'Small business loans', color:0x4f8cff, range:[300,1500], acts:['Advisors meeting with clients','Applications under review','Loans approved and sent'] },
  { id:'ai',  name:'Beacon AI', sub:'Document automation software', color:0x9b7bff, range:[49,299], acts:['Reading and sorting documents','Drafting replies automatically','New customers signing up'] },
  { id:'re',  name:'Oakline Properties', sub:'Rentals and renovations', color:0xff7a59, range:[1200,4500], acts:['Agents showing properties','Crews renovating houses','Rent collected from tenants','Keys handed to new owners'] },
  { id:'cd',  name:'Linkwell', sub:'Affiliate revenue', color:0x2ad1b5, range:[20,120], acts:['New member sign-ups','Referral links clicked','Commissions landing'] },
  { id:'lux', name:'Swift Mobile Lab', sub:'On-site sample testing', color:0xff5c9d, range:[75,350], acts:['Technicians processing samples','Mobile vans out on calls','Receptionists booking appointments'] },
  { id:'ryd', name:'Juniper Car Rental', sub:'Fleet rentals', color:0xff9f2e, range:[90,600], acts:['Customers picking up cars','Fleet washed and serviced','Cars leaving and returning to the lot'] },
  { id:'sev', name:'Playback Sports', sub:'Sports highlights app', color:0x4cd964, range:[10,60], acts:['Athletes playing football and basketball','Coaches filming and tagging games','Parents watching highlights'] },
];
const BANK = { id:'bank', name:'Corporate Bank', sub:'Deposits split 30 / 25 / 45', color:0xf2c14e };
const HQ = { id:'hq', name:'Northgate Group', sub:'Corporate headquarters', color:0xf2c14e };
// where the camera goes when a building is opened: [compass angle, tilt from straight down, distance]
const SHOTS = { fin:[1.18, 1.05, 122], ai:[.70, 1.10, 124], re:[.36, .94, 90], cd:[.60, 1.02, 98], lux:[.70, 1.02, 96], ryd:[.98, .92, 100], sev:[1.20, .80, 98], bank:[.30, 1.17, 92], hq:[1.24, 1.12, 268] };
const $ = id => document.getElementById(id), money = n => '$' + Math.round(n).toLocaleString('en-US'), rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], hex = c => '#' + c.toString(16).padStart(6, '0'), V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- build ----------
const canvas = $('c'), view = new View(canvas), { scene, camera, renderer } = view, PHONE = view.phone;
let loaded = 0; const step = n => { loaded += n; $('loadBar').style.width = Math.min(100, 4 + loaded) + '%'; };
const [T] = await Promise.all([assets(() => step(3), PHONE), document.fonts.load('600 40px Inter'), document.fonts.load('700 80px Inter')]);
const breathe = () => new Promise(r => setTimeout(r));
await breathe(); const K = buildCity(); step(10); await breathe();
const M = view.M = materials(T); fixColors(M); const city = meshes(K, M); scene.add(city); step(12); await breathe();
scene.add(trees(K, T, rng(5)), view.halo = halos(K), backdrop()); const sea = water(T, PHONE); scene.add(sea); step(8); await breathe();

// HQ: the crown rides on top, storey modules slot in under it
const crown = city.parts.crown, floorMod = city.parts.floor; scene.add(crown);
// vault door, hinged on its left edge
const vault = new THREE.Group(), vaultHinge = new THREE.Group(); { const q = K.vault, gm = new THREE.MeshStandardMaterial({ color:0xc9983f, metalness:.85, roughness:.32, emissive:0x5a3608, emissiveIntensity:.5 }), dk = new THREE.MeshStandardMaterial({ color:0x6d5a3c, metalness:.85, roughness:.4, emissive:0x2a1804, emissiveIntensity:.5 }); const cy = (r0, r1, h, z, m, s = 48, G = vault) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, s), m); a.rotation.x = Math.PI / 2; a.position.z = z; G.add(a); return a; };
  const hole = new THREE.Mesh(new THREE.CircleGeometry(q.r * .9, 40), new THREE.MeshBasicMaterial({ color:new THREE.Color(1.5, .95, .4) })); hole.position.set(q.x, q.y, q.z + .06); scene.add(hole); const ring = new THREE.Mesh(new THREE.TorusGeometry(q.r, .16, 12, 48), dk); ring.position.set(q.x, q.y, q.z + .12); scene.add(ring);
  cy(q.r * .97, q.r * .94, .24, .1, dk); cy(q.r * .88, q.r * .84, .3, .3, gm); cy(q.r * .6, q.r * .58, .12, .48, dk); cy(.22, .18, .4, .6, gm, 20); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .95, 8), gm); b.position.set(Math.sin(a) * .45, Math.cos(a) * .45, .72); b.rotation.z = -a; vault.add(b); } for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, b = cy(.085, .085, .1, .47, gm, 10); b.position.x = Math.sin(a) * q.r * .72; b.position.y = Math.cos(a) * q.r * .72; } vaultHinge.position.set(q.x - q.r, q.y, q.z + .12); vault.position.x = q.r; vaultHinge.add(vault); scene.add(vaultHinge); }
// fountains and pools
{ const wm = new THREE.MeshStandardMaterial({ color:0x0d2a38, roughness:.08, metalness:.1, normalMap:T.water_n, normalScale:new THREE.Vector2(.25, .25), emissive:0x1d6a94, emissiveIntensity:.10 }); K.poolMat = wm; for (const [x0, x1, z0, z1, y] of K.pools || []) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), wm); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m); } for (const [x, z, r, y] of K.round || []) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), wm); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); } }
// revenue screens
const scr = document.createElement('canvas'); scr.width = 1024; scr.height = 512; const scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = 8; const scrMat = new THREE.MeshBasicMaterial({ map:scrTex }); for (const s of K.screens) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), scrMat); m.position.set(...s.o); m.lookAt(s.o[0] + s.n[0], s.o[1], s.o[2] + s.n[2]); scene.add(m); }
function drawScreen(total, flash) { const g = scr.getContext('2d'); g.fillStyle = flash ? '#0b3322' : '#060c16'; g.fillRect(0, 0, 1024, 512); g.fillStyle = flash ? '#2fd27a' : '#e8b84a'; g.fillRect(56, 402, 912, 5); g.fillStyle = '#9fb0cc'; g.font = '600 58px Inter, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('Revenue today', 56, 118); g.fillStyle = '#ffffff'; let fs = 190; do { g.font = `700 ${fs}px Inter, system-ui, sans-serif`; fs -= 8; } while (g.measureText(money(total)).width > 912); g.fillText(money(total), 48, 318); g.fillStyle = '#9fb0cc'; g.font = '500 44px Inter, system-ui, sans-serif'; g.fillText('7 companies', 56, 468); scrTex.needsUpdate = true; }
drawScreen(0, false);
// flags in front of the bank
const flags = (K.flags || []).map(([x, y, z], i) => { const g = new THREE.PlaneGeometry(2.6, 1.5, 10, 3); g.translate(1.3, -.75, 0); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color:i ? 0x8a6a24 : 0x1f3558, side:THREE.DoubleSide, roughness:.9, emissive:i ? 0x8a6a24 : 0x1f3558, emissiveIntensity:.25 })); m.position.set(x, y, z); m.rotation.y = -.4; scene.add(m); return m; });
// aircraft warning lights
const beaconPts = [...K.beacons, K.antenna, K.mast]; const beaconMesh = beaconPts.map((p, i) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(.32, 10, 8), new THREE.MeshBasicMaterial({ color:new THREE.Color(5, .35, .25) }))); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:soft(), color:0xff3020, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:.5 })); s.scale.setScalar(5); g.add(s); g.position.set(...p); g.userData.s = s; (i === beaconPts.length - 1 ? crown : scene).add(g); return g; });
function soft() { if (soft.t) return soft.t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.4, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return soft.t = new THREE.CanvasTexture(c); }

// ---------- vehicles ----------
const nCars = PHONE ? 22 : 40, moving = { sedan:0, suv:0, hatch:0, coupe:0, van:0, lab:0, taxi:0, bus:0 }, order = []; for (let i = 0; i < nCars; i++) { const k = i < 2 ? 'bus' : i < 7 ? 'taxi' : i < 9 ? 'lab' : i < 12 ? 'van' : pick(['sedan', 'sedan', 'suv', 'suv', 'hatch', 'coupe']); order.push(k); moving[k]++; }
const pr = rng(21), counts = { ...moving }; K.parked.forEach(p => { p.kind ||= pr.pick(['sedan', 'sedan', 'suv', 'suv', 'hatch', 'coupe', 'van']); if (p.kind === 'van' && p.curb && pr.p(.6)) p.kind = 'suv'; counts[p.kind]++; });
for (const k in counts) counts[k] = Math.max(1, counts[k]); const fleet = new Fleet(counts, scene), carShadow = decals(nCars, 'shadow'), beams = decals(nCars, 'beam'), parkShadow = decals(K.parked.length, 'shadow'); for (let i = 0; i < nCars * 3; i += 3) beams.C.set([.34, .29, .20], i); scene.add(carShadow, beams, parkShadow);
const lights = new Lights(), traffic = new Traffic(fleet, carShadow, beams, lights);
// lights stay off on parked cars: same models, separate material with the glow removed
{ const dark = fleet.mat.clone(); dark.onBeforeCompile = (s, r) => { fleet.mat.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('vColor.rgb*mix(vM.z,vM.w,uDay)', 'vColor.rgb*(vM.z>2.?.02:.1*vM.z)'); }; dark.customProgramCacheKey = () => 'parked'; dark.defines = fleet.mat.defines; const pf = new Fleet({}, scene), n = {}; K.parked.forEach(p => n[p.kind] = (n[p.kind] || 0) + 1); for (const k in n) { const I = new THREE.InstancedMesh(fleet.m[k].geometry, dark, n[k]); I.count = 0; I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.setColorAt(0, new THREE.Color()); pf.m[k] = I; scene.add(I); } K.parked.forEach((p, i) => { pf.put(pf.add(p.kind, p.kind === 'lab' ? 0xf2f3f4 : p.kind === 'van' ? pr.pick([0xe4e6e8, 0xe4e6e8, 0x9aa0a6, 0x2f5f86]) : pr.pick(PAINTS)), p.x, p.y, p.z, p.ry); traffic.place(parkShadow, i, p.x, p.y + .02, p.z, p.ry, 2.7, MODELS[p.kind].L + 1.1); }); }
order.forEach(k => traffic.spawn(k, k === 'taxi' ? 0xe0a21a : k === 'lab' ? 0xf2f3f4 : k === 'bus' ? pick([0x1f4f7a, 0x2a6a5a]) : k === 'van' ? pick([0xe4e6e8, 0x9aa0a6]) : pick(PAINTS), MODELS[k].L)); for (const k in fleet.m) fleet.m[k].castShadow = false;
step(10); await breathe();
// signals: a mast at each stop line
const sig = []; { for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (junction(i, j)) { const l = legs(i, j); for (const [leg, D] of [['w', [1, 0]], ['e', [-1, 0]], ['n', [0, 1]], ['s', [0, -1]]]) if (l[leg]) { const R = [-D[1], D[0]]; sig.push({ i, j, axis:D[0] ? 0 : 1, x:RX[i] - D[0] * 9.7 + R[0] * (HW + .5), z:RZ[j] - D[1] * 9.7 + R[1] * (HW + .5), ry:Math.atan2(-D[0], -D[1]), on:-1 }); } }
  const parts = [new THREE.CylinderGeometry(.07, .1, 5.7, 8).translate(0, 2.85, 0), new THREE.CylinderGeometry(.05, .06, 3.3, 6).rotateZ(Math.PI / 2).translate(-1.6, 5.55, 0), new THREE.BoxGeometry(.4, 1.12, .3).translate(-3.1, 5.35, .05), new THREE.BoxGeometry(.36, 1.0, .26).translate(0, 3.1, .16)]; const p = [], n = [], ix = []; for (const g of parts) { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); ix.push(...[...g.index.array].map(v => v + o)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix);
  const mast = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color:0x15181c, roughness:.6 }), sig.length), dot = new THREE.InstancedMesh(new THREE.CircleGeometry(.14, 12), new THREE.MeshBasicMaterial(), sig.length * 2), D = new THREE.Object3D(); mast.castShadow = true; mast.frustumCulled = dot.frustumCulled = false; sig.forEach((s, i) => { D.position.set(s.x, .15, s.z); D.rotation.set(0, s.ry, 0); D.updateMatrix(); mast.setMatrixAt(i, D.matrix); }); scene.add(mast, dot); const col = [new THREE.Color(5, .25, .15), new THREE.Color(5, 2.4, .2), new THREE.Color(.25, 4, 1.4)], P = V3(0, 0, 0);
  sig.update = () => { sig.forEach((s, i) => { const q = lights.state(s.i, s.j, s.axis).s; if (q === s.on) return; s.on = q; const y = [.33, 0, -.33][q]; [[-3.1, 5.35 + y, .21], [0, 3.1 + y * .88, .3]].forEach((o, k) => { P.set(...o).applyAxisAngle(THREE.Object3D.DEFAULT_UP, s.ry); D.position.set(s.x + P.x, .15 + P.y, s.z + P.z); D.rotation.set(0, s.ry, 0); D.updateMatrix(); dot.setMatrixAt(i * 2 + k, D.matrix); dot.setColorAt(i * 2 + k, col[q]); }); dot.instanceMatrix.needsUpdate = true; dot.instanceColor.needsUpdate = true; }); }; sig.update(); }
const sail = boats(K.boats, scene); step(5); await breathe();

// ---------- people ----------
const crowd = new Crowd(170, scene), walks = new Walks(K.doors, traffic, lights), SKIN = [0xf1c7a1, 0xd8a07a, 0xa86f4c, 0x7a4b30, 0xf5d5bb, 0x5a3722], HAIR = [0x2b1d14, 0x4a3020, 0x14110f, 0x7a5230, 0x8a8078], COAT = [0x2d3a4e, 0x54606e, 0x8a5a3a, 0x6b7a5c, 0x9a4a3c, 0xb8ad98, 0x20242a, 0x7d6b8a, 0xc9c4b8, 0x355e63], PANT = [0x23282f, 0x2e3a4c, 0x4a4238, 0x3a4250, 0x15171b, 0x6a6250];
const someone = o => crowd.add({ shirt:pick(COAT), pants:pick(PANT), skin:pick(SKIN), hair:pick(HAIR), ...o });
const walkers = []; const wander = w => { const u = w.route.at(-1), v = w.route.at(-2), opt = walks.N[u].e.filter(e => !e.door).map(e => e.a === u ? e.b : e.a).filter(n => n !== v); w.route = [u, opt.length ? pick(opt) : v]; w.keep = 1; walks.start(w); if (Math.random() < .12) w.wait = rand(1, 4); };
for (let i = 0; i < (PHONE ? 40 : 84); i++) { const e = pick(walks.side), f = Math.random() < .5, a = walks.N[f ? e.a : e.b], b = walks.N[f ? e.b : e.a], p = someone({}); if (!p) break; const t = Math.random(); p.x = a.x + (b.x - a.x) * t; p.z = a.z + (b.z - a.z) * t; const w = walks.start({ p, route:f ? [e.a, e.b] : [e.b, e.a], keep:1, speed:rand(1.25, 1.75) }); w.wander = 1; walkers.push(w); }
// money the runners carry
const billG = new THREE.BoxGeometry(.78, .085, .42), billM = new THREE.MeshStandardMaterial({ color:0x2fd27a, emissive:0x2fd27a, emissiveIntensity:.85, roughness:.7 }), bandM = new THREE.MeshStandardMaterial({ color:0xf2ead0, emissive:0xf2ead0, emissiveIntensity:.35 });
function cashStack(amount) { const g = new THREE.Group(), n = THREE.MathUtils.clamp(Math.round(Math.log10(amount + 1) * 2.4), 1, 10); for (let i = 0; i < n; i++) { const b = new THREE.Mesh(billG, billM); b.position.set((Math.random() - .5) * .06, i * .1, 0); b.rotation.y = (Math.random() - .5) * .22; const s = new THREE.Mesh(new THREE.BoxGeometry(.16, .09, .43), bandM); b.add(s); g.add(b); } return g; }
function briefcase() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color:0x5a3a22, roughness:.6, emissive:0x3a2210, emissiveIntensity:.4 }); g.add(new THREE.Mesh(new THREE.BoxGeometry(.9, .62, .24), m)); const h = new THREE.Mesh(new THREE.BoxGeometry(.32, .1, .08), m); h.position.y = .36; g.add(h); return g; }
const pools = decals(24, 'pool'), poolFree = Array.from({ length:24 }, (_, i) => i); scene.add(pools);
function carry(w, obj, color, up = 1.28, out = .5) { w.obj = obj; w.up = up; w.out = out; scene.add(obj); w.pool = poolFree.pop(); if (w.pool !== undefined) { const c = new THREE.Color(color).multiplyScalar(.75); pools.C.set([c.r, c.g, c.b], w.pool * 3); pools.geometry.attributes.aC.needsUpdate = true; } w.p.arm = up > 1 ? 1.25 : 0; }
function drop(w) { if (w.obj) { scene.remove(w.obj); w.obj = null; } if (w.pool !== undefined) { traffic.place(pools, w.pool, 0, -50, 0, 0, 0, 0); poolFree.push(w.pool); w.pool = undefined; } w.p.arm = 0; }
// two staff by each door
const DN = { e:[1, 0], w:[-1, 0], s:[0, 1], n:[0, -1] };
COMPANIES.forEach(c => { const d = K.doors[c.id], n = DN[d.side], a = [Math.abs(n[1]), Math.abs(n[0])]; c.info = K.info[c.id]; c.staff = [-1.7, 1.7].map(o => { const p = someone({ shirt:c.color, pants:0x23282f }); p.x = d.x + a[0] * o - n[0] * .1; p.z = d.z + a[1] * o - n[1] * .1; p.y = .16; p.ry = Math.atan2(n[0], n[1]) - o * .12; p.t = Math.random() * 6; return p; }); });
[BANK, HQ].forEach(c => c.info = K.info[c.id]);
// Playback: a small game on the pitch
const P0 = K.pitch, players = Array.from({ length:10 }, (_, i) => { const team = i % 2, r = Math.floor(i / 2), p = someone({ shirt:team ? 0x35c46a : 0xe8e8e4, pants:0x15171b, s:1.12 }), side = team ? 1 : -1, cx = (P0.x0 + P0.x1) / 2, cz = (P0.z0 + P0.z1) / 2; const home = r === 0 ? [cx + side * 14.4, cz] : [cx + side * (r < 3 ? 8 : 3), cz + (r % 2 ? -5.4 : 5.4)]; p.x = home[0]; p.z = home[1]; p.y = P0.y; return { p, home, keeper:r === 0, vx:0, vz:0, seed:Math.random() * 9 }; }), ball = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), new THREE.MeshStandardMaterial({ color:0xffffff, emissive:0xffffff, emissiveIntensity:.35 })), play = { from:0, to:1, t:0, T:1 }; scene.add(ball);
function game(dt, t) { play.t += dt; if (play.t > play.T) { const holder = players[play.to]; if (play.t > play.T + play.hold || !play.hold) { play.from = play.to; let n; do n = Math.floor(Math.random() * players.length); while (n === play.from || (players[n].keeper && Math.random() < .7)); play.to = n; const a = players[play.from].p, b = players[n].p; play.a = [a.x, a.z]; play.T = Math.max(.5, Math.hypot(a.x - b.x, a.z - b.z) / 13); play.t = 0; play.hold = rand(.35, 1.1); } else { ball.position.x += (holder.p.x + Math.sin(holder.p.ry) * .55 - ball.position.x) * .3; ball.position.z += (holder.p.z + Math.cos(holder.p.ry) * .55 - ball.position.z) * .3; ball.position.y = P0.y + .2; } }
  if (play.t <= play.T && play.a) { const b = players[play.to].p, u = play.t / play.T; ball.position.set(play.a[0] + (b.x - play.a[0]) * u, P0.y + .2 + Math.sin(u * Math.PI) * play.T * .9, play.a[1] + (b.z - play.a[1]) * u); }
  players.forEach((q, i) => { const p = q.p, B = ball.position, chase = i === play.to ? .75 : q.keeper ? .06 : .32; let tx = q.home[0] + (B.x - q.home[0]) * chase + Math.sin(t * .6 + q.seed) * (q.keeper ? .3 : 2.4), tz = q.home[1] + (B.z - q.home[1]) * (q.keeper ? .2 : chase) + Math.cos(t * .5 + q.seed * 2) * (q.keeper ? .6 : 2); tx = THREE.MathUtils.clamp(tx, P0.x0, P0.x1); tz = THREE.MathUtils.clamp(tz, P0.z0, P0.z1); for (const o of players) if (o !== q) { const dx = p.x - o.p.x, dz = p.z - o.p.z, d = Math.hypot(dx, dz); if (d < 1.6 && d > .01) { tx += dx / d * 2; tz += dz / d * 2; } } const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), v = Math.min(5.4, d * 1.6); q.vx += (dx / (d || 1) * v - q.vx) * Math.min(1, dt * 3); q.vz += (dz / (d || 1) * v - q.vz) * Math.min(1, dt * 3); p.x += q.vx * dt; p.z += q.vz * dt; const s = Math.hypot(q.vx, q.vz); p.amp = Math.min(.95, s * .2); p.ph += dt * (2 + s * 1.75); p.lean = s * .02; const a = s > .6 ? Math.atan2(q.vx, q.vz) : Math.atan2(B.x - p.x, B.z - p.z); p.ry += Math.atan2(Math.sin(a - p.ry), Math.cos(a - p.ry)) * Math.min(1, dt * 7); }); }

// ---------- clickable buildings ----------
const labelsEl = $('labels'), clickables = [], NO_HOVER = matchMedia('(hover: none)').matches;
function frameMat(color, w, d, line) { return new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, polygonOffset:true, polygonOffsetFactor:-6, polygonOffsetUnits:-6, uniforms:{ c:{ value:new THREE.Color(color) }, a:{ value:0 }, s:{ value:new THREE.Vector2(w, d) } }, vertexShader:'varying vec2 p; uniform vec2 s; void main(){ p=(uv-.5)*(s+8.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader:`uniform vec3 c; uniform float a; uniform vec2 s; varying vec2 p; void main(){ vec2 q=abs(p)-s*.5+3.5; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-3.5; float l=1.-smoothstep(${line}*.5,${line}*.5+.18,abs(d)); float g=exp(-abs(d)*(d>0.?1.1:.55)); gl_FragColor=vec4(c*(l*1.5+g*.55)*a,1.); }` }); }
function signSprite(text, color) { const c = document.createElement('canvas'), font = '600 40px Inter, system-ui, sans-serif'; let g = c.getContext('2d'); g.font = font; const tw = Math.ceil(g.measureText(text).width); c.width = tw + 96; c.height = 96; g = c.getContext('2d'); g.fillStyle = 'rgba(12,15,22,.92)'; g.beginPath(); g.roundRect(2, 8, c.width - 4, 80, 14); g.fill(); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; g.stroke(); g.fillStyle = hex(color); g.beginPath(); g.arc(38, 48, 9, 0, Math.PI * 2); g.fill(); g.fillStyle = '#eef1f5'; g.font = font; g.textBaseline = 'middle'; g.fillText(text, 62, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:t, depthWrite:false, depthTest:false, sizeAttenuation:false, transparent:true, toneMapped:false, opacity:0 })); s.scale.set(.019 * c.width / 96, .019, 1); s.renderOrder = 9; s.visible = false; return s; }
const BLOCK = { hq:[0, -2, 45, 45], fin:[56, -2, 45, 45], bank:[111, -2, 43, 45], ai:[56, 53, 45, 43], re:[0, 53, 45, 43], cd:[-57, 53, 47, 43], lux:[-57, -2, 47, 45], ryd:[0, -61, 45, 51], sev:[56, -61, 45, 51] };
function register(c) { const [x, z, w, d] = BLOCK[c.id], I = c.info, obj = new THREE.Mesh(new THREE.BoxGeometry(I.w, I.h, I.d)); obj.position.set(I.x, I.h / 2, I.z); obj.updateMatrixWorld(); const ring = (color, line, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 8, d + 8), frameMat(color, w - .4, d - .4, line)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 4; m.visible = false; scene.add(m); return m; }; const sign = signSprite(c.name, c.color); sign.position.set(I.x, I.h + 5, I.z); scene.add(sign);
  const e = { obj, info:c, glow:ring(0xf2c14e, '.22', .2), sign, flash:0, hover:0, x:I.x, z:I.z, signY:I.h + 5 }; c.entry = e; clickables.push(e); if (c.range) { c.lateRing = ring(0xff3b3b, '.3', .21); const el = document.createElement('div'); el.className = 'amt late'; el.style.display = 'none'; labelsEl.appendChild(el); c.lateEl = el; } return e; }
COMPANIES.forEach(register); const bankEntry = register(BANK), hqEntry = register(HQ);

// ---------- money flow ----------
const state = { today:0, atHQ:0, bank:0, ops:0, sav:0, rem:0, spent:0 }; COMPANIES.forEach(c => { c.today = 0; c.count = 0; c.history = []; });
let deposits = 0, vaultOpen = 0; const feedEl = $('rows'), floats = [];
function floatLabel(text, pos, cls = '') { const el = document.createElement('div'); el.className = 'amt ' + cls; el.textContent = text; labelsEl.appendChild(el); pos = pos.clone(); const near = floats.filter(f => f.t < 1.4 && Math.hypot(f.pos.x - pos.x, f.pos.z - pos.z) < 8).length; floats.push({ el, pos, t:0, up:near * 26 }); }
function feed(name, amount, note, color = '#f2c14e') { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = `<span>${name}</span><b ${note ? `style="color:${color}"` : ''}>${note || '+' + money(amount)}</b>`; feedEl.prepend(r); while (feedEl.children.length > 4) feedEl.lastChild.remove(); }
const top = (e, up = 0) => V3(e.x, e.signY + up, e.z);
function payment(c, fixed, note) {
  const amount = fixed || Math.round(rand(...c.range)); c.today += amount; c.count++; c.history.push(amount); if (c.history.length > 24) c.history.shift(); state.today += amount; c.entry.flash = 1;
  floatLabel('+' + money(amount), top(c.entry, 1)); feed(c.name, amount, note ? note + ' +' + money(amount) : null, '#3ccf7d'); checkGoal(c); checkHQ(); c.staff.forEach((s, i) => s.hop = 1 + i * .15);
  const p = someone({ shirt:c.color, pants:0x23282f, s:1.25 }); const arrive = () => { state.atHQ += amount; hqEntry.flash = 1; maybeBankRun(); };
  if (p) { const route = walks.path(walks.door[c.id], walks.door.hq), w = walks.start({ p, route, speed:amount > 1000 ? 8.6 : 7.2, run:1, off:.3 }); carry(w, cashStack(amount), 0x2fd27a); w.done = () => { arrive(); drop(w); w.route = [...route].reverse(); w.keep = 1; w.speed = 5.4; walks.start(w); w.done = () => { crowd.remove(p); return true; }; }; walkers.push(w); } else setTimeout(arrive, 8000);
  if (openInfo === c) fillCard(c); refreshList(); c.row.classList.add('flash'); setTimeout(() => c.row.classList.remove('flash'), 1200);
}
const ceoRoute = walks.path(walks.door.hq, walks.door.bank), ceo = someone({ shirt:0x15171c, pants:0x15171c, s:1.36 }), ceoHome = walks.N[ceoRoute[0]]; ceo.x = ceoHome.x; ceo.z = ceoHome.z; ceo.ry = Math.PI / 2; let ceoBusy = false;
function maybeBankRun() { if (ceoBusy || state.atHQ < 3000) return; ceoBusy = true; const amount = state.atHQ; state.atHQ = 0; feed('CEO taking cash to the bank', 0, money(amount)); const w = walks.start({ p:ceo, route:ceoRoute, keep:1, speed:6.6, run:1, off:.3 }); carry(w, briefcase(), 0xf2c14e, .72, .32); ceo.arm = .25;
  w.done = () => { bankEntry.flash = 1; vaultOpen = 1; deposits++; state.bank += amount; state.ops += amount * .30; state.sav += amount * .25; state.rem += amount * .45; floatLabel('Deposited ' + money(amount), top(bankEntry, 2), 'bank'); drop(w); w.route = [...ceoRoute].reverse(); w.keep = 1; walks.start(w); w.done = () => { ceoBusy = false; ceo.ry = Math.PI / 2; maybeBankRun(); return true; }; }; walkers.push(w); }

// ---------- UI ----------
const listEl = $('list'); let rowHover = null, openInfo = null;
COMPANIES.forEach(c => { const b = document.createElement('button'); b.className = 'co'; b.innerHTML = `<i style="background:${hex(c.color)}"></i><span>${c.name}</span><b>$0</b>`; b.onclick = () => openCard(c.entry); listEl.appendChild(b); c.row = b; b.onmouseenter = () => { rowHover = c.entry; }; b.onmouseleave = () => { if (rowHover === c.entry) rowHover = null; }; });
function refreshList() { COMPANIES.forEach(c => { c.row.querySelector('b').textContent = money(c.today); c.row.classList.toggle('on', openInfo === c); }); }
let shownToday = 0; const put = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function updateBar() { shownToday += (state.today - shownToday) * .12; if (Math.abs(state.today - shownToday) < .5) shownToday = state.today; put('tToday', money(shownToday)); put('tHQ', money(state.atHQ)); put('tBank', money(state.bank)); put('sOps', money(state.ops)); put('sSav', money(state.sav)); put('sRem', money(state.rem)); const max = Math.max(1, state.ops, state.sav, state.rem); $('fOps').style.width = state.ops / max * 100 + '%'; $('fSav').style.width = state.sav / max * 100 + '%'; $('fRem').style.width = state.rem / max * 100 + '%'; }
function fillCard(info) {
  $('cName').textContent = info.name; $('cSub').textContent = info.sub;
  let today, count, hist, acts, countLabel = 'Payments';
  if (info.id === 'hq') {
    today = state.today; count = COMPANIES.reduce((a, c) => a + c.count, 0);
    hist = COMPANIES.map(c => c.today); acts = COMPANIES.map(c => `${c.name}: ${money(c.today)}`);
  } else if (info.id === 'bank') {
    today = state.bank; count = deposits; countLabel = 'Deposits'; hist = [state.ops, state.sav, state.rem];
    acts = [`Operations (30%): ${money(state.ops)}`, `Savings (25%): ${money(state.sav)}`, `Remaining (45%): ${money(state.rem)}`];
  } else { today = info.today; count = info.count; hist = info.history; acts = info.acts; }
  $('kToday').textContent = money(today); $('kCount').textContent = count; $('kCountL').textContent = countLabel;
  $('kAvg').textContent = count ? money(today / count) : '$0';
  // wider numbers: week / month / year, customers, pending, overdue, expenses, net
  let rows, goal = '';
  if (info.id === 'bank') {
    rows = [['Deposited today', money(state.bank)], ['Paid out today', money(state.spent)], ['Operations left', money(state.ops)], ['Savings', money(state.sav)]];
  } else {
    const list = info.id === 'hq' ? COMPANIES : [info], s = f => list.reduce((a, c) => a + f(c), 0);
    const month = s(c => c.base.month + c.today), exp = s(c => c.base.expMonth + c.expToday), late = list.filter(c => c.overdue);
    rows = [['This week', money(s(c => c.base.week + c.today))], ['This month', money(month)],
      ['Year to date', money(s(c => c.base.ytd + c.today))], ['Active customers', s(c => c.base.customers + c.count).toLocaleString('en-US')],
      ['Pending', `${s(c => c.pending)} · ${money(s(c => c.pendingAmt))}`], ['Overdue', late.length ? money(s(c => c.overdue)) : 'None', late.length ? 'bad' : ''],
      ['Expenses (month)', money(exp)], ['Net (month)', money(month - exp)]];
    if (info.id !== 'hq') {
      const pct = Math.min(100, month / info.goal * 100);
      goal = `<div class="goal"><span>${info.goalHit ? 'Next milestone' : 'Monthly goal'}</span><span><b>${money(month)}</b> of ${money(info.goal)}</span></div><div class="gtrack"><div class="gfill" style="width:${pct}%"></div></div>`;
    }
  }
  $('cStats').innerHTML = rows.map(([k, v, cls]) => `<div><span>${k}</span><b class="${cls || ''}">${v}</b></div>`).join('');
  $('cGoal').innerHTML = goal;
  $('cListT').textContent = info.id === 'hq' ? 'By company' : info.id === 'bank' ? 'How deposits are split' : 'Going on here';
  $('cList').innerHTML = acts.map(a => `<li>${a}</li>`).join('');
  const svg = $('spark'), max = Math.max(1, ...hist), n = hist.length;
  if (info.id === 'hq' || info.id === 'bank') {
    const w = 300 / Math.max(1, n), cols = info.id === 'bank' ? ['#19c6b4', '#8b6cff', '#f2c14e'] : COMPANIES.map(c => hex(c.color));
    svg.innerHTML = hist.map((v, i) => `<rect x="${i*w+3}" y="${54 - v/max*50}" width="${w-6}" height="${v/max*50}" rx="3" fill="${cols[i]}"/>`).join('');
  } else {
    const pts = hist.map((v, i) => `${n < 2 ? 0 : i/(n-1)*300},${52 - v/max*48}`).join(' ');
    svg.innerHTML = n > 1 ? `<polyline points="${pts}" fill="none" stroke="#2bd9e6" stroke-width="2.5" style="filter:drop-shadow(0 0 4px #2bd9e6aa)" stroke-linejoin="round"/>` : `<text x="0" y="32" fill="#8b93a1" font-size="13">Chart fills in as payments come in</text>`;
  }
}
function openCard(entry) {
  openInfo = entry.info; fillCard(openInfo); $('card').classList.add('open'); refreshList(); shiftTarget = 35;
  const [az, pol, dist] = SHOTS[entry.info.id], h = Math.min(entry.signY * .42, 60), k = innerWidth < 760 ? 1.12 : 1, to = V3(entry.x, h, entry.z), off = V3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)).multiplyScalar(dist * k); if (innerWidth < 760) to.y -= dist * .16; fly(to, to.clone().add(off));
}
function closeCard() { $('card').classList.remove('open'); openInfo = null; shiftTarget = -150; refreshList(); fly(HOME.target.clone(), HOME.pos.clone()); }
$('closeCard').onclick = closeCard; addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });
let flight = null;
// swing around the target instead of cutting straight through buildings
function fly(target, pos, T = 1.5) { const s = o => new THREE.Spherical().setFromVector3(o), a = s(camera.position.clone().sub(controls.target)), b = s(pos.clone().sub(target)); let d = b.theta - a.theta; d = Math.atan2(Math.sin(d), Math.cos(d)); flight = { t:0, T, fromT:controls.target.clone(), toT:target, a, b, d }; }

// ---------- camera controls and picking ----------
const at = (t, az, pol, r) => ({ target:t, pos:t.clone().add(V3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)).multiplyScalar(r)) });
const HOME_DESK = at(V3(14, 14, -8), 1.10, 1.05, 405), HOME_PHONE = at(V3(16, 0, -6), 1.33, .66, 440); let HOME = innerWidth < 760 ? HOME_PHONE : HOME_DESK;
const controls = new OrbitControls(camera, canvas); camera.position.copy(HOME.pos); controls.target.copy(HOME.target); controls.minPolarAngle = .35; controls.maxPolarAngle = 1.40; controls.rotateSpeed = .6; controls.enableDamping = true; controls.screenSpacePanning = false; controls.minDistance = 38; controls.maxDistance = 620; controls.mouseButtons = { LEFT:THREE.MOUSE.ROTATE, MIDDLE:THREE.MOUSE.DOLLY, RIGHT:THREE.MOUSE.PAN }; controls.touches = { ONE:THREE.TOUCH.PAN, TWO:THREE.TOUCH.DOLLY_ROTATE }; controls.addEventListener('start', () => { flight = null; });
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let hovered = null, downAt = null;
function pickAt(ev) { const r = canvas.getBoundingClientRect(); ptr.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, camera); const h = ray.intersectObjects(clickables.map(c => c.obj), false)[0]; return h ? clickables.find(c => c.obj === h.object) : null; }
canvas.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse') return; const h = pickAt(ev); if (h !== hovered) { hovered = h; canvas.style.cursor = h ? 'pointer' : ''; } });
canvas.addEventListener('pointerleave', () => { hovered = null; });
canvas.addEventListener('pointerdown', ev => { downAt = [ev.clientX, ev.clientY]; });
canvas.addEventListener('pointerup', ev => { if (!downAt || Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]) > 6) return; const h = pickAt(ev); if (h) openCard(h); });

// ---------- day / night ----------
let dayMix = 0, dayTarget = 0; const ENV = []; await view.warm(); step(4); for (const d of [1, 0]) { view.day(d); renderer.shadowMap.needsUpdate = true; ENV[d] = view.capture(V3(30, 70, 70)); await breathe(); } step(6);
function applyDay(k) { view.day(k); scene.environment = ENV[k > .5 ? 1 : 0]; scene.environmentIntensity = (Math.abs(k - .5) * 2) * .55 + .45; scrMat.color.setScalar(1.7 - k * .8); K.poolMat.emissiveIntensity = .10 * (1 - k); billM.emissiveIntensity = .85 - k * .5; beaconMesh.forEach(b => b.userData.s.material.opacity = .5 * (1 - k * .9)); }
$('dn').onclick = () => { dayTarget = dayTarget ? 0 : 1; $('dn').textContent = dayTarget ? 'Switch to night' : 'Switch to day'; }; applyDay(0);

// ---------- month figures, goals, overdue payments, expenses, HQ growth ----------
const now = new Date(), dom = now.getDate(), doy = Math.round((now - new Date(now.getFullYear(), 0, 0)) / 864e5), dow = (now.getDay() + 6) % 7;
const nice = x => { const p = 10 ** Math.max(1, Math.floor(Math.log10(x)) - 1); return Math.ceil(x / p) * p; };
COMPANIES.forEach(c => {
  const avg = (c.range[0] + c.range[1]) / 2, daily = avg * rand(9, 14);
  c.avg = avg;
  c.base = { week:daily * dow * rand(.85, 1.15), month:daily * (dom - 1) * rand(.9, 1.1), ytd:daily * (doy - 1) * rand(.8, 1), customers:Math.round(rand(40, 400)) };
  c.base.expMonth = c.base.month * rand(.32, .5);
  c.expToday = 0; c.overdue = 0; c.pending = Math.floor(rand(1, 5)); c.pendingAmt = Math.round(c.pending * avg);
  c.goal = nice(c.base.month + avg * rand(3, 6)); c.goalHit = false;
});

// fireworks
const sparks = [];
function fireworks(x, z, y0, color, bursts = 3) {
  for (let b = 0; b < bursts; b++) setTimeout(() => { const n = 120, pos = new Float32Array(n * 3), vel = [], cx = x + rand(-12, 12), cy = y0 + rand(14, 30), cz = z + rand(-12, 12); for (let i = 0; i < n; i++) { pos.set([cx, cy, cz], i * 3); vel.push(V3(0, 0, 0).randomDirection().multiplyScalar(rand(11, 22))); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const c = new THREE.Color(pick([color, 0xf2c14e, 0xffffff, 0x2fd27a])).multiplyScalar(2.2), m = new THREE.PointsMaterial({ color:c, size:1.7, map:soft(), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }); const pts = new THREE.Points(geo, m); pts.frustumCulled = false; scene.add(pts); sparks.push({ pts, vel, t:0 }); }, b * 380);
}
function checkGoal(c) { if (c.base.month + c.today < c.goal) return; const first = !c.goalHit; c.goalHit = true; fireworks(c.entry.x, c.entry.z, c.entry.signY, c.color, first ? 4 : 2); floatLabel(first ? 'Monthly goal hit' : 'Milestone ' + money(c.goal), top(c.entry, 3), 'bank'); feed(c.name, 0, first ? 'Goal hit' : 'Milestone'); c.staff.forEach((s, i) => s.hop = 1.6 + i * .2); c.goal = nice(c.goal + c.avg * rand(5, 9)); }
// overdue payments: red outline and label until the customer pays
function lateTick(delay) { setTimeout(() => { const c = pick(COMPANIES.filter(x => !x.overdue)); if (c && !CITY.hold) { const amt = Math.round(rand(...c.range)); c.overdue = amt; c.pending++; c.pendingAmt += amt; c.lateRing.visible = true; c.lateEl.textContent = 'Overdue ' + money(amt); c.lateEl.style.display = ''; feed(c.name, 0, 'Overdue ' + money(amt), '#ff6b6b'); setTimeout(() => { c.overdue = 0; c.pending--; c.pendingAmt -= amt; c.lateRing.visible = false; c.lateEl.style.display = 'none'; payment(c, amt, 'Late payment'); }, rand(12000, 18000)); } lateTick(rand(15000, 24000)); }, delay); }
// expenses: cash leaves the bank's operations share and flies to the company that spent it
const flyers = [], EXPENSES = ['Payroll', 'Rent', 'Software', 'Fuel', 'Supplies', 'Insurance'];
function flyCash(from, to, amount) { const g = cashStack(amount); g.scale.setScalar(4.5); g.position.copy(from); scene.add(g); flyers.push({ g, from, to, t:0 }); }
function expense() { if (state.ops <= 300) return; const c = pick(COMPANIES), amt = Math.round(Math.min(state.ops * rand(.2, .4), rand(250, 2400))); state.ops -= amt; state.spent += amt; c.expToday += amt; flyCash(V3(bankEntry.x, 14, 8), V3(c.entry.x, Math.min(c.entry.signY, 34), c.entry.z), amt); floatLabel('-' + money(amt), top(bankEntry), 'out'); feed(`${pick(EXPENSES)}: ${c.name}`, 0, '-' + money(amt), '#ff8a8a'); bankEntry.flash = .6; vaultOpen = 1; }
function expenseTick(delay) { setTimeout(() => { if (!CITY.hold) expense(); expenseTick(rand(9000, 15000)); }, delay); }
// HQ adds two storeys at each revenue milestone
const HQ_LEVELS = [12000, 30000, 60000, 100000]; let hqLevel = 0, hqGrow = null;
function hqLift(y) { crown.position.y = y; hqEntry.signY = HQ.info.h + 5 + y; hqEntry.sign.position.y = hqEntry.signY; hqEntry.obj.scale.y = (HQ.info.h + y) / HQ.info.h; hqEntry.obj.position.y = (HQ.info.h + y) / 2; hqEntry.obj.updateMatrixWorld(); }
function checkHQ() { if (hqLevel >= HQ_LEVELS.length || state.today < HQ_LEVELS[hqLevel]) return; const st = K.hqStep; if (hqGrow) { hqGrow.lvl.scale.y = 1; hqLift(hqGrow.to); } const lvl = floorMod.clone(); lvl.position.y = K.hqTop + hqLevel * st; lvl.scale.y = .001; scene.add(lvl); hqGrow = { lvl, t:0, from:hqLevel * st, to:(hqLevel + 1) * st }; hqLevel++; fireworks(0, -2, HQ.info.h + hqLevel * st, 0xf2c14e, 4); floatLabel('HQ adds a floor', V3(0, HQ.info.h + hqLevel * st + 8, -2), 'bank'); feed('Northgate HQ', 0, 'New floor'); }

// ---------- loop ----------
// sidebar only: centre the city right of it (-150px); panel open too: centre between sidebar and panel (+35px)
let shiftX = -150, shiftTarget = -150, clean = false;
function resize() { const w = innerWidth, h = innerHeight; camera.fov = w < 760 ? 46 : 30; HOME = w < 760 ? HOME_PHONE : HOME_DESK; view.size(w, h); if (w >= 760 && !clean) camera.setViewOffset(w, h, shiftX, 0, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const clock = new THREE.Clock(), tmp = V3(0, 0, 0); let screenTimer = 0, lastShown = -1, slow = 0, frames = 0, fpsT = 0, sigT = 0;
function project(v) { tmp.copy(v).project(camera); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight, tmp.z]; }
function people(dt, t) {
  for (let i = walkers.length - 1; i >= 0; i--) { const w = walkers[i]; if (walks.step(w, dt)) { if (w.wander) wander(w); else if (w.done()) { walkers.splice(i, 1); continue; } } if (w.obj) { const p = w.p, s = Math.sin(p.ry), c = Math.cos(p.ry), bob = Math.abs(Math.cos(p.ph)) * p.amp * .06; w.obj.position.set(p.x + s * w.out + (w.up < 1 ? c * .42 : 0), p.y + w.up * p.s * .92 + bob, p.z + c * w.out - (w.up < 1 ? s * .42 : 0)); w.obj.rotation.y = p.ry + (w.up < 1 ? Math.PI / 2 : 0); if (w.pool !== undefined) traffic.place(pools, w.pool, p.x, p.y + .03, p.z, 0, 7, 7); } }
  pools.instanceMatrix.needsUpdate = true; COMPANIES.forEach(c => c.staff.forEach(s => { if (s.hop > 0) { s.hop -= dt * 1.4; s.jump = Math.max(0, Math.sin(Math.min(1, 1 - s.hop) * Math.PI * 3)) * .5; s.arm = s.jump * 5; } else { s.jump = 0; s.arm += (0 - s.arm) * Math.min(1, dt * 6); s.lean = Math.sin(t * .9 + s.t) * .012; } })); if (!ceoBusy) { ceo.amp *= .9; ceo.lean = 0; } game(dt, t); crowd.sync();
}
let elapsed = 0;
function tick(_, fixed) {
  const raw = fixed || clock.getDelta(), dt = Math.min(raw, .05), t = elapsed += dt; U.uTime.value = t;
  if (flight) { flight.t = Math.min(1, flight.t + dt / flight.T); const u = flight.t, k = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, f = flight; controls.target.lerpVectors(f.fromT, f.toT, k); const L = THREE.MathUtils.lerp; camera.position.setFromSpherical(new THREE.Spherical(L(f.a.radius, f.b.radius, k), L(f.a.phi, f.b.phi, k), f.a.theta + f.d * k)).add(controls.target); if (u >= 1) flight = null; }
  else { controls.target.x = THREE.MathUtils.clamp(controls.target.x, -150, 170); controls.target.z = THREE.MathUtils.clamp(controls.target.z, -150, 165); }
  controls.update();
  if (innerWidth >= 760 && !clean && Math.abs(shiftX - shiftTarget) > .5) { shiftX += (shiftTarget - shiftX) * Math.min(1, dt * 4); camera.setViewOffset(innerWidth, innerHeight, shiftX, 0, innerWidth, innerHeight); }
  if (dayMix !== dayTarget) { dayMix = THREE.MathUtils.clamp(dayMix + Math.sign(dayTarget - dayMix) * dt / 1.2, 0, 1); applyDay(dayMix); }
  lights.step(dt); traffic.step(dt); people(dt, t); sail(t); if ((sigT += dt) > .1) { sigT = 0; sig.update(); }
  beaconMesh.forEach((b, i) => b.visible = Math.sin(t * 2.6 + i * 1.3) > -.1); flags.forEach((f, q) => { const a = f.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setZ(i, Math.sin(x * 2.2 - t * 5 + q) * .13 * x / 2.6); } a.needsUpdate = true; });
  if (vaultOpen > 0) { vaultOpen = Math.max(0, vaultOpen - dt * .42); vaultHinge.rotation.y = -Math.sin((1 - vaultOpen) * Math.PI) * 1.5; }
  clickables.forEach(e => { e.flash = Math.max(0, e.flash - dt * .7); const over = hovered === e || rowHover === e; e.hover += ((over ? 1 : 0) - e.hover) * Math.min(1, dt * 10); const g = e.glow.material.uniforms, o = Math.max(e.flash, e.hover * (.6 + .2 * Math.sin(t * 4))); e.glow.visible = o > .01; g.a.value = o; g.c.value.setHex(e.flash > .05 ? 0x2fd27a : 0xf2c14e); const show = (NO_HOVER && !openInfo) || (over && openInfo !== e.info);   // the open building already has its name in the panel
    e.signA = (e.signA ?? 0) + ((show && !clean ? 1 : 0) - (e.signA ?? 0)) * Math.min(1, dt * 9); e.sign.material.opacity = e.signA; e.sign.visible = e.signA > .02; });
  if (hqGrow) { hqGrow.t = Math.min(1, hqGrow.t + dt / 1.6); const k = 1 - (1 - hqGrow.t) ** 3; hqGrow.lvl.scale.y = Math.max(.001, k); hqLift(hqGrow.from + (hqGrow.to - hqGrow.from) * k); renderer.shadowMap.needsUpdate = true; if (hqGrow.t >= 1) hqGrow = null; }
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i], a = s.pts.geometry.attributes.position; s.t += dt; s.vel.forEach((v, j) => { v.y -= 11 * dt; v.multiplyScalar(1 - dt * 1.1); a.array[j * 3] += v.x * dt; a.array[j * 3 + 1] += v.y * dt; a.array[j * 3 + 2] += v.z * dt; }); a.needsUpdate = true; s.pts.material.opacity = Math.max(0, 1 - (s.t / 1.9) ** 2); if (s.t > 1.9) { scene.remove(s.pts); s.pts.geometry.dispose(); s.pts.material.dispose(); sparks.splice(i, 1); } }
  for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t = Math.min(1, f.t + dt / 2.2); f.g.position.lerpVectors(f.from, f.to, f.t); f.g.position.y += Math.sin(f.t * Math.PI) * 42; f.g.rotation.y += dt * 4; if (f.t >= 1) { scene.remove(f.g); flyers.splice(i, 1); } }
  COMPANIES.forEach(c => { if (!c.overdue) return; c.lateRing.material.uniforms.a.value = .42 + .16 * Math.sin(t * 4); const [x, y, z] = project(top(c.entry)); c.lateEl.style.left = x + 'px'; c.lateEl.style.top = y + 'px'; c.lateEl.style.visibility = z < 1 ? '' : 'hidden'; });
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.t += dt; const [x, y] = project(f.pos); f.el.style.left = x + 'px'; f.el.style.top = y - f.up - f.t * 14 + 'px'; f.el.style.opacity = f.t > 1.8 ? Math.max(0, 1 - (f.t - 1.8) / .6) : 1; if (f.t > 2.4) { f.el.remove(); floats.splice(i, 1); } }
  updateBar(); screenTimer += dt; if (screenTimer > .1) { screenTimer = 0; const v = Math.round(shownToday), fl = hqEntry.flash > .5; if (v !== lastShown || fl) { drawScreen(v, fl); lastShown = v; } }
  if (openInfo && Math.floor(t * 4) !== Math.floor((t - dt) * 4)) fillCard(openInfo);
  // drop the resolution a notch if the machine struggles
  frames++; fpsT += raw; if (!fixed && fpsT > 2) { const fps = frames / fpsT; CITY.fps = fps; frames = fpsT = 0; if (fps < 34 && document.visibilityState === 'visible') { if (++slow >= 2 && renderer.getPixelRatio() > .8) { slow = 0; renderer.setPixelRatio(Math.max(.75, renderer.getPixelRatio() * .82)); resize(); } } else slow = 0; }
  view.composer.render();
}
// opening shot: low over the water, then up to the map view (any touch or click takes over)
{ const o = at(V3(58, 31, 6), .86, 1.37, PHONE ? 420 : 345); camera.position.copy(o.pos); controls.target.copy(o.target); setTimeout(() => { if (!openInfo && !CITY.hold) fly(HOME.target.clone(), HOME.pos.clone(), 3.6); }, 900); }
const CITY = window.CITY = { view, controls, K, state, COMPANIES, BANK, HQ, payment, openCard, closeCard, expense, traffic, walks, crowd, fps:0, hold:false, step(dt) { renderer.setAnimationLoop(null); tick(0, dt); }, sun(k) { dayMix = dayTarget = k; applyDay(k); }, cam(p, t) { flight = null; camera.position.set(...p); controls.target.set(...t); controls.update(); }, day(d) { dayTarget = dayMix = d; applyDay(d); $('dn').textContent = d ? 'Switch to night' : 'Switch to day'; }, clean(on) { clean = on; for (const id of ['bar', 'side', 'labels', 'hint', 'card']) $(id).style.visibility = on ? 'hidden' : ''; resize(); } };
renderer.shadowMap.needsUpdate = true; tick(); renderer.setAnimationLoop(tick); $('loadBar').style.width = '100%'; $('load').classList.add('off'); setTimeout(() => $('load').remove(), 900);
setTimeout(() => { if (!CITY.hold) payment(COMPANIES[2]); }, 600); (function next() { setTimeout(() => { if (!CITY.hold) payment(pick(COMPANIES)); next(); }, rand(1300, 3400)); })(); lateTick(7000); expenseTick(16000);
CITY.ready = true;
