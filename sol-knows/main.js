import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as ART from './art.js';
import { buildWorld, envMap } from './world.js';
import { Sol } from './sol.js';
import { Sound } from './sound.js';
import { FORTUNES, LAST, LINES } from './fortunes.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), SPEED = +(Q.get('speed') || 1), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 560 || /Android|iPhone|iPad/i.test(navigator.userAgent), lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 200), world = buildWorld(scene, small), audio = new Sound();
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .55, 1.02); composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

// ---------- little tween helper ----------
const tweens = new Set(); let T = 0;
const E = { io: x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, out: x => 1 - (1 - x) ** 3, back: x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2, in: x => x ** 3, lin: x => x };
const tween = (sec, fn, e = E.io) => new Promise(done => tweens.add({ t: 0, sec, fn, e, done })), wait = sec => tween(sec, () => {}, E.lin);

// ---------- machine ----------
const get = n => { const o = scene.getObjectByName(n); if (!o) throw new Error('missing ' + n); return o; };
const S = { mode: 'loading', pulls: +(sessionStorage.solPulls || 0), used: [], taps: 0, gulls: 0, idle: 0, busy: false, dusk: 0, wantDusk: 0, bulbs: 0, read: 0, shot: 'full' };
let sol, gull, coin, card3, ballU, bulbs, bulbCol, ballLight, inside, jewel, coin0, currentCard, shell;

function materials(ao) {
  const P = (o) => new THREE.MeshPhysicalMaterial(o), paint = c => P({ color: c, roughness: .42, clearcoat: .8, clearcoatRoughness: .18 });
  const M = { enamel: paint('#1fa3bd'), cream: paint('#ffeccb'), navy: paint('#0f4a5e'), brass: P({ color: '#ffc45c', metalness: 1, roughness: .3, envMapIntensity: 1.7 }), dark: P({ color: '#07090a', roughness: .9 }), velvet: P({ color: '#8f1f33', roughness: 1, sheen: 1, sheenColor: new THREE.Color('#ff7a7a'), sheenRoughness: .45 }),
    panel: P({ map: ART.panelArt(), roughness: .55, clearcoat: .5, clearcoatRoughness: .3 }), post: P({ map: ART.candyStripe(), roughness: .35, clearcoat: 1, clearcoatRoughness: .12 }), shell: P({ map: ART.shellTint(), roughness: .38, clearcoat: .9, clearcoatRoughness: .16, sheen: .6, sheenColor: new THREE.Color('#ffd9c2') }), sign: P({ color: '#fff0d2', roughness: .5, clearcoat: .6 }),
    curtain: P({ map: ART.curtainCloth(), roughness: .9, sheen: .35, sheenColor: new THREE.Color('#4fc6da'), sheenRoughness: .5, side: THREE.DoubleSide }), valance: P({ color: '#e8553f', roughness: .85, sheen: 1, sheenColor: new THREE.Color('#ffb39a'), side: THREE.DoubleSide }), fringe: P({ color: '#f0b64a', roughness: .5, metalness: .4 }), jewel: P({ color: '#ff2a1a', roughness: .1, clearcoat: 1, emissive: '#ff2a10', emissiveIntensity: .4 }),
    robe: P({ map: ART.robeStripe(15), roughness: .95, sheen: .5, sheenRoughness: .6 }), collar: P({ color: '#e8553f', roughness: .85, sheen: .7, sheenColor: new THREE.Color('#ffb39a') }), shellbead: P({ color: '#fff1df', roughness: .28, clearcoat: 1 }), skin: P({ color: '#ffb01f', roughness: .5, clearcoat: .35, clearcoatRoughness: .4, sheen: .5, sheenColor: new THREE.Color('#ffe08a') }), ray: P({ color: '#ff7d1f', roughness: .5, clearcoat: .35, clearcoatRoughness: .4 }), brow: P({ color: '#b4480f', roughness: .7 }), eye: P({ color: '#fffdf8', roughness: .2, clearcoat: 1 }),
    glasses: P({ color: '#e8452f', roughness: .22, clearcoat: 1, clearcoatRoughness: .05 }), lens: P({ color: '#0b1418', roughness: .05, metalness: .3, clearcoat: 1, clearcoatRoughness: .02, side: THREE.DoubleSide, envMapIntensity: 1.6 }), rope: P({ color: '#c9a36a', roughness: 1 }), gull: P({ color: '#fdfdfa', roughness: .75, sheen: .4 }), wing: P({ color: '#8b98a6', roughness: .75 }), wingtip: P({ color: '#23272c', roughness: .7 }), beak: P({ color: '#ffa21f', roughness: .4, clearcoat: .5 }), leg: P({ color: '#ff8a4a', roughness: .6 }), black: P({ color: '#050505', roughness: .08, clearcoat: 1 }),
    plank: P({ map: ART.planks(), roughness: .85 }), rail: P({ color: '#d8c8b0', roughness: .85 }), nail: P({ color: '#6d6a66', metalness: .8, roughness: .5 }), sanddollar: P({ map: ART.sandDollar(), roughness: .7, sheen: .3 }), glass: P({ color: '#ffffff', roughness: .03, transparent: true, opacity: .045, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 }), bulb: P({ color: '#fff' }) };
  for (const [n, m] of Object.entries(M)) { if (['glass', 'sanddollar'].includes(n)) continue; m.userData.ao = ao; }
  M.plank.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <map_fragment>', `float pi_=(-wp.z+3.4)/.147,ix=floor(pi_); vec2 pu=vec2(wp.x*.36+ix*.371,(clamp(fract(pi_)/.94,.02,.98)+mod(ix*3.,8.))/8.); vec4 wd=texture2D(map,pu); diffuseColor*=wd; float hv=fract(sin(ix*91.7)*437.5); diffuseColor.rgb*=.86+.22*hv; diffuseColor.rgb*=mix(1.,texture2D(aoMap,vAoMapUv).r,.6);`); };
  return M;
}
const softAO = m => { if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_AOMAP\ndiffuseColor.rgb*=mix(1.,texture2D(aoMap,vAoMapUv).r,.55);\n#endif'); }; };

const BALL = { vertexShader: 'varying vec3 n,v,p; void main(){ p=position; n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: /* glsl */`uniform float t,on; varying vec3 n,v,p;
  float h(vec3 q){ return fract(sin(dot(q,vec3(12.98,78.23,37.7)))*43758.5); } float ns(vec3 q){ vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fb(vec3 q){ return ns(q)*.5+ns(q*2.1+3.)*.28+ns(q*4.3+9.)*.15+ns(q*9.)*.07; }
  void main(){ float f=1.-max(0.,dot(normalize(n),normalize(v))); vec3 q=p*20.; float a=t*(.25+on*.9)+length(p.xz)*9.; q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz; float s=fb(q+vec3(0,-t*.3*(1.+on*2.),0)+fb(q*1.6+t*.2)*1.7); vec3 deep=vec3(.02,.2,.22),glass=vec3(.16,.62,.55); vec3 c=mix(deep,glass,s*.9+f*.35); vec3 hot=mix(vec3(.15,1.1,1.),vec3(1.9,1.25,.4),smoothstep(.45,.75,s)); c=mix(c,hot*(.35+s*1.5),on*smoothstep(.95,.1,f)*.9); c+=pow(f,3.)*vec3(.55,.8,.75)*(.55+on*.5); vec3 r=reflect(-normalize(v),normalize(n)); c+=pow(max(0.,dot(r,normalize(vec3(-.55,.6,.6)))),60.)*2.2+pow(max(0.,dot(r,normalize(vec3(.5,.75,.4)))),24.)*.18; gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` };

async function letters() {
  const f = await new TTFLoader().loadAsync('https://cdn.jsdelivr.net/npm/@fontsource/shrikhand@5.0.8/files/shrikhand-latin-400-normal.woff').then(j => new Font(j)); const shapes = f.generateShapes('Sol Knows', .102);
  const mk = (d, b, z, m) => { const g = new THREE.ExtrudeGeometry(shapes, { depth: d, bevelEnabled: true, bevelThickness: b * .8, bevelSize: b, bevelSegments: 4, curveSegments: 10 }); g.computeBoundingBox(); const x = (g.boundingBox.min.x + g.boundingBox.max.x) / 2, y = (g.boundingBox.min.y + g.boundingBox.max.y) / 2, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i) - x; p.setXYZ(i, X, p.getY(i) - y + .022 * Math.cos(X / .43 * 1.4) - .022, p.getZ(i) + z + .035 * Math.cos(X / .43 * 1.25) - .035); } g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const at = get('letters'); at.add(mk(.004, .0075, -.004, new THREE.MeshPhysicalMaterial({ color: '#0f4a5e', roughness: .4, clearcoat: .8 })), mk(.012, .0032, .006, new THREE.MeshPhysicalMaterial({ color: '#ef5238', roughness: .3, clearcoat: 1, clearcoatRoughness: .08 })));
}

async function load() {
  await Promise.race([Promise.all(['92px Shrikhand', '600 40px "Josefin Sans"', '700 40px "Josefin Sans"', '500 40px "Zilla Slab"', '600 40px "Zilla Slab"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 5000))]).catch(() => {});
  const dr = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/'), [gltf, ao] = await Promise.all([new GLTFLoader().setDRACOLoader(dr).loadAsync('machine.glb'), new THREE.TextureLoader().loadAsync('ao.jpg')]); ao.flipY = false; ao.channel = 1; ao.anisotropy = 4;
  const M = materials(ao); scene.add(gltf.scene);
  gltf.scene.traverse(o => { if (!o.isMesh) return; const n = (Array.isArray(o.material) ? o.material[0] : o.material).name, isStatic = /^[sp]_/.test(o.name); let m = M[n] || M.cream; if (isStatic && o.geometry.attributes.uv1) { m = m.userData.s ??= (() => { const c = m.name === '' && !m.userData.used ? m : m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.aoMap = m.userData.ao; c.aoMapIntensity = 1; softAO(c); return c; })(); } o.material = m; o.castShadow = !/glass|plank|nail|post|fringe/.test(n); o.receiveShadow = true; });
  { const g = get('s_panel').geometry, p = g.attributes.position, uv = new Float32Array(p.count * 2); g.computeBoundingBox(); const b = g.boundingBox, sx = b.max.x - b.min.x, sy = b.max.y - b.min.y; for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - b.min.x) / sx; uv[i * 2 + 1] = (p.getY(i) - b.min.y) / sy; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  get('glass').castShadow = false; get('glass').renderOrder = 5; const ga = new THREE.Mesh(new THREE.PlaneGeometry(.77, .8), new THREE.MeshStandardMaterial({ map: ART.glassArt(), transparent: true, roughness: .6, depthWrite: false })); ga.position.set(0, 1.335, .3385); ga.renderOrder = 6; scene.add(ga); shell = ga;
  const pt = new THREE.Mesh(new THREE.PlaneGeometry(.72, .1266), new THREE.MeshStandardMaterial({ map: ART.plateText(), transparent: true, roughness: .8, depthWrite: false })); pt.position.set(0, .775, .3645); scene.add(pt);
  scene.environment = envMap(renderer, world); sol = new Sol(get, M); gull = { root: get('gull'), body: get('gull_body'), head: get('gull_head'), beak: get('beak_low'), wl: get('wing_L'), wr: get('wing_R'), p0: get('gull').position.clone(), yaw: 0, want: 0, next: 1, open: 0, away: 0, flap: 0 }; gull.y0 = gull.body.position.y;
  coin = get('sanddollar'); coin.scale.setScalar(1.35); coin0 = coin.position.clone(); jewel = get('s_jewel').material;
  const fl = get('float').getWorldPosition(V()); ballU = { t: { value: 0 }, on: { value: 0 } }; const b = new THREE.Mesh(new THREE.SphereGeometry(.0935, 48, 32), new THREE.ShaderMaterial({ uniforms: ballU, ...BALL })); b.position.copy(fl); b.castShadow = true; scene.add(b); ballLight = new THREE.PointLight('#7ff5e2', 0, 1.1, 1.6); ballLight.position.copy(fl).add(V(0, .02, .03)); scene.add(ballLight);
  const spots = []; for (let i = 0; i < 19; i++) spots.push(get('bulb_' + String(i).padStart(2, '0')).getWorldPosition(V())); bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.0155, 18, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), 19); const sock = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0135, .017, .016, 18).rotateX(Math.PI / 2), M.brass, 19), mx = new THREE.Matrix4(); spots.forEach((p, i) => { bulbs.setMatrixAt(i, mx.makeTranslation(p.x, p.y, p.z)); bulbs.setColorAt(i, new THREE.Color('#fff')); sock.setMatrixAt(i, mx.makeTranslation(p.x, p.y, p.z - .015)); }); bulbs.frustumCulled = sock.frustumCulled = false; scene.add(bulbs, sock); bulbCol = new THREE.Color();
  inside = new THREE.SpotLight('#ffd39a', 5, 2.2, 1.02, .85, 1.3); inside.position.set(0, 1.715, .17); inside.target.position.set(0, 1, .02); inside.castShadow = true; inside.shadow.mapSize.set(1024, 1024); inside.shadow.bias = -.0006; inside.shadow.normalBias = .012; inside.shadow.camera.near = .05; scene.add(inside, inside.target);
  card3 = new THREE.Mesh(new THREE.PlaneGeometry(.196, .2744, 1, 12), new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide })); card3.castShadow = true; card3.visible = false; scene.add(card3);
  await letters().catch(() => {}); resize(); renderer.compile(scene, camera);
  makeCard(FORTUNES[0]); card3.visible = true; composer.render(); card3.visible = false; currentCard = null;   // draw a card once now, so printing the first one doesn't hitch
}

// ---------- camera ----------
const SHOTS = { full: { t: V(.02, 1.21, 0), h: 3.16, w: 1.6, p: .04 }, box: { t: V(0, 1.45, .02), h: 1.72, w: 1.14, p: .05 }, slot: { t: V(-.03, 1.06, .12), h: 1.3, w: 1.0, p: .13 }, gull: { t: V(.08, 1.85, .1), h: 1.7, w: 1.2, p: .02 }, card: { t: V(-.4, 1.4, .02), h: 1.72, w: 1.9, p: .05 } };
const wide = () => innerWidth / innerHeight > 1.25;
const cam = { t: V(.02, 1.21, 0), d: 8, yaw: -.24, pitch: .035, uy: 0, up: 0, px: 0, py: 0 };
function fit(s) { const f = Math.tan(camera.fov * Math.PI / 360) * 2, a = camera.aspect; return Math.max(s.h / f, s.w / (f * a)) + .25; }
function moveCamera(dt) {
  const s = SHOTS[S.shot], k = 2.4; cam.t.lerp(s.t, 1 - Math.exp(-k * dt)); cam.d = ease(cam.d, fit(s), k, dt); const par = calm ? 0 : 1, yaw = (S.shot === 'full' ? -.2 : -.07) + cam.uy + mouse.x * .07 * par, pitch = s.p + cam.up - mouse.y * .03 * par; cam.yaw = ease(cam.yaw, yaw, 3.2, dt); cam.pitch = ease(cam.pitch, pitch, 3.2, dt);
  if (!drag.on) { cam.uy = ease(cam.uy, 0, .25, dt); cam.up = ease(cam.up, 0, .25, dt); }
  camera.position.set(cam.t.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.d, cam.t.y + Math.sin(cam.pitch) * cam.d, cam.t.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.d); camera.lookAt(cam.t);
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom.setSize(w * .6, h * .6); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

// ---------- words ----------
const say = $('say'), sayT = $('sayText'); let talkId = 0, talkUntil = 0;
const pick = a => a[Math.floor(Math.random() * a.length)];
async function speak(line, hold = .9, quiet = false) {   // quiet: he says it, but the words are already on the card
  const id = ++talkId; const d = await Promise.race([audio.say(line.clip), new Promise(r => setTimeout(r, 1500, 0))]) || line.text.length * .052 + .3; sayT.textContent = ''; say.classList.toggle('in', !quiet); if (!quiet || !S.card) $('live').textContent = line.text; talkUntil = T + d; S.fakeTalk = !audio.voice;
  await tween(d * .9, k => { if (id === talkId) sayT.textContent = line.text.slice(0, Math.ceil(k * line.text.length)); }, E.lin); await wait(d * .1 + hold); if (id === talkId) { say.classList.remove('in'); }
}
const hush = () => { talkId++; talkUntil = 0; audio.hush(); say.classList.remove('in'); };

// ---------- the show ----------
const btn = $('go'); const label = t => { btn.textContent = t; };
async function show() {
  if (S.busy || S.mode === 'loading') return; S.busy = true; S.idle = 0; audio.unlock(); closeCard(); btn.classList.add('off'); S.pulls++; sessionStorage.solPulls = S.pulls;
  const last = S.pulls % 4 === 0; if (S.used.length >= FORTUNES.length) S.used = []; const f = last ? LAST : pick(FORTUNES.filter(x => !S.used.includes(x))); if (!last) S.used.push(f); audio.preload(['voice/' + f.clip]);
  // the sand dollar hops into the slot
  S.shot = 'slot'; audio.play('pickup', { vol: .5 }); const a = coin.position.clone(), slot = V(.215, .775, .40); const q0 = coin.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)); coinHover = 0;
  await tween(.75, k => { coin.position.lerpVectors(a, slot, k); coin.position.y += Math.sin(k * Math.PI) * .17; coin.position.z += Math.sin(k * Math.PI) * .09; coin.quaternion.slerpQuaternions(q0, q1, Math.min(1, k * 1.25)); }, E.io); await wait(.1); audio.play('coin', { vol: .9 }); await tween(.28, k => coin.position.z = lerp(.40, .335, k), E.in); coin.visible = false; audio.play('clunk', { vol: .7, delay: .12 });
  // lights on, he wakes up
  S.shot = 'box'; S.wantDusk = .82; tween(1.5, k => S.bulbs = k, E.lin); audio.music(.5, 2.5); await wait(.55); sol.jolt(1.2); Object.assign(sol.want, { awake: 1, perk: 1, brow: 1, shades: 0, smile: -.1, wide: .2 }); audio.play('rustle', { vol: .4 }); await wait(.65); Object.assign(sol.want, { perk: .1, brow: .15, smile: .55, wide: .5 }); await speak(S.pulls === 1 ? LINES.wake[0] : LINES.wake[1 + S.pulls % 2], .35);
  // shades down, hands up, the float swirls
  Object.assign(sol.want, { shades: 1, hands: 1, lean: 1, brow: .4, smile: .2 }); audio.play('swish', { vol: .35 }); tween(1.6, k => S.read = k, E.io); await wait(.8); await speak(LINES.read[(S.pulls - 1) % 3], .5); Object.assign(sol.want, { perk: .7, brow: 1, lean: 1.3 }); await tween(.9, k => S.read = 1 + k * .55); audio.play('bell', { vol: .55 }); sol.jolt(.6);
  // the card
  S.shot = 'slot'; Object.assign(sol.want, { hands: 0, lean: .3, perk: 0, brow: .2, smile: .85, wide: .9, shades: 0 }); tween(1.4, k => S.read = 1.55 * (1 - k)); sol.want.look.set(-.3, -.8); makeCard(f); audio.play('print', { vol: .6 }); await printCard(); await wait(.2); S.shot = wide() ? 'card' : 'box'; openCard(f); sol.want.look.set(0, 0); S.wantDusk = .35; audio.music(.16, 2);
  await speak(f, .9, true); await speak(LINES.done[(S.pulls - 1) % 3], .5); S.wantDusk = 0; audio.music(0, 3); tween(2.4, k => S.bulbs = 1 - k * .82, E.lin); S.busy = false;
  coin.visible = true; coin.quaternion.copy(q0); tween(.8, k => { coin.position.copy(coin0); coin.position.y += (1 - k) * .5; }, x => { const n = 7.56, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; }); audio.play('pickup', { vol: .3, delay: .28 }); label(last ? 'One more, then the beach' : 'Ask Sol again'); btn.classList.remove('off'); if (!S.card) S.shot = 'full';
}
function makeCard(f) { currentCard = ART.drawCard(f, 137 + S.pulls * 7); const t = new THREE.CanvasTexture(currentCard); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; card3.material.map?.dispose(); card3.material.map = t; card3.material.needsUpdate = true; }
async function printCard() {   // slides out of the slot in ratchets, face up, then drops
  card3.visible = true; const p = card3.geometry.attributes.position, H = .2744, base = V(-.09, .777, .374); await tween(1.25, k => { const st = Math.min(1, Math.floor(k * 9) / 9 + E.out((k * 9) % 1) / 9), out = st * H; for (let i = 0; i < p.count; i++) { const row = Math.floor(i / 2), d = Math.max(0, out - (1 - row / 12) * H), hid = d <= 0; const c = d * d * 1.9; p.setXYZ(i, (i % 2 ? .098 : -.098), hid ? 0 : -c, hid ? -.004 : d * .93); } p.needsUpdate = true; card3.geometry.computeVertexNormals(); card3.position.copy(base); card3.rotation.set(0, 0, 0); }, E.lin);
}

// ---------- the card up close ----------
const sheet = $('sheet'), face = $('face');
function openCard(f) { face.replaceChildren(currentCard); currentCard.setAttribute('role', 'img'); currentCard.setAttribute('aria-label', 'Sol says: ' + f.text); sheet.hidden = false; $('foot').classList.add('side'); const r = card3.getWorldPosition(V()).add(V(0, -.05, .14)).project(camera); face.style.setProperty('--x', (r.x * innerWidth / 2 + (wide() ? innerWidth * .19 : 0)) + 'px'); face.style.setProperty('--y', (-r.y * innerHeight / 2) + 'px'); void sheet.offsetWidth; sheet.classList.add('in'); card3.visible = false; audio.play('paper', { vol: .5 }); S.card = f; }
function closeCard() { if (sheet.hidden) return; sheet.classList.remove('in'); setTimeout(() => { if (!sheet.classList.contains('in')) { sheet.hidden = true; $('foot').classList.remove('side'); } }, 420); S.card = null; S.shot = S.busy ? 'box' : 'full'; }
$('keep').onclick = () => currentCard?.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'sol-says.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
$('back').onclick = () => { closeCard(); if (S.busy) hush(); };
btn.onclick = () => { closeCard(); show(); };

// ---------- things you can poke ----------
async function tapGlass() {
  audio.unlock(); audio.play('glass', { vol: .8 }); if (S.busy) { sol.jolt(.8); return; } S.busy = true; S.taps++; S.idle = 0; S.shot = 'box'; Object.assign(sol.want, { awake: 1, perk: 1, brow: 1, smile: -.6, shades: 0 }); sol.jolt(1.5); await wait(.35); sol.want.look.set(mouse.x, mouse.y); Object.assign(sol.want, { perk: 0, brow: -.8, wide: .25 }); await speak(LINES.glass[Math.min(2, S.taps - 1) % 3], .5); Object.assign(sol.want, { brow: 0, smile: .4 }); S.busy = false; if (!S.card) S.shot = 'full';
}
async function tickle() { S.busy = true; S.idle = 0; S.shot = 'box'; Object.assign(sol.want, { awake: 1, shades: 0, perk: .8, brow: .8, smile: .9, wide: .9 }); sol.jolt(1.8); await wait(.4); await speak(LINES.poke[0], .5); Object.assign(sol.want, { perk: 0, brow: 0, smile: .5 }); S.busy = false; if (!S.card) S.shot = 'full'; }
async function pokeGull() {
  audio.unlock(); S.gulls++; S.idle = 0; if (gull.away) return; audio.play('gull', { vol: .5, rate: .95 + Math.random() * .15, pan: .3 });
  if (S.gulls % 3 === 0) { gull.away = 1; audio.play('flap', { vol: .5 }); tween(.35, k => gull.flap = k); await tween(1.5, k => { gull.root.position.set(gull.p0.x + k * 1.5 + Math.sin(k * 5) * .1, gull.p0.y - Math.sin(k * 3.14) * .05 + k * k * 2.3, gull.p0.z + k * 1.6); }, E.in); gull.root.visible = false; await wait(6); gull.root.visible = true; audio.play('flap', { vol: .35 }); await tween(1.7, k => { const j = 1 - k; gull.root.position.set(gull.p0.x + j * 1.4, gull.p0.y + j * j * 1.9, gull.p0.z - j * .9); gull.flap = Math.min(1, j * 6); }, E.out); gull.flap = 0; gull.away = 0; return; }
  tween(.5, k => { gull.open = Math.sin(k * Math.PI); gull.root.position.y = gull.p0.y + Math.sin(k * Math.PI) * .045; gull.flap = Math.sin(k * Math.PI) * .6; }); if (!S.busy) { S.busy = true; S.shot = 'gull'; Object.assign(sol.want, { awake: 1, shades: 0, brow: .5 }); sol.want.look.set(.6, .9); await wait(.7); S.shot = 'box'; await speak(LINES.gull[(S.gulls - 1) % 2], .5); S.busy = false; if (!S.card) S.shot = 'full'; }
}

const mouse = new THREE.Vector2(0, 0), ndc = new THREE.Vector2(9, 9), ray = new THREE.Raycaster(), drag = { on: false, x: 0, y: 0, m: 0 }; let hover = '', coinHover = 0;
const boxOf = (a, b) => new THREE.Box3(V(...a), V(...b)), HIT = { glass: boxOf([-.41, .93, -.3], [.41, 1.73, .35]), coin: boxOf([.11, .9, .33], [.24, .98, .46]), slot: boxOf([.15, .7, .33], [.28, .85, .42]), jewel: boxOf([.28, .74, .33], [.34, .81, .42]) }, tmp = V();
function hitTest() {
  ray.setFromCamera(ndc, camera); let best = '', bd = 1e9; for (const [n, b] of Object.entries(HIT)) { const h = ray.ray.intersectBox(b, tmp); if (h) { const d = h.distanceTo(camera.position) - (n === 'glass' ? 0 : .06); if (d < bd) { bd = d; best = n; } } }
  if (gull && !gull.away) { const g = new THREE.Sphere(gull.root.position.clone().add(V(0, .1, 0)), .13); const h = ray.ray.intersectSphere(g, tmp); if (h && h.distanceTo(camera.position) < bd) best = 'gull'; } return best;
}
const el = renderer.domElement;
addEventListener('pointermove', e => { mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ndc.copy(mouse); S.idle = 0; if (drag.on) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); cam.uy = clamp(cam.uy - dx * .0045, -.62, .72); cam.up = clamp(cam.up + dy * .003, -.05, .32); } });
el.addEventListener('pointerdown', e => { Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, m: 0 }); mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ndc.copy(mouse); });
addEventListener('pointerup', e => { if (!drag.on) return; drag.on = false; if (drag.m > 9 || e.target !== el || S.mode === 'loading') return; if (S.card && !S.busy) return closeCard(); const h = hitTest(); if (h === 'coin' || h === 'slot') show(); else if (h === 'glass') tapGlass(); else if (h === 'gull') pokeGull(); else if (h === 'jewel') { audio.unlock(); audio.play('clunk', { vol: .5 }); tween(.5, k => jewel.emissiveIntensity = .4 + Math.sin(k * Math.PI) * 4); if (!S.busy) tickle(); } else if (S.card) closeCard(); });
$('mute').onclick = () => { audio.unlock(); const on = audio.toggle(); $('mute').setAttribute('aria-pressed', !on); $('mute').textContent = on ? 'Sound on' : 'Sound off'; };
addEventListener('keydown', e => { if (e.key === 'Escape' && S.card) closeCard(); });

// ---------- every frame ----------
const head = V(); let last = performance.now(), slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.1, (now - last) / 1000); last = now; step(raw * SPEED); composer.render();
  if (document.visibilityState === 'visible' && S.mode === 'ready') { slow = lerp(slow, raw, .02); if (slow > .034) { slow = .02; if (renderer.getPixelRatio() > .8) { renderer.setPixelRatio(Math.max(.8, renderer.getPixelRatio() - .25)); resize(); } else bloom.enabled = false; } }   // struggling? lower the sharpness, then drop the glow
}
function step(dt) {
  T += dt; for (const w of [...tweens]) { w.t += dt; const k = Math.min(1, w.t / w.sec); w.fn(w.e(k), k); if (k >= 1) { tweens.delete(w); w.done(); } }
  world.U.time.value = T; S.dusk = ease(S.dusk, S.wantDusk, 1.6, dt); world.setDusk(S.dusk); if (S.mode !== 'ready') return; moveCamera(dt); S.idle += dt;
  if (!S.busy) { const nap = S.idle > 14 && !S.card; Object.assign(sol.want, nap ? { awake: 0, shades: 1, hands: 0, perk: 0, brow: 0, lean: 0 } : sol.want.awake ? { hands: 0, lean: 0, perk: 0, shades: 0 } : {}); if (!nap) sol.want.look.set(mouse.x * .9, mouse.y * .7); }
  else if (sol.want.hands > .5) sol.want.look.set(Math.sin(T * 1.7) * .25, -.75); else if (sol.want.look.y > -.7) sol.want.look.set(mouse.x * .5, mouse.y * .3);
  const lv = audio.mouth(); sol.talk = T < talkUntil ? (lv ?? Math.max(0, Math.sin(T * 17) * .5 + Math.sin(T * 11.3) * .35 + .1)) : 0; sol.update(dt, T);
  ballU.t.value = T; ballU.on.value = Math.min(1.5, S.read); ballLight.intensity = S.read * .34 * (1 + .15 * Math.sin(T * 9)); inside.intensity = lerp(1.1, 1.9, S.bulbs) * (1 - .28 * Math.min(1, S.read)); bloom.strength = lerp(.22, .42, S.dusk);
  const lit = Math.max(.13, S.bulbs); for (let i = 0; i < 19; i++) { const chase = S.read > .2 ? .55 + .45 * Math.sin(T * 9 - i * 1.1) : .92 + .08 * Math.sin(T * 3 + i * 2.1), on = clamp(lit * 19 - i * (S.bulbs < 1 && S.wantDusk > 0 ? 1 : .0), .13, 1) * chase; bulbs.setColorAt(i, bulbCol.setRGB(.55 + 3.4 * on, .42 + 2.1 * on, .25 + .95 * on)); } bulbs.instanceColor.needsUpdate = true;
  jewel.emissiveIntensity = ease(jewel.emissiveIntensity, .4 + (S.busy ? 0 : .5 + .5 * Math.sin(T * 3)), 3, dt);
  hover = drag.on || S.card ? '' : hitTest(); if (!small) el.style.cursor = hover && !(S.busy && hover !== 'gull') ? 'pointer' : drag.on ? 'grabbing' : 'grab'; if (!S.busy) { const w = hover === 'coin' || hover === 'slot' ? 1 : 0; coinHover = ease(coinHover, w, 10, dt); const hop = calm ? 0 : Math.max(0, Math.sin(T * 1.6)) ** 24 * .02; if (![...tweens].some(x => x.sec === .8)) { coin.position.copy(coin0); coin.position.y += coinHover * .035 + hop; coin.rotation.set(coinHover * .55, coinHover * Math.sin(T * 3) * .3, 0); } }
  if (T > gull.next) { gull.next = T + .8 + Math.random() * 2.6; gull.want = Math.random() < .3 ? 0 : (Math.random() - .5) * 2.4; } const pull = S.shot === 'gull' ? -.4 : gull.want; gull.yaw = ease(gull.yaw, pull, 16, dt); gull.head.rotation.set(-gull.open * .5, gull.yaw, 0); gull.beak.rotation.x = gull.open * .6; gull.body.rotation.x = Math.sin(T * 1.3) * .015; gull.body.position.y = gull.y0 + Math.sin(T * 2.1) * .0012; const fl = gull.flap * Math.sin(T * 34) * 1.1; gull.wl.rotation.z = gull.flap * 1.2 + fl; gull.wr.rotation.z = -gull.flap * 1.2 - fl; gull.wl.scale.setScalar(1 + gull.flap * .55); gull.wr.scale.setScalar(1 + gull.flap * .55);
  if (say.classList.contains('in')) { sol.head.getWorldPosition(head).add(V(.2, .33, .1)).project(camera); const x = clamp((head.x + 1) / 2 * innerWidth, 24, innerWidth - 24), y = (1 - head.y) / 2 * innerHeight; const w = say.offsetWidth, left = clamp(x - 10, 14, innerWidth - w - 14); say.style.transform = `translate(${left}px, ${Math.max(12, y - say.offsetHeight)}px)`; say.style.setProperty('--tail', clamp(x - left + 4, 22, w - 30) + 'px'); }
}

resize(); requestAnimationFrame(frame);
load().then(() => { S.mode = 'ready'; document.body.classList.add('ready'); btn.classList.remove('off'); moveCamera(1); cam.d = fit(SHOTS.full) * 1.18; sol.want.shades = 1; sol.now.shades = 1; }).catch(e => { console.error(e); $('wait').textContent = 'Sol is out to lunch. Please reload the page.'; });
window.SOLDEV = { S, get sol() { return sol; }, get gull() { return gull; }, cam, camera, scene, renderer, world, audio, step, composer, show, tapGlass, pokeGull, SHOTS, THREE, FORTUNES, LAST, LINES };
