// The beach around the machine: sky, sea, sand, sea oats, light.
import * as THREE from 'three';

export const SUNDIR = new THREE.Vector3(-.62, .34, .7).normalize();

const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(234.34,435.345)); p+=dot(p,p+34.23); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+17.; a*=.5; } return s; }`;

const SKY = /* glsl */`
uniform float dusk,time; varying vec3 dir; ${NOISE}
vec3 sky(vec3 d){
  float y=max(d.y,0.); vec3 day=mix(mix(vec3(1.,.83,.62),vec3(.42,.76,.93),smoothstep(0.,.17,y)),vec3(.05,.4,.8),smoothstep(.06,.6,y));
  vec3 eve=mix(mix(vec3(1.,.5,.28),vec3(.86,.38,.5),smoothstep(0.,.16,y)),mix(vec3(.3,.2,.48),vec3(.05,.07,.2),smoothstep(.3,.8,y)),smoothstep(.06,.42,y)); vec3 c=mix(day,eve,dusk);
  vec2 q=d.xz/(y+.17); float n=fbm(q*vec2(.62,1.5)+vec2(time*.006,0.)),m=smoothstep(.5,.78,n)*smoothstep(.015,.2,y)*(1.-smoothstep(.62,1.,y)); vec3 lit=mix(vec3(1.,.95,.88),vec3(1.,.55,.45),dusk);
  c=mix(c,mix(lit,lit*vec3(.86,.84,.93),smoothstep(.62,.86,n)),m*.8); return c; }`;

export function buildWorld(scene, small) {
  const U = { dusk: { value: 0 }, time: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 dir; void main(){ dir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: SKY + 'void main(){ gl_FragColor=vec4(sky(normalize(dir)),1.);\n#include <colorspace_fragment>\n}' }));
  sky.renderOrder = -5; scene.add(sky);

  // sea: clear turquoise by the shore, deep blue at the horizon, soft lines of foam
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(170, 75, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: U, fog: false,
    vertexShader: 'varying vec3 wp; void main(){ vec4 w=modelMatrix*vec4(position,1.); wp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`uniform float dusk,time; varying vec3 wp; ${NOISE}
      void main(){ float far=clamp((-wp.z-9.)/55.,0.,1.),shore=-wp.z-9.; vec3 near=vec3(.36,.86,.82),mid=vec3(.06,.58,.7),deep=vec3(.03,.3,.52); vec3 c=mix(mix(near,mid,smoothstep(0.,.12,far)),deep,smoothstep(.12,.75,far));
        float w=fbm(vec2(wp.x*.35+time*.12,wp.z*1.7-time*.35)); c*=.86+.3*w; float gl=pow(vn(vec2(wp.x*2.4+time*.5,wp.z*9.+time*.9)),7.)*(1.-far*.6); c+=gl*mix(vec3(1.,.96,.85),vec3(1.,.6,.45),dusk)*.75;
        for(int i=0;i<3;i++){ float fi=float(i),p=mod(shore*.62+time*.16+fi*1.35+.35*fbm(vec2(wp.x*.28,fi*7.+time*.03)),4.05); float f=smoothstep(.16,0.,abs(p-.2))*smoothstep(.0,.6,fbm(vec2(wp.x*1.5,wp.z*3.+fi*9.+time*.1))+.12)*smoothstep(6.6,.4,shore); c=mix(c,vec3(1.,.99,.96),f*.9); }
        c=mix(c,vec3(.96,.93,.88),smoothstep(.5,0.,shore+.35*fbm(vec2(wp.x*.5,time*.08))-.1)*.75); c=mix(c,mix(vec3(.42,.68,.8),vec3(.8,.42,.45),dusk),smoothstep(.6,1.,far)*.4); c=mix(c,c*vec3(.72,.5,.72)+vec3(.12,.03,.05),dusk*.75);
        gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` }));
  sea.position.set(0, -.72, -46.3); scene.add(sea);

  // sand: flat by the water, soft dunes left and right of the boardwalk
  const hgt = (x, z) => { const s = THREE.MathUtils.smoothstep; const side = s(Math.abs(x + .3), 2.4, 6.2), b = s(-z, 1.2, 3.2) * (1 - s(-z, 5.2, 8.6)); const n = Math.sin(x * .7 + 1.3) * Math.cos(z * .55 + .4) * .5 + Math.sin(x * 1.7 + z * 1.2) * .22; return -.52 + side * b * (.95 + n * .5) + side * (1 - s(-z, .5, 2.6)) * (.32 + n * .2) + Math.sin(x * 2.3 + z * 3.1) * .012 - s(-z, 6.5, 9.6) * .24; };
  const sg = new THREE.PlaneGeometry(44, 26, 220, 130).rotateX(-Math.PI / 2); sg.translate(0, 0, 1.6); const p = sg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hgt(p.getX(i), p.getZ(i))); sg.computeVertexNormals();
  const sandM = new THREE.MeshStandardMaterial({ color: '#fff3df', roughness: 1 });
  sandM.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wp; ${NOISE}`).replace('#include <map_fragment>', 'float gr=vn(wp.xz*220.)*.09+fbm(wp.xz*vec2(5.,14.))*.2; diffuseColor.rgb*=.82+gr+.06*sin(wp.z*26.+3.*fbm(wp.xz*2.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.66,.56),smoothstep(-8.6,-9.7,wp.z)*.6);'); };
  const sand = new THREE.Mesh(sg, sandM); sand.receiveShadow = true; scene.add(sand);

  // sea oats: clumps of blades with seed heads, moving in the wind
  const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77), P = [], N = [], CO = [], IX = [];
  const blade = (a, len, lean, w, col, col2, seed) => {
    const b0 = P.length / 3, n = 7, dx = Math.cos(a), dz = Math.sin(a), ox = (R() - .5) * .12, oz = (R() - .5) * .12;
    for (let i = 0; i <= n; i++) { const t = i / n, y = len * t * (1 - .22 * t * lean), r = lean * len * .62 * t * t, ww = w * (1 - t * .94); for (const s of [-1, 1]) { P.push(ox + dx * r - dz * ww * s, y, oz + dz * r + dx * ww * s); N.push(-dx * .5, .75, -dz * .5 + .4); const c = col.clone().lerp(col2, t); CO.push(c.r, c.g, c.b); } if (i < n) { const k = b0 + i * 2; IX.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    if (seed) for (let k = 0; k < 16; k++) { const t = .74 + .26 * k / 16, y = len * t * (1 - .22 * t * lean), r = lean * len * .62 * t * t, sd = k % 2 ? 1 : -1, q = P.length / 3, sz = .03 * (1.25 - (t - .74) * 2.6), droop = -.012 - R() * .02; const x = ox + dx * r, z = oz + dz * r; P.push(x, y, z, x - dz * sd * sz + dx * .012, y + droop + sz * .35, z + dx * sd * sz + dz * .012, x - dz * sd * sz * .7, y + droop - sz * .5, z + dx * sd * sz * .7); for (let m = 0; m < 3; m++) { N.push(0, .7, .7); const c = new THREE.Color(k % 3 ? '#d9ae62' : '#c4924a'); CO.push(c.r, c.g, c.b); } IX.push(q, q + 1, q + 2); }
  };
  for (let i = 0; i < 24; i++) blade(R() * 6.28, .34 + R() * .42, .5 + R() * .9, .0075, new THREE.Color('#5d8a4a'), new THREE.Color(R() > .5 ? '#a9bd62' : '#86a657'), false);
  for (let i = 0; i < 4; i++) blade(R() * 6.28, .85 + R() * .35, .35 + R() * .35, .0052, new THREE.Color('#9aa657'), new THREE.Color('#d8b56c'), true);
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); og.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); og.setAttribute('color', new THREE.Float32BufferAttribute(CO, 3)); og.setIndex(IX);
  const om = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85 });
  om.onBeforeCompile = s => { s.uniforms.time = U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', 'vec3 transformed=position; vec4 ip=instanceMatrix[3]; float sw=sin(time*1.25+ip.x*1.3+ip.z)+.5*sin(time*2.7+ip.x*3.1); transformed.x+=(.05+.032*sw)*position.y*position.y*1.5; transformed.z+=.02*cos(time*1.7+ip.x)*position.y*position.y;'); };
  const spots = []; let guard = 0; while (spots.length < (small ? 90 : 170) && guard++ < 6000) { const x = (R() - .5) * 19, z = 1.2 - R() * 8, y = hgt(x, z); if (y < -.22 || (Math.abs(x) < 2.95 && z > -1.75)) continue; if (R() > THREE.MathUtils.smoothstep(y, -.25, .5) + .12) continue; spots.push([x, y, z]); }
  const oats = new THREE.InstancedMesh(og, om, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); spots.forEach(([x, y, z], i) => { const s = .75 + R() * .7; m.compose(new THREE.Vector3(x, y - .02, z), q.setFromAxisAngle(up, R() * 6.28), new THREE.Vector3(s, s * (.85 + R() * .35), s)); oats.setMatrixAt(i, m); oats.setColorAt(i, new THREE.Color().setHSL(.12, .1, .82 + R() * .18)); }); oats.castShadow = !small; oats.receiveShadow = true; oats.frustumCulled = false; scene.add(oats);

  // light
  const sun = new THREE.DirectionalLight('#ffe2b4', 3.3); sun.position.copy(SUNDIR).multiplyScalar(9); sun.target.position.set(0, .9, 0); sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 3.6, bottom: -3, near: 1, far: 20 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .018; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#bfe4ff', '#e9cfa4', .55); scene.add(hemi);
  const col = { sunDay: new THREE.Color('#ffe2b4'), sunEve: new THREE.Color('#ff7d4f') };
  return { U, sun, hemi, sky, setDusk(d) { U.dusk.value = d; sun.intensity = THREE.MathUtils.lerp(3.3, .5, d); sun.color.copy(col.sunDay).lerp(col.sunEve, d); hemi.intensity = THREE.MathUtils.lerp(.55, .3, d); scene.environmentIntensity = THREE.MathUtils.lerp(.62, .24, d); } };
}

// A small picture of the surroundings used for reflections.
export function envMap(renderer, world) {
  const s = new THREE.Scene(), sky = new THREE.Mesh(world.sky.geometry, world.sky.material), g = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#cdb28c' })); g.position.y = -1.2; s.add(sky, g);
  const sunball = new THREE.Mesh(new THREE.SphereGeometry(4.5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.4, 4), toneMapped: false })); sunball.position.copy(SUNDIR).multiplyScalar(60); s.add(sunball);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .012).texture; pm.dispose(); return t;
}
