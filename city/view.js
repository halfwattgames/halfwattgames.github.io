// Rendering: materials, baked light, window rooms, trees, sky, day/night.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GX0, GZ0, GSIZE } from './kit.js';
export const U = { uDay:{ value:0 }, lmN:{ value:null }, lmD:{ value:null }, rooms:{ value:null }, varT:{ value:null }, uTime:{ value:0 }, uFog:{ value:new THREE.Color() } };
export const HAZE = { value:new THREE.Color(.05, .075, .16) };
export const SUN = new THREE.Vector3(-.40, .60, .69).normalize();
const TL = new THREE.TextureLoader();
const load = (n, srgb, rep = true) => new Promise((ok, no) => TL.load('assets/' + n, t => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; ok(t); }, undefined, no));

const LM_PARS = `uniform sampler2D lmN, lmD, varT; uniform float uDay; uniform vec3 uHaze; varying vec3 vW; varying vec2 vLM;
 vec3 bakedAt(vec2 p){ vec3 a=texture2D(lmN,p).rgb, b=texture2D(lmD,p).rgb; return mix(a*a*4.0*NIGHT_GAIN + b*b*vec3(.052,.098,.255), b*b*2.0*DAY_GAIN, uDay); }
 vec3 groundAt(vec2 xz){ return bakedAt(clamp(vec2((xz.x-(${GX0.toFixed(1)}))/${GSIZE.toFixed(1)}*.5,(xz.y-(${GZ0.toFixed(1)}))/${GSIZE.toFixed(1)}),vec2(.0005,.001),vec2(.4995,.999))); }`;
const DEF = { NIGHT_GAIN:'2.4', DAY_GAIN:'1.05' };
// swaps three's ambient for the baked light. mode: 'atlas' (uv from the kit) or 'world' (moving things sample the ground light under them)
export function baked(m, mode = 'atlas', extra) {
  m.defines = { ...(m.defines || {}), ...DEF };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { lmN:U.lmN, lmD:U.lmD, uDay:U.uDay, varT:U.varT, rooms:U.rooms, uTime:U.uTime, uHaze:HAZE });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n varying vec3 vW; varying vec2 vLM; ${mode === 'atlas' ? 'attribute vec2 aLM;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vec4 wp0=vec4(position,1.0);\n #ifdef USE_INSTANCING\n wp0=instanceMatrix*wp0;\n #endif\n vW=(modelMatrix*wp0).xyz; vLM=${mode === 'atlas' ? 'aLM' : 'vec2(0.)'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LM_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>\n ${mode === 'atlas' ? 'vec3 vr=texture2D(varT,vec2(vW.x+vW.z*.7,vW.y*.6+vW.z*.31)*.021).rgb; diffuseColor.rgb*=.80+.40*vr.r; diffuseColor.rgb*=mix(vec3(1.),vec3(1.03,1.,.95),vr.b);' : ''}`)
      .replace('#include <lights_fragment_maps>', `#if defined(RE_IndirectDiffuse)
         vec3 bk=${mode === 'atlas' ? 'bakedAt(vLM)' : 'groundAt(vW.xz)*(.55+.45*smoothstep(-1.,1.,inverseTransformDirection(geometryNormal,viewMatrix).y))'};
         irradiance = bk*PI;
       #endif
       #if defined(USE_ENVMAP) && defined(STANDARD) && defined(RE_IndirectSpecular)
         radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix(.55,1.,uDay);
       #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n { float hd=distance(vW,cameraPosition); gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,1.-exp(-pow(max(0.,hd-mix(260.,470.,uDay))/1150.,1.3))); }');
    extra?.(s);
  };
  m.customProgramCacheKey = () => mode + (extra ? extra.toString().length : 0);
  return m;
}

export async function assets(onStep, small) {
  const T = {}, jobs = [];
  const J = (k, n, srgb, rep) => jobs.push(load(n, srgb, rep).then(t => { T[k] = t; onStep?.(); }));
  for (const n of ['brick', 'stone', 'concrete', 'asphalt', 'paver', 'grass', 'roof', 'shingle', 'wood']) J(n, `tex/${n}.webp`, true);
  for (const n of ['brick_n', 'stone_n', 'paver_n', 'shingle_n', 'asphalt_n', 'water_n', 'var']) J(n, `tex/${n}.webp`, false);
  J('rooms', 'tex/rooms.webp', true, false); J('leaf', 'tex/leaf.webp', true, false); const sz = small ? '_s' : ''; J('lmN', `light_night${sz}.webp`, false, false); J('lmD', `light_day${sz}.webp`, false, false);
  await Promise.all(jobs); for (const k of ['lmN', 'lmD']) { T[k].generateMipmaps = false; T[k].minFilter = THREE.LinearFilter; T[k].needsUpdate = true; U[k].value = T[k]; }
  U.rooms.value = T.rooms; U.varT.value = T.var; return T;
}

function glassMat() {
  const m = new THREE.MeshStandardMaterial({ color:0x05070a, roughness:.06, metalness:0, vertexColors:true });
  return baked(m, 'atlas', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec4 aW; attribute vec2 aD; varying vec4 vRW; varying vec2 vRD, vRU; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRW=aW; vRD=aD; vRU=uv; vWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform sampler2D rooms; varying vec4 vRW; varying vec2 vRD, vRU; varying vec3 vWN;')
      .replace('#include <emissivemap_fragment>', `
        vec3 gN=normalize(vWN), gU=vec3(gN.z,0.,-gN.x), gV=normalize(vW-cameraPosition);
        vec3 rd=vec3(dot(gV,gU), gV.y, max(.02,-dot(gV,gN))); float depth=max(vRD.x*1.15,3.4); vec2 pp=vRU*vRD;
        float tx = rd.x>0. ? (vRD.x-pp.x)/rd.x : -pp.x/min(rd.x,-1e-4), ty = rd.y>0. ? (vRD.y-pp.y)/rd.y : -pp.y/min(rd.y,-1e-4), tt=min(min(tx,ty),depth/rd.z);
        vec2 q=(pp+rd.xy*tt)/vRD*2.-1.; float z=tt*rd.z/depth*2.; vec2 ru=clamp(.5+.5*q*(2./(2.+z)),.012,.988);
        float cell=floor(vRW.x+.5); float coat=step(63.5,cell); cell-=64.*coat; float lite=step(31.5,cell); cell-=32.*lite; if(fract(vRW.w*7.3)>.5) ru.x=1.-ru.x;
        vec2 au=(vec2(mod(cell,4.),floor(cell/4.))+vec2(ru.x,1.-ru.y))*.25; vec2 gx=dFdx(vRU)*.2, gy=dFdy(vRU)*.2;
        vec3 room=textureGrad(rooms,au,gx,gy).rgb*vColor; room*=room*.25+.85;
        float night=1.-uDay, lum=vRW.y, warm=fract(vRW.w*31.7); room*=mix(vec3(1.14,.72,.38),vec3(1.08,.83,.56),warm);
        float bl=step(1.-vRW.z,vRU.y); float slat=.8+.2*sin(vRU.y*vRD.y*95.); vec3 blind=mix(vec3(.95,.80,.58),vec3(.86,.84,.80),fract(vRW.w*13.1))*slat;
        vec3 lit=mix(room, blind*.42, bl*.94);
        float fr=0.; if(lite>.5){ vec2 e=min(pp,vRD-pp), w=fwidth(pp)*.7+.001; float t=mix(.075,.05,coat); fr=1.-smoothstep(t-w.x,t+w.x,e.x)*smoothstep(t-w.y,t+w.y,e.y); if(coat<.5) fr=max(fr,1.-smoothstep(.03,.03+w.x*1.5,abs(pp.x-vRD.x*.5))); fr*=clamp(.12/max(w.x,w.y),.25,1.); float sh=mix(1.,smoothstep(0.,.3,vRD.y-pp.y)*.5+.5,1.-coat); lit*=sh*mix(vec3(1.),vec3(1.08,.86,.62),coat*night); }
        float keep=1.-fr; totalEmissiveRadiance += (lit*lum*night*1.25 + lit*(.05+lum*.10)*uDay*mix(1.,.35,coat) + bl*blind*uDay*.10)*keep; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05),fr); roughnessFactor=mix(roughnessFactor,.6,fr); metalnessFactor=coat*keep*mix(.22,.62,uDay); if(coat>.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.42,.50)*vColor,keep);`);
  });
}
function chain() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#999'; g.lineWidth = 5; for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 8; return t; }
export function materials(T) {
  const S = o => baked(new THREE.MeshStandardMaterial({ vertexColors:true, metalness:0, ...o })), n = v => new THREE.Vector2(v, v);
  const flat = o => new THREE.MeshBasicMaterial({ vertexColors:true, ...o });
  return {
    brick:S({ map:T.brick, normalMap:T.brick_n, normalScale:n(.9), roughness:.88 }), stone:S({ map:T.stone, normalMap:T.stone_n, normalScale:n(.55), roughness:.8 }), concrete:S({ map:T.concrete, roughness:.85 }),
    asphalt:S({ map:T.asphalt, normalMap:T.asphalt_n, normalScale:n(.35), roughness:.62 }), paver:S({ map:T.paver, normalMap:T.paver_n, normalScale:n(.6), roughness:.78 }), grass:S({ map:T.grass, roughness:1 }), roof:S({ map:T.roof, roughness:.92 }),
    shingle:S({ map:T.shingle, normalMap:T.shingle_n, normalScale:n(1), roughness:.8 }), wood:S({ map:T.wood, roughness:.8 }), metal:S({ roughness:.42, metalness:.35 }), cloth:S({ roughness:.95 }), paint:S({ map:T.asphalt, roughness:.7, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }),
    leafy:S({ map:T.grass, roughness:1 }), glassy:S({ roughness:.1, metalness:.2 }), glass:glassMat(), mesh:S({ alphaMap:chain(), transparent:true, depthWrite:false, side:THREE.DoubleSide, roughness:.6 }), light:flat({}), sign:new THREE.MeshBasicMaterial({ transparent:true, depthWrite:false }),
  };
}
function signAtlas(k, M) {
  const B = Object.keys(k.buf).filter(n => n.split('|').pop() === 'sign').map(n => k.buf[n]); if (!B.length) return; const n = k.signs.length, cols = 4, rows = Math.ceil(n / cols), cw = 512, ch = 80, c = document.createElement('canvas'); c.width = cols * cw; c.height = Math.min(4096, THREE.MathUtils.ceilPowerOfTwo(rows * ch)); const g = c.getContext('2d'), asp = {};
  for (const b of B) for (let i = 0; i < b.uv.length / 2; i += 4) { const id = Math.floor(b.uv[i * 2]), d = Math.hypot(b.p[i * 3 + 3] - b.p[i * 3], b.p[i * 3 + 5] - b.p[i * 3 + 2]), h = b.p[i * 3 + 7] - b.p[i * 3 + 1]; asp[id] = d / h; }
  k.signs.forEach((s, i) => { const x = i % cols * cw, y = Math.floor(i / cols) * ch, W = (asp[i] || 6) * ch, sx = cw / W; g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip(); g.translate(x, y); g.scale(sx, 1); if (s.bg) { g.fillStyle = s.bg; g.fillRect(0, 0, W, ch); }
    let fs = 54; const F = () => s.font === 'serif' ? `700 ${fs}px Georgia, "Times New Roman", serif` : `700 ${fs}px Inter, "Segoe UI", sans-serif`; g.font = F(); const ls = s.font === 'serif' ? 5 : 3; if ('letterSpacing' in g) g.letterSpacing = ls + 'px'; while (g.measureText(s.text).width > W * .92 && fs > 16) { fs -= 2; g.font = F(); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = s.fg || '#fff'; g.fillText(s.text, W / 2 + ls / 2, ch / 2 + 3); g.restore(); });
  for (const b of B) for (let i = 0; i < b.uv.length; i += 2) { const id = Math.floor(b.uv[i]), u = b.uv[i] - id; b.uv[i] = (id % cols * cw + 1 + u * (cw - 2)) / c.width; b.uv[i + 1] = 1 - (Math.floor(id / cols) * ch + 1 + (1 - b.uv[i + 1]) * (ch - 2)) / c.height; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; M.sign.map = t;
}
export function meshes(k, M) {
  const G = new THREE.Group(); G.parts = {}; signAtlas(k, M);
  for (const id in k.buf) { const [part, name] = id.includes('|') ? id.split('|') : ['', id], b = k.buf[id], g = new THREE.BufferGeometry(), n = b.p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    const N = new Int8Array(n * 3); for (let i = 0; i < n * 3; i++) N[i] = Math.max(-127, Math.min(127, Math.round(b.n[i] * 127))); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    if (name !== 'light' && name !== 'sign') { const L = new Uint16Array(n * 2); for (let i = 0; i < n * 2; i++) L[i] = Math.round(Math.max(0, Math.min(1, b.lm[i])) * 65535); g.setAttribute('aLM', new THREE.BufferAttribute(L, 2, true)); }
    if (name === 'light') g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); else { const c = new Uint16Array(n * 3); for (let i = 0; i < n * 3; i++) c[i] = Math.min(65535, b.c[i] * 32768); g.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); }
    if (b.w) { g.setAttribute('aW', new THREE.Float32BufferAttribute(b.w, 4)); g.setAttribute('aD', new THREE.Float32BufferAttribute(b.d, 2)); }
    const ix = new Uint32Array(n / 4 * 6); for (let i = 0, j = 0; i < n; i += 4) { ix[j++] = i; ix[j++] = i + 1; ix[j++] = i + 2; ix[j++] = i; ix[j++] = i + 2; ix[j++] = i + 3; } g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = new THREE.Mesh(g, M[name]); m.name = name; m.castShadow = !['paint', 'grass', 'asphalt', 'paver', 'light', 'sign'].includes(name); m.receiveShadow = name !== 'light' && name !== 'sign'; m.matrixAutoUpdate = false; if (name === 'sign' || name === 'mesh') { m.renderOrder = 3; m.castShadow = false; } if (part) { (G.parts[part] ||= new THREE.Group()).add(m); m.matrixAutoUpdate = true; } else G.add(m); b.p = b.n = b.uv = b.lm = b.c = b.w = b.d = null; }
  return G;
}
// colours above were stored at half scale
export function fixColors(M) { for (const n in M) if (!['light', 'sign', 'glass'].includes(n)) M[n].color.setScalar(2); M.grass.color.setRGB(1.72, 1.42, 1.5); M.leafy.color.setRGB(2.1, 1.75, 1.8); }

export function trees(k, T, rand) {
  const G = new THREE.Group(), kinds = 3, geos = [];
  for (let v = 0; v < kinds; v++) { const p = [], n = [], uv = [], c = [], ix = []; const cards = 120; const blobs = []; const nb = 7 + v; for (let i = 0; i < nb; i++) { const a = i / nb * 6.28 + rand() * .8, r = i === 0 ? 0 : .75 + rand() * .5; blobs.push([Math.sin(a) * r, 3.5 + rand() * 2.1 + (i === 0 ? 1.1 : 0), Math.cos(a) * r, .95 + rand() * .45]); }
    for (let i = 0; i < cards; i++) { const B = blobs[i % nb], d = new THREE.Vector3().setFromSphericalCoords(1, Math.acos(1 - 1.75 * rand()), rand() * 6.28), P = new THREE.Vector3(B[0], B[1], B[2]).addScaledVector(d, B[3] * (.55 + .45 * rand())), s = .62 + rand() * .38, ax = new THREE.Vector3().randomDirection(), nn = d.clone().multiplyScalar(.8).add(new THREE.Vector3(P.x, (P.y - 4) * .9, P.z).multiplyScalar(.45)).normalize(), t = new THREE.Vector3().crossVectors(d.clone().addScaledVector(ax, .7).normalize(), ax).normalize(), q = new THREE.Vector3().crossVectors(d.clone().addScaledVector(ax, .7).normalize(), t).normalize(), o = p.length / 3;
      const sh = .5 + .5 * Math.min(1, Math.max(0, (P.y - 2.6) / 3.6)) * (.75 + .25 * d.y); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { const w = P.clone().addScaledVector(t, a * s).addScaledVector(q, b * s); p.push(w.x, w.y, w.z); n.push(nn.x, nn.y, nn.z); uv.push((a + 1) / 2, (b + 1) / 2); c.push(sh, sh, sh); }); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); geos.push(g); }
  const leaf = baked(new THREE.MeshStandardMaterial({ map:T.leaf, alphaTest:.45, side:THREE.DoubleSide, vertexColors:true, roughness:.9, alphaToCoverage:true }), 'world', s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('irradiance = bk*PI;', 'irradiance = bk*PI*mix(.75+.45*(1.-smoothstep(2.,8.,vW.y)),1.,uDay);'); });
  const bark = baked(new THREE.MeshStandardMaterial({ color:0x4a3c30, roughness:1 }), 'world'), tg = new THREE.CylinderGeometry(.09, .17, 3.4, 7); tg.translate(0, 1.7, 0);
  const D = new THREE.Object3D(), list = k.trees, trunks = new THREE.InstancedMesh(tg, bark, list.length); for (let v = 0; v < kinds; v++) { const L = list.filter((_, i) => i % kinds === v), m = new THREE.InstancedMesh(geos[v], leaf, L.length); L.forEach((t, i) => { D.position.set(t[0], t[1], t[2]); D.rotation.set(0, t[4], 0); D.scale.set(t[3], t[3] * (.92 + rand() * .2), t[3]); D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.setColorAt(i, new THREE.Color().setHSL(.215 + rand() * .06, .20 + rand() * .12, .34 + rand() * .13)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); }
  list.forEach((t, i) => { D.position.set(t[0], t[1], t[2]); D.rotation.set(0, t[4], 0); D.scale.setScalar(t[3]); D.updateMatrix(); trunks.setMatrixAt(i, D.matrix); }); trunks.castShadow = true; trunks.frustumCulled = false; G.add(trunks); return G;
}

export function sky() {
  const m = new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, fog:false, uniforms:{ uDay:U.uDay, sun:{ value:SUN } }, vertexShader:'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader:`varying vec3 d; uniform float uDay; uniform vec3 sun; void main(){ vec3 v=normalize(d); float h=max(v.y,0.);
      vec3 n=mix(vec3(.026,.048,.130),vec3(.005,.013,.046),pow(h,.45)); n+=vec3(.30,.16,.09)*exp(-h*14.)*.16; n+=vec3(.10,.14,.30)*exp(-h*3.)*.22*(.5+.5*dot(normalize(vec3(v.x,0.,v.z)),normalize(vec3(-.8,0.,.2))));
      vec3 y=mix(vec3(.62,.74,.86),vec3(.16,.34,.66),pow(h,.55)); float s=max(dot(v,sun),0.); y+=vec3(1.,.85,.6)*(pow(s,350.)*6.+pow(s,8.)*.12);
      vec3 c=mix(n,y,uDay); if(v.y<0.) c*=mix(1.,.45,smoothstep(0.,-.25,v.y)); gl_FragColor=vec4(c,1.); #include <colorspace_fragment>
    }`.replace('#include', '\n#include') });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}
export function halos(k) { const L = k.halos.filter(h => h[3] > 0), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap(h => h.slice(0, 3)), 3));
  const m = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:{ uDay:U.uDay, px:{ value:1 } }, vertexShader:'uniform float px; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=px*2.6/-p.z; }', fragmentShader:'uniform float uDay; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-r),2.6); gl_FragColor=vec4(vec3(1.,.66,.36)*a*.22*(1.-uDay),1.); }' }); const p = new THREE.Points(g, m); p.frustumCulled = false; return p; }

export class View {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference:'high-performance' }); this.phone = innerWidth < 760; r.setPixelRatio(Math.min(devicePixelRatio, this.phone ? 1.6 : 1.5)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, 3, 5200); this.sky = sky(); this.scene.add(this.sky);
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 1); s.position.copy(SUN).multiplyScalar(260); s.castShadow = true; s.shadow.mapSize.set(this.phone ? 2048 : 4096, this.phone ? 2048 : 4096); Object.assign(s.shadow.camera, { left:-190, right:190, top:190, bottom:-190, near:20, far:560 }); s.shadow.bias = -.0004; s.shadow.normalBias = .12; s.shadow.radius = 2.5; this.scene.add(s, s.target);
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { samples:this.phone ? 2 : 4, type:THREE.HalfFloatType })); this.composer.addPass(new RenderPass(this.scene, this.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .32, .5, 1.0); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass()); this.pm = new THREE.PMREMGenerator(r);
  }
  size(w, h) { this.renderer.setSize(w, h, false); this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.halo) this.halo.material.uniforms.px.value = h * this.renderer.getPixelRatio() / Math.tan(this.camera.fov * Math.PI / 360); }
  // reflections: photograph the finished city from above the middle, once per time of day
  warm() { const s = new THREE.Scene(); s.background = new THREE.Color(.1, .12, .2); this.scene.environment = this.dummy = this.pm.fromScene(s).texture; this.renderer.setRenderTarget(this.composer.renderTarget1); const p = this.renderer.compileAsync(this.scene, this.camera); this.renderer.setRenderTarget(null); return p; }
  capture(at) { const rt = new THREE.WebGLCubeRenderTarget(256, { type:THREE.HalfFloatType, generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(1, 4200, rt), e = this.scene.environment; c.position.copy(at); const tm = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping; this.scene.environment = this.dummy || null; c.update(this.renderer, this.scene); this.scene.environment = this.pm.fromCubemap(rt.texture).texture; this.renderer.toneMapping = tm; rt.dispose(); return this.scene.environment; }
  day(k) { U.uDay.value = k; HAZE.value.setRGB(.030 + k * .40, .050 + k * .50, .128 + k * .50); const mix = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), k); this.sun.color.copy(mix(0x7898ff, 0xffe7c8)); this.sun.intensity = .62 + k * 4.0; this.bloom.strength = .32 - k * .27; this.renderer.toneMappingExposure = 1.15 - k * .32; if (this.M) this.M.light.color.setScalar(1 - k * .82); if (this.M) this.M.sign.color.setScalar(2 - k * 1.1); }
}
