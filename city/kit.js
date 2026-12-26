// Building kit: turns "a facade 24 m wide with 6 floors" into real geometry (recessed windows, frames, sills, cornices...).
// Pure arrays, no three.js, so the same code runs in the browser and in node (which feeds the Blender light bake).
// Units are metres. x right, y up, z toward the viewer.
export const GX0 = -175, GZ0 = -185, GSIZE = 350;      // area covered by the baked ground light
const ATLAS = 2048, DENS = 3.0;                         // building light atlas, texels per metre
export function rng(seed) { let s = seed >>> 0; const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (a, b) => a + f() * (b - a); f.i = (a, b) => Math.floor(f.r(a, b + 1)); f.pick = a => a[Math.floor(f() * a.length)]; f.p = q => f() < q; return f; }
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
export const col = h => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const TILE = { brick:2.4, stone:3, concrete:4, asphalt:5, paver:3, grass:6, roof:5, shingle:2.4, wood:2, metal:4, paint:5, light:1, sign:1, glass:1 };

export class Kit {
  constructor(seed = 1) {
    this.buf = {}; this.proxies = []; this.occ = []; this.lamps = []; this.signs = []; this.trees = []; this.halos = []; this.parked = [];
    this.rand = rng(seed); this.shelves = []; this.shelfY = 2; this.dens = DENS; this.part = ''; this.solid = []; this.doors = {}; this.props = []; this.info = {}; this.beacons = [];
  }
  b(m) { return this.buf[this.part + m] ||= { p:[], n:[], uv:[], lm:[], c:[], w:m === 'glass' ? [] : null, d:m === 'glass' ? [] : null }; }
  // ---- light atlas: left half = ground seen from above, right half = every facade and roof
  alloc(w, h) {
    const D = this.dens, pw = Math.min(ATLAS - 8, Math.ceil(w * D) + 3), ph = Math.min(ATLAS - 8, Math.ceil(h * D) + 3);
    let s = this.shelves.filter(s => s.h >= ph && s.h <= ph * 1.35 + 4 && s.x + pw < ATLAS - 2).sort((a, b) => a.h - b.h)[0];
    if (!s) { s = { y:this.shelfY, h:ph, x:2 }; this.shelfY += ph + 1; if (this.shelfY > ATLAS) throw new Error('light atlas full'); this.shelves.push(s); }
    const x = s.x, y = s.y; s.x += pw + 1;
    return (a, t) => [.5 + (x + 1.5 + Math.max(0, Math.min(1, a / w)) * (pw - 3)) / ATLAS * .5, (y + 1.5 + Math.max(0, Math.min(1, t / h)) * (ph - 3)) / ATLAS];
  }
  groundLM(x, z) { return [Math.max(0.0005, Math.min(.4995, (x - GX0) / GSIZE * .5)), Math.max(0.001, Math.min(.999, (z - GZ0) / GSIZE))]; }
  // raw quad: 4 points counter-clockwise seen from outside
  quad(m, P, n, uv, lm, c, c2) {
    const b = this.b(m); c2 = c2 || c;
    for (let i = 0; i < 4; i++) { b.p.push(P[i][0], P[i][1], P[i][2]); b.n.push(n[0], n[1], n[2]); b.uv.push(uv[i][0], uv[i][1]); b.lm.push(lm[i][0], lm[i][1]); const k = i < 2 ? c : c2; b.c.push(k[0], k[1], k[2]); }
  }
  frame(o, u, W, H, opt = {}) { const f = new Frame(this, o, u, W, H, opt); (this.frames ||= []).push(f); return f; }
  // small add-on (canopy, sign, screen frame): borrows the light on the ground in front of it instead of owning a baked wall
  deco(o, u, W, H) { const n = [-u[2], 0, u[0]]; return new Frame(this, o, u, W, H, { lm:a => this.groundLM(o[0] + u[0] * a + n[0] * 1.6, o[2] + u[2] * a + n[2] * 1.6) }); }
  // convex polygon lying flat (points clockwise or counter-clockwise from above), light from the ground map or a given function
  flat(m, pts, y, c, lm) {
    let A = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; }
    if (A > 0) pts = [...pts].reverse(); const t = TILE[m] || 1, L = lm || ((x, z) => this.groundLM(x, z)), v = p => [p[0], y, p[1]], uv = p => [p[0] / t, -p[1] / t];
    for (let i = 1; i < pts.length - 1; i += 2) { const q = [pts[0], pts[i], pts[i + 1], pts[Math.min(i + 2, pts.length - 1)]]; this.quad(m, q.map(v), [0, 1, 0], q.map(uv), q.map(p => L(p[0], p[1])), c); }
  }
  rectXZ(m, x0, x1, z0, z1, y, c, lm) { this.flat(m, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, c, lm); }
  // free-standing box, rotated around y. light: lm(x,z) (defaults to the ground map)
  box(m, x, y0, z, w, h, d, c, { rot = 0, lm, bottom = false, side = .8, top = 1, tile } = {}) {
    const C = Math.cos(rot), S = Math.sin(rot), t = tile || TILE[m] || 1, L = lm || ((a, b) => this.groundLM(a, b));
    const P = (a, y, b) => [x + a * C + b * S, y, z - a * S + b * C], X = w / 2, Z = d / 2, y1 = y0 + h, N = (a, b) => [a * C + b * S, 0, -a * S + b * C];
    const f = (p, n, W, H, s) => this.quad(m, p, n, [[0, y0 / t], [W / t, y0 / t], [W / t, (y0 + H) / t], [0, (y0 + H) / t]], p.map(q => L(q[0], q[2])), mul(c, s * .82), mul(c, s));
    f([P(-X, y0, Z), P(X, y0, Z), P(X, y1, Z), P(-X, y1, Z)], N(0, 1), w, h, side); f([P(X, y0, -Z), P(-X, y0, -Z), P(-X, y1, -Z), P(X, y1, -Z)], N(0, -1), w, h, side);
    f([P(X, y0, Z), P(X, y0, -Z), P(X, y1, -Z), P(X, y1, Z)], N(1, 0), d, h, side * .94); f([P(-X, y0, -Z), P(-X, y0, Z), P(-X, y1, Z), P(-X, y1, -Z)], N(-1, 0), d, h, side * .94);
    const T = (p, n, s) => this.quad(m, p, n, [[0, 0], [w / t, 0], [w / t, d / t], [0, d / t]], p.map(q => L(q[0], q[2])), mul(c, s));
    T([P(-X, y1, Z), P(X, y1, Z), P(X, y1, -Z), P(-X, y1, -Z)], [0, 1, 0], top); if (bottom) T([P(-X, y0, -Z), P(X, y0, -Z), P(X, y0, Z), P(-X, y0, Z)], [0, -1, 0], .5);
  }
  // cylinder / cone / tapered column. flutes: darkens alternate strips and pulls them in
  cyl(m, x, y0, z, r0, r1, h, seg, c, { lm, cap = true, flutes = false, tile, side = .9, a0 = 0, a1 = Math.PI * 2 } = {}) {
    const L = lm || ((a, b) => this.groundLM(a, b)), t = tile || TILE[m] || 1, sl = (r0 - r1) / h;
    for (let i = 0; i < seg; i++) {
      const A = a0 + (a1 - a0) * i / seg, B = a0 + (a1 - a0) * (i + 1) / seg, q = flutes && i % 2 ? .955 : 1, kA = flutes ? (i % 2 ? .955 : 1) : 1, kB = flutes ? (i % 2 ? 1 : .955) : 1;
      const p = (a, r, y) => [x + Math.sin(a) * r, y, z + Math.cos(a) * r], P = [p(A, r0 * kA, y0), p(B, r0 * kB, y0), p(B, r1 * kB, y0 + h), p(A, r1 * kA, y0 + h)];
      const b = this.b(m), s = side * (flutes && i % 2 ? .72 : 1), M = (A + B) / 2;
      const uv = [[A * r0 / t, y0 / t], [B * r0 / t, y0 / t], [B * r0 / t, (y0 + h) / t], [A * r0 / t, (y0 + h) / t]];
      [A, B, B, A].forEach((a, k) => { if (flutes) a = M + (i % 2 ? .3 : -.3) * .5; b.p.push(...P[k]); b.n.push(Math.sin(a), sl, Math.cos(a)); b.uv.push(...uv[k]); b.lm.push(...L(P[k][0], P[k][2])); const g = mul(c, s * (k < 2 ? .85 : 1)); b.c.push(g[0], g[1], g[2]); });
    }
    if (cap && r1 > .001) { const pts = []; for (let i = 0; i < seg; i++) { const a = a0 + (a1 - a0) * i / seg; pts.push([x + Math.sin(a) * r1, z + Math.cos(a) * r1]); } this.flat(m, pts, y0 + h, c, L); }
  }
  // thin round bar between two points (railings, cables, arms)
  bar(m, A, B, r, c, { lm, seg = 5 } = {}) {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d), w = d.map(v => v / l), up = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = v => { const k = Math.hypot(...v); return v.map(q => q / k); }, s = nz(X(w, up)), t = X(s, w), L = lm || ((a, b) => this.groundLM(a, b));
    for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, n = (q) => s.map((v, k) => v * Math.cos(q) + t[k] * Math.sin(q)), P = (O, q) => O.map((v, k) => v + n(q)[k] * r);
      const p = [P(A, b), P(A, a), P(B, a), P(B, b)]; this.quad(m, p, n((a + b) / 2), [[0, 0], [.1, 0], [.1, l], [0, l]], p.map(q => L(q[0], q[2])), c); }
  }
  ball(m, x, y, z, R, c, lm, seg = 10) { const rows = 6; for (let i = 0; i < rows; i++) { const a = -Math.PI / 2 + Math.PI * i / rows, b = a + Math.PI / rows; this.cyl(m, x, y + R * Math.sin(a), z, Math.max(.0005, R * Math.cos(a)), Math.max(.0005, R * Math.cos(b)), R * (Math.sin(b) - Math.sin(a)), seg, c, { lm, cap:false, side:1 }); } }
  disc(m, p, n, R, c, seg = 24, lm) { const u = [n[2], 0, -n[0]], L = lm || ((a, b) => this.groundLM(a, b)), q = i => { const a = i / seg * 6.2832; return [p[0] + u[0] * Math.cos(a) * R, p[1] + Math.sin(a) * R, p[2] + u[2] * Math.cos(a) * R]; }; for (let i = 0; i < seg; i += 2) { const P = [p, q(i), q(i + 1), q(i + 2)]; this.quad(m, P, n, P.map(v => [v[0], v[1]]), P.map(v => L(v[0], v[2])), c); } }
  tree(x, z, s = 1, y = .15, kind = 0) { this.trees.push([x, y, z, s, this.rand() * 6.28, kind]); }
  lamp(p, c, power, o = {}) { this.lamps.push({ p, c, power, ...o }); }
  sign(text, opt = {}) { this.signs.push({ text, ...opt }); return this.signs.length - 1; }
}

// A facade: local coords a (along, metres), y (up), d (outward). Everything on it shares one light rectangle.
export class Frame {
  constructor(k, o, u, W, H, { lm, off, noLM } = {}) {
    this.k = k; this.o = o; this.u = u; this.n = [-u[2], 0, u[0]]; this.W = W; this.H = H; this.off = off ?? k.rand() * 7; if (this.n[0] === 0) this.n[0] = 0;
    // u=+x -> n=+z
    this.lm = lm || (noLM ? () => [0, 0] : k.alloc(W, H)); this.own = !lm;
  }
  P(a, y, d) { const { o, u, n } = this; return [o[0] + u[0] * a + n[0] * d, o[1] + y, o[2] + u[2] * a + n[2] * d]; }
  // light proxy for the bake: flat wall split into horizontal bands with their own glow
  proxy(bands) { this.lit = true; const { W, H } = this; (bands || [[0, H, null]]).forEach(([y0, y1, e]) => this.k.proxies.push({ p:[this.P(0, y0, 0), this.P(W, y0, 0), this.P(W, y1, 0), this.P(0, y1, 0)], lm:[this.lm(0, y0), this.lm(W, y0), this.lm(W, y1), this.lm(0, y1)], e })); return this; }
  rect(m, a0, a1, y0, y1, d, c, { s0 = 1, s1 = 1, tile } = {}) {
    if (a1 - a0 < .005 || y1 - y0 < .005) return; const t = tile || TILE[m] || 1, L = this.lm, f = this.off;
    this.k.quad(m, [this.P(a0, y0, d), this.P(a1, y0, d), this.P(a1, y1, d), this.P(a0, y1, d)], this.n, [[(a0 + f) / t, y0 / t], [(a1 + f) / t, y0 / t], [(a1 + f) / t, y1 / t], [(a0 + f) / t, y1 / t]], [L(a0, y0), L(a1, y0), L(a1, y1), L(a0, y1)], mul(c, s0), mul(c, s1));
  }
  side(m, a, y0, y1, d0, d1, dir, c, s = .8) {   // wall at constant a, facing dir (+1 = +u)
    const t = TILE[m] || 1, L = this.lm, n = [this.u[0] * dir, 0, this.u[2] * dir], [e, g] = dir > 0 ? [d1, d0] : [d0, d1];
    this.k.quad(m, [this.P(a, y0, e), this.P(a, y0, g), this.P(a, y1, g), this.P(a, y1, e)], n, [[e / t, y0 / t], [g / t, y0 / t], [g / t, y1 / t], [e / t, y1 / t]], [L(a, y0), L(a, y0), L(a, y1), L(a, y1)], mul(c, s));
  }
  lid(m, a0, a1, y, d0, d1, up, c, s = 1) {      // horizontal face, up or down
    const t = TILE[m] || 1, L = this.lm, l = [L(a0, y), L(a1, y), L(a1, y), L(a0, y)], [e, g] = up ? [d1, d0] : [d0, d1];
    this.k.quad(m, [this.P(a0, y, e), this.P(a1, y, e), this.P(a1, y, g), this.P(a0, y, g)], [0, up ? 1 : -1, 0], [[a0 / t, e / t], [a1 / t, e / t], [a1 / t, g / t], [a0 / t, g / t]], l, mul(c, s));
  }
  box(m, a0, a1, y0, y1, d0, d1, c, { front = 1, ends = true, bot = .5, top = 1, s0 = 1 } = {}) {
    this.rect(m, a0, a1, y0, y1, d1, c, { s0:front * s0, s1:front });
    if (ends) { this.side(m, a0, y0, y1, d0, d1, -1, c, .78 * front); this.side(m, a1, y0, y1, d0, d1, 1, c, .78 * front); }
    if (top) this.lid(m, a0, a1, y1, d0, d1, true, c, top); if (bot) this.lid(m, a0, a1, y0, d0, d1, false, c, bot);
  }
  // sloped quad between (y0,d0) and (y1,d1): awnings, roofs, pediments
  slope(m, a0, a1, y0, d0, y1, d1, c, s = 1, b0 = a0, b1 = a1) {
    const t = TILE[m] || 1, L = this.lm, dy = y1 - y0, dd = d1 - d0, l = Math.hypot(dy, dd), nd = dy / l, ny = -dd / l, n = [this.n[0] * nd, ny, this.n[2] * nd], q = a1 >= a0 ? 1 : -1;
    this.k.quad(m, [this.P(a0, y0, d0), this.P(a1, y0, d0), this.P(b1, y1, d1), this.P(b0, y1, d1)], n.map(v => v * q), [[a0 / t, 0], [a1 / t, 0], [b1 / t, l / t], [b0 / t, l / t]], [L(a0, y0), L(a1, y0), L(b1, y1), L(b0, y1)], mul(c, s));
  }
  glass(a0, a1, y0, y1, d, room, [ra0, ra1, ry0, ry1] = [a0, a1, y0, y1]) {   // room: {cell, lum, blind, seed}
    const b = this.k.b('glass'), L = this.lm, rw = ra1 - ra0, rh = ry1 - ry0; [[a0, y0], [a1, y0], [a1, y1], [a0, y1]].forEach(([a, y]) => {
      b.p.push(...this.P(a, y, d)); b.n.push(...this.n); b.uv.push((a - ra0) / rw, (y - ry0) / rh); b.lm.push(...L(a, y)); const t = room.tint || [1, 1, 1]; b.c.push(...t); b.w.push(room.cell + (room.flag || 0), room.lum, room.blind || 0, room.seed ?? this.k.rand()); b.d.push(rw, rh); });
  }
  sign(id, a0, a1, y0, y1, d) { const b = this.k.b('sign'), L = this.lm; [[a0, y0, 0, 0], [a1, y0, 1, 0], [a1, y1, 1, 1], [a0, y1, 0, 1]].forEach(([a, y, u, v]) => { b.p.push(...this.P(a, y, d)); b.n.push(...this.n); b.uv.push(id + u * .9999, v); b.lm.push(...L(a, y)); b.c.push(1, 1, 1); }); }

  // --- parts ---
  // window with reveal, frame, glazing bars, sill, lintel
  window(a0, a1, y0, y1, st, room, roomBox) {
    const r = st.reveal ?? .28, w = st.wall, c = st.tint, F = st.frame ?? [.05, .05, .055], fm = 'metal', t = st.fr ?? .07;
    this.side(w, a0, y0, y1, -r, 0, 1, c, .62); this.side(w, a1, y0, y1, -r, 0, -1, c, .62); this.lid(w, a0, a1, y1, -r, 0, false, c, .4); this.lid(st.sillMat || w, a0, a1, y0, -r, 0, true, st.trim || c, .9);
    this.glass(a0, a1, y0, y1, -r, room, roomBox);
    const g = -r + .05, R = (x0, x1, z0, z1, d = g) => this.rect(fm, x0, x1, z0, z1, d, F);
    R(a0, a1, y0, y0 + t); R(a0, a1, y1 - t, y1); R(a0, a0 + t, y0 + t, y1 - t); R(a1 - t, a1, y0 + t, y1 - t);
    const mx = (a0 + a1) / 2, my = (y0 + y1) / 2, b = t * .6, H = y1 - y0;
    if (st.panes === 'sash') { R(a0 + t, a1 - t, my - t * .5, my + t * .5, g + .03); }
    else if (st.panes === 'pair') { R(mx - b, mx + b, y0 + t, y1 - t); }
    else if (st.panes === 'pairsash') { R(mx - t * .7, mx + t * .7, y0 + t, y1 - t, g + .02); R(a0 + t, mx - t * .7, my - t * .4, my + t * .4); R(mx + t * .7, a1 - t, my - t * .4, my + t * .4); }
    else if (st.panes === 'grid') { const n = Math.max(2, Math.round((a1 - a0) / .8)), m = Math.max(2, Math.round(H / .75)); for (let i = 1; i < n; i++) { const x = a0 + (a1 - a0) * i / n; R(x - .025, x + .025, y0 + t, y1 - t); } for (let i = 1; i < m; i++) { const y = y0 + H * i / m; R(a0 + t, a1 - t, y - .025, y + .025, g + .005); } }
    else if (st.panes === 'transom') { const y = y1 - H * .27; R(a0 + t, a1 - t, y - b, y + b); R(mx - b, mx + b, y0 + t, y - b); }
    if (st.sill !== false) this.box(st.sillMat || w, a0 - .12, a1 + .12, y0 - .14, y0, 0, .11, st.trim || c, { top:1 });
    if (st.lintel === 'flat') this.box(st.sillMat || w, a0 - .15, a1 + .15, y1, y1 + .28, 0, .05, st.trim || c);
    else if (st.lintel === 'hood') { this.box(st.sillMat || w, a0 - .15, a1 + .15, y1 + .06, y1 + .3, 0, .07, st.trim || c); this.box(st.sillMat || w, a0 - .26, a1 + .26, y1 + .3, y1 + .44, 0, .24, st.trim || c); }
    else if (st.lintel === 'key') { this.rect(w, a0 - .1, a1 + .1, y1, y1 + .34, .015, mul(c, .8)); this.box(st.sillMat || w, mx - .14, mx + .14, y1 - .02, y1 + .42, 0, .1, st.trim || c); }
    if (st.surround) { const q = .16, tc = st.trim || c, sm = st.sillMat || w; this.box(sm, a0 - q, a0, y0, y1, 0, .06, tc, { top:0, bot:0 }); this.box(sm, a1, a1 + q, y0, y1, 0, .06, tc, { top:0, bot:0 }); this.box(sm, a0 - q, a1 + q, y1, y1 + q, 0, .06, tc); }
  }
  room(kind, st) { const r = this.k.rand, lit = r() < (st.lit ?? .55); const cell = kind === 'office' ? r.i(0, 4) : kind === 'lobby' ? r.i(5, 6) : kind === 'shop' ? r.i(12, 15) : r.i(7, 11);
    const office = kind === 'office'; return { cell, lum:lit ? r.r(.55, 1.15) * (st.lum ?? 1) * (office ? .75 : 1) : (r.p(.3) ? .06 : .015), blind:r.p(office ? .35 : .5) ? r.r(.15, office ? .55 : .75) : 0, seed:r() }; }
  // far-away facade: one wall quad, one quad per window (the shader draws the frame), real piers and ledges on top
  lite(y0, floors, fh, st) {
    const { W } = this, E = st.edge ?? 1.2, n = Math.max(1, Math.round((W - 2 * E) / st.bay)), bw = (W - 2 * E) / n, ww = Math.min(st.winW, bw - .35), H = floors * fh, P = st.pier;
    this.rect(st.wall, 0, W, y0, y0 + H, 0, st.tint, { s0:st.s0 ?? .9 });
    for (let f = 0; f < floors; f++) { const y = y0 + f * fh, s0 = y + st.sillH, s1 = Math.min(y + fh - .3, s0 + st.winH), dark = this.k.rand.p(st.darkFloor ?? .04);
      for (let i = 0; i < n; i++) { const m = E + bw * (i + .5), rm = this.room(st.kind || 'office', dark ? { ...st, lit:.04 } : st); rm.flag = 32; this.glass(m - ww / 2, m + ww / 2, s0, s1, .03, rm); }
      if (st.ledge && f && f % st.ledge === 0) this.box(st.trimMat || 'stone', 0, W, y - .16, y + .1, 0, .22, st.trim || st.tint, { ends:false, bot:.4 });
      if (st.sills) this.box(st.trimMat || 'stone', E, W - E, s0 - .16, s0, 0, .12, st.trim || st.tint, { ends:false, bot:0 }); }
    if (P) for (let i = 0; i <= n; i++) { const a = E + i * bw; this.box(P.m || st.wall, a - P.w / 2, a + P.w / 2, y0, y0 + H, 0, P.d, P.c || st.tint, { top:0, bot:0 }); }
    if (E > .5 && st.corners !== false && P) { this.box(st.wall, 0, E - P.w / 2 - .02, y0, y0 + H, 0, P.d * .7, st.tint, { top:0, bot:0 }); this.box(st.wall, W - E + P.w / 2 + .02, W, y0, y0 + H, 0, P.d * .7, st.tint, { top:0, bot:0 }); }
    return { n, E, bw };
  }
  // glass curtain wall: one pane per bay and floor, metal spandrels, optional fins
  curtain(y0, floors, fh, st) {
    const { W } = this, n = Math.max(1, Math.round(W / (st.bay || 3))), bw = W / n, sp = st.sp ?? .85, sc = st.spc || [.06, .07, .085], F = st.fins, group = st.group || 1; let rm, run = 0;
    for (let f = 0; f < floors; f++) { const y = y0 + f * fh, dark = this.k.rand.p(st.darkFloor ?? .06), full = !dark && this.k.rand.p(st.fullFloor ?? .10);
      for (let i = 0; i < n; i++) { if (i === 0 || (i % group === 0 && --run <= 0)) { rm = this.room(st.kind || 'office', { ...st, lit:dark ? .03 : full ? .97 : st.lit }); if (this.k.rand.p(.75)) rm.blind = 0; if (i === 0) this.fs = rm.seed; rm.seed = this.fs + (rm.seed - .5) * .002; rm.lum *= .9; run = this.k.rand.i(2, 6); rm.flag = 64 + (st.lite === false ? 0 : 32); if (st.glass) rm.tint = st.glass; } this.glass(i * bw, (i + 1) * bw, y + sp, y + fh, 0, { ...rm, cell:st.kind === 'lobby' ? rm.cell : this.k.rand.i(0, 4), seed:rm.seed + (this.k.rand.p(.5) ? .069 : 0) }, group > 1 ? [Math.floor(i / group) * group * bw, (Math.floor(i / group) + 1) * group * bw, y + sp - .2, y + fh] : undefined); }
      this.rect('metal', 0, W, y, y + sp, .03, sc); if (st.line) this.box('metal', -(st.mitre || 0), W + (st.mitre || 0), y + sp - .1, y + sp + .04, 0, st.line, st.linec || sc, { ends:false }); }
    if (F) for (let i = 0; i <= n; i += F.every || 1) this.box('metal', Math.max(0, i * bw - F.w / 2), Math.min(W, i * bw + F.w / 2), y0, y0 + floors * fh + (F.over || 0), 0, F.d, F.c, { bot:.5 });
    return { n, bw };
  }
  balcony(a0, a1, y, d, c, rail = [.12, .14, .16]) { this.box('concrete', a0, a1, y - .16, y, 0, d, c, { bot:.45 }); this.rect('glassy', a0, a1, y + .08, y + .98, d - .04, rail); this.box('metal', a0, a1, y + .98, y + 1.04, d - .07, d - .01, [.05, .055, .06]); for (const [a, q] of [[a0, -1], [a1, 1]]) { this.side('glassy', a, y + .08, y + .98, 0, d - .04, q, rail); this.side('glassy', a, y + .08, y + .98, 0, d - .04, -q, rail, .5); } }
  // one row of regular windows on a storey, wall pieces included. returns nothing; y0..y1 is the storey
  storey(y0, y1, st, { shade0 = 1, shade1 = 1, kind } = {}) {
    const { W } = this, n = Math.max(1, Math.round((W - 2 * (st.edge ?? .9)) / st.bay)), E = st.edge ?? .9, bw = (W - 2 * E) / n, ww = Math.min(st.winW, bw - .5), s0 = y0 + st.sillH, s1 = Math.min(y1 - .35, s0 + st.winH), w = st.wall, c = st.tint;
    this.rect(w, 0, W, y0, s0, 0, c, { s0:shade0 }); this.rect(w, 0, W, s1, y1, 0, c, { s1:shade1 });
    let a = 0; for (let i = 0; i < n; i++) { const m = E + bw * (i + .5), a0 = m - ww / 2, a1 = m + ww / 2; this.rect(w, a, a0, s0, s1, 0, c); a = a1; const pr = (bw - ww) / 2 - .1;
      this.window(a0, a1, s0, s1, st, this.room(kind || st.kind || 'flat', st), [a0 - Math.min(pr, .8), a1 + Math.min(pr, .8), y0 + .1, y1 - .15]);
      if (st.ac && this.k.rand.p(st.ac)) { const g = [.42, .42, .4]; this.box('metal', m - .38, m + .38, s0 + .02, s0 + .46, -.05, .38, g, { front:.8 }); this.rect('metal', m - .32, m + .32, s0 + .07, s0 + .41, .385, mul(g, .35)); }
    }
    this.rect(w, a, W, s0, s1, 0, c); return { n, E, bw };
  }
  cornice(y, c, { size = 1, dentils = true, m = 'stone' } = {}) {
    const { W } = this, s = size; this.box(m, -.08 * s, W + .08 * s, y, y + .35 * s, 0, .1 * s, c); this.box(m, -.3 * s, W + .3 * s, y + .62 * s, y + .82 * s, 0, .55 * s, c, { bot:.35 }); this.box(m, -.42 * s, W + .42 * s, y + .82 * s, y + 1.08 * s, 0, .7 * s, c, { bot:.4 }); this.rect(m, 0, W, y + .35 * s, y + .62 * s, .12 * s, c, { s0:.7, s1:.45 });
    if (dentils) for (let a = .15; a < W - .3 * s; a += .62 * s) this.box(m, a, a + .32 * s, y + .37 * s, y + .62 * s, .1 * s, .42 * s, c, { top:0, front:.86 });
  }
  belt(y, c, { h = .3, d = .14, m = 'stone' } = {}) { this.box(m, -d, this.W + d, y, y + h, 0, d, c, { bot:.45 }); }
  // shop windows between piers, with a sign band and awning
  shops(y0, y1, st, list) {
    const { W } = this, r = this.k.rand, P = st.pierW ?? .7, n = Math.max(1, Math.round((W - P) / (st.shopBay ?? 5))), bw = (W - P) / n, pc = st.base || st.trim, pm = st.baseMat || 'stone', gt = y1 - 1.05, F = st.shopFrame || [.03, .032, .036];
    for (let i = 0; i <= n; i++) { const a = i * bw; this.box(pm, a, a + P, y0, y1 - .35, -.3, .06, pc, { s0:.7 }); }
    this.rect(pm, 0, W, gt, y1, -.0, mul(pc, .9), { s0:.8 }); this.lid(pm, 0, W, gt, -.35, 0, false, pc, .35); this.box(pm, -.05, W + .05, y1 - .3, y1, 0, .2, pc);
    for (let i = 0; i < n; i++) { const a0 = i * bw + P, a1 = (i + 1) * bw, shop = list ? list[i % list.length] : null, m = (a0 + a1) / 2, door = r.p(.5) ? a0 + .25 : a1 - 1.35, F2 = shop?.frame || F;
      const lum = shop?.closed ? .05 : r.r(1.0, 1.5), rm = { cell:shop?.cell ?? r.i(12, 15), lum, blind:0, seed:r() }, g = -.32;
      this.glass(a0, a1, y0 + .05, gt, g, rm, [a0, a1, y0, gt + .25]); this.box('metal', a0, a1, y0, y0 + .45, g, g + .1, F2, { bot:0 }); this.rect('metal', a0, a1, gt - .75, gt - .67, g + .05, F2); this.rect('metal', a0, a1, gt - .08, gt, g + .06, F2);
      const k = Math.max(2, Math.round((a1 - a0) / 1.5)); for (let j = 0; j <= k; j++) { const x = a0 + (a1 - a0) * j / k; this.rect('metal', Math.max(a0, x - .04), Math.min(a1, x + .04), y0 + .45, gt, g + .055, F2); }
      this.rect('metal', door, door + 1.1, y0 + .02, gt - .7, g + .065, mul(F2, 1.5)); this.glass(door + .14, door + .96, y0 + .35, gt - .85, g + .07, rm, [a0, a1, y0, gt + .25]);
      if (shop?.sign) { const id = this.k.sign(shop.sign, { bg:shop.bg, fg:shop.fg, font:shop.font }), w = Math.min(a1 - a0 - .1, shop.sign.length * .42 + 1.1); this.box('metal', m - w / 2, m + w / 2, gt + .08, gt + .78, 0, .1, [.02, .02, .022]); this.sign(id, m - w / 2, m + w / 2, gt + .1, gt + .76, .115); }
      if (shop?.awn) { const c = col(shop.awn), q = Math.round((a1 - a0) / .45); for (let j = 0; j < q; j++) { const x0 = a0 + (a1 - a0) * j / q, x1 = a0 + (a1 - a0) * (j + 1) / q, cc = shop.stripe && j % 2 ? [.75, .73, .68] : c; this.slope('cloth', x0, x1, gt - .75, 1.35, gt + .05, .02, cc); this.rect('cloth', x0, x1, gt - 1, gt - .75, 1.35, cc, { s0:.85 }); this.slope('cloth', x1, x0, gt - .77, 1.33, gt + .03, .02, cc, .45); } }
      this.k.halos.push([...this.P(m, y0 + 1.6, .1), .0]);
    }
  }
}

// ---- roofs ----
// deck with parapet walls and coping around an axis-aligned rectangle; returns the light function for things standing on it
export function roof(k, x0, x1, z0, z1, y, { par = .9, wall = 'brick', tint = [.5, .5, .5], cope = [.55, .54, .5], deck = [.34, .34, .35], m = 'roof', thick = .3 } = {}) {
  const w = x1 - x0, d = z1 - z0, A = k.alloc(w, d), lm = (x, z) => A(x - x0, z - z0);
  k.flat(m, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, deck, lm); k.proxies.push({ p:[[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], lm:[lm(x0, z1), lm(x1, z1), lm(x1, z0), lm(x0, z0)], e:null });
  if (par) { const t = thick, cl = (v, a, b) => Math.max(a, Math.min(b, v)), q = Math.min(1.1, w / 3, d / 3), lp = (x, z) => lm(cl(x, x0 + q, x1 - q), cl(z, z0 + q, z1 - q)); [[(x0 + x1) / 2, z0 + t / 2, w, t], [(x0 + x1) / 2, z1 - t / 2, w, t], [x0 + t / 2, (z0 + z1) / 2, t, d - 2 * t], [x1 - t / 2, (z0 + z1) / 2, t, d - 2 * t]].forEach(([x, z, a, b]) => {
    k.box(wall, x, y, z, a, par, b, tint, { lm:lp }); k.box('stone', x, y + par, z, a + .1, .12, b + .1, cope, { lm:lp, bottom:true }); k.occ.push([x, y, z, a, par, b, 0]); }); }
  return lm;
}
export function hvac(k, x, y, z, w, h, d, lm, rot = 0) {   // rooftop unit: legs, casing, side grille, fans on top
  const g = [.40, .41, .42]; k.box('metal', x, y, z, w * .9, .2, d * .9, [.08, .08, .08], { lm, rot }); k.box('metal', x, y + .2, z, w, h, d, g, { lm, rot, bottom:true });
  k.box('metal', x, y + .35, z, w + .02, h * .55, d * .8, mul(g, .45), { lm, rot }); k.box('metal', x, y + .35, z, w * .8, h * .55, d + .02, mul(g, .5), { lm, rot });
  const n = Math.max(1, Math.round(w / 1.5)); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * w / n, X = x + o * Math.cos(rot), Z = z - o * Math.sin(rot), R = Math.min(w / n, d) * .38; k.cyl('metal', X, y + .2 + h, Z, R, R, .16, 14, g, { lm }); k.cyl('metal', X, y + .37 + h, Z, R * .84, R * .84, .005, 14, [.03, .03, .035], { lm }); k.box('metal', X, y + .38 + h, Z, R * 1.6, .01, .1, [.15, .15, .15], { lm, rot:rot + .6 }); k.box('metal', X, y + .38 + h, Z, .1, .01, R * 1.6, [.15, .15, .15], { lm, rot:rot + .6 }); }
  k.occ.push([x, y, z, w, h + .3, d, rot]);
}
export function vent(k, x, y, z, lm, h = .9) { k.cyl('metal', x, y, z, .16, .16, h, 8, [.33, .34, .35], { lm }); k.cyl('metal', x, y + h, z, .3, .05, .25, 8, [.33, .34, .35], { lm }); }
export function tank(k, x, y, z, lm, s = 1) {   // timber water tank on steel legs
  const c = [.30, .19, .12], R = 1.7 * s, h = 3.1 * s, L = 1.9 * s; for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar('metal', [x + a * R * .62, y, z + b * R * .62], [x + a * R * .62, y + L, z + b * R * .62], .09, [.06, .06, .065], { lm });
  for (const [a, b, e, f] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) k.bar('metal', [x + a * R * .62, y + .1, z + b * R * .62], [x + e * R * .62, y + L - .1, z + f * R * .62], .04, [.06, .06, .065], { lm });
  k.cyl('wood', x, y + L, z, R * 1.02, R * .96, h, 22, c, { lm }); [.2, .8, 1.5, 2.3, 2.9].forEach(t => k.cyl('metal', x, y + L + t * s, z, R * 1.035, R * 1.03, .07, 22, [.09, .08, .08], { lm, cap:false })); k.cyl('shingle', x, y + L + h, z, R * 1.12, .05, 1.15 * s, 22, [.16, .14, .13], { lm }); k.occ.push([x, y + L, z, R * 1.7, h + .8, R * 1.7, 0]);
}
export function bulkhead(k, x, y, z, w, d, lm, wall, tint) {   // stair head with a lit door
  k.box(wall, x, y, z, w, 2.9, d, tint, { lm, side:.9 }); k.box('metal', x, y + 2.9, z, w + .3, .16, d + .3, [.12, .12, .125], { lm, bottom:true }); k.box('metal', x, y, z + d / 2, 1, 2.15, .06, [.10, .13, .14], { lm }); k.box('light', x, y + 2.35, z + d / 2 + .1, .35, .12, .14, [1.6, 1.05, .55], { lm }); k.lamp([x, y + 2.3, z + d / 2 + .4], [1, .7, .4], 12); k.occ.push([x, y, z, w, 2.9, d, 0]);
}

// ---- outlines: point lists that run south, east, north, west, so every wall faces out ----
export const rectPts = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
export const chamfer = (x0, x1, z0, z1, c) => { const [a, b, d, e] = Array.isArray(c) ? c : [c, c, c, c], p = []; const add = (x, z) => p.push([x, z]);   // corners: se, ne, nw, sw
  add(x0 + e, z1); add(x1 - a, z1); if (a) add(x1, z1 - a); if (b) add(x1, z0 + b); else add(x1, z0); if (b) add(x1 - b, z0); if (d) add(x0 + d, z0); else add(x0, z0); if (d) add(x0, z0 + d); if (e) add(x0, z1 - e); return p.filter((q, i) => i === 0 || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > .01); };
export const roundRect = (x0, x1, z0, z1, R, n = 7) => { const [a, b, d, e] = Array.isArray(R) ? R : [R, R, R, R], p = [];   // se, ne, nw, sw radius
  const arc = (cx, cz, r, a0) => { if (!r) return p.push([cx, cz]); for (let i = 0; i <= n; i++) { const t = a0 + i / n * Math.PI / 2; p.push([cx + Math.sin(t) * r, cz + Math.cos(t) * r]); } };
  arc(x0 + e, z1 - e, e, -Math.PI / 2); arc(x1 - a, z1 - a, a, 0); arc(x1 - b, z0 + b, b, Math.PI / 2); arc(x0 + d, z0 + d, d, Math.PI); return p; };
export const ringPts = (cx, cz, r, n, a0 = 0) => Array.from({ length:n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; });
// one facade per edge; edges shorter than 6 m share a strip of the light map so curves stay cheap
export function walls(k, pts, y, H, { closed = true, share } = {}) {
  const N = pts.length, E = []; for (let i = 0; i < (closed ? N : N - 1); i++) { const p = pts[i], q = pts[(i + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]); E.push({ p, u:[(q[0] - p[0]) / l, 0, (q[1] - p[1]) / l], l }); }
  const out = []; let run = null; const off = k.rand() * 7;
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.l > 6 && !share) { run = null; out.push(new Frame(k, [e.p[0], y, e.p[1]], e.u, e.l, H)); continue; }
    if (!run) { let L = 0; for (let j = i; j < E.length && (E[j].l <= 6 || share); j++) L += E[j].l; run = { A:k.alloc(L, H), s:0 }; } const { A, s } = run; run.s += e.l; out.push(new Frame(k, [e.p[0], y, e.p[1]], e.u, e.l, H, { lm:(a, t) => A(s + a, t), off:off + s })); }
  return out;
}
// flat roof of any convex outline with a parapet
export function roofP(k, pts, y, { par = .9, wall = 'concrete', tint = [.4, .4, .4], cope = [.5, .5, .48], deck = [.34, .34, .35], m = 'roof', thick = .3, occ = true } = {}) {
  const X = pts.map(p => p[0]), Z = pts.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), A = k.alloc(x1 - x0, z1 - z0), lm = (x, z) => A(x - x0, z - z0), N = pts.length;
  k.flat(m, pts, y, deck, lm); for (let i = 1; i < N - 1; i += 2) { const q = [pts[0], pts[i], pts[i + 1], pts[Math.min(i + 2, N - 1)]]; k.proxies.push({ p:q.map(p => [p[0], y, p[1]]), lm:q.map(p => lm(p[0], p[1])), e:null }); }
  if (par) for (let i = 0; i < N; i++) { const p = pts[i], q = pts[(i + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, 0, (q[1] - p[1]) / l], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, L = (a) => { const x = p[0] + u[0] * a, z = p[1] + u[2] * a, D = Math.hypot(mx - x, mz - z) || 1, s = Math.min(1.3, D * .5) / D; return lm(x + (mx - x) * s, z + (mz - z) * s); }, F = new Frame(k, [p[0], y, p[1]], u, l, par, { lm:L }), t = Math.min(thick, .3);
    F.rect(wall, 0, l, 0, par, 0, tint); F.lid('stone', -.03, l + .03, par + .1, -t - .04, .06, true, cope); F.rect('stone', -.03, l + .03, par, par + .1, .06, cope); const G = new Frame(k, [q[0], y, q[1]], [-u[0], 0, -u[2]], l, par, { lm:a => L(l - a) }); G.rect(wall, 0, l, 0, par + .1, t, mul(tint, .8));
    if (occ && l > 4) k.occ.push([(p[0] + q[0]) / 2 - F.n[0] * .15, y, (p[1] + q[1]) / 2 - F.n[2] * .15, l, par, .3, Math.atan2(-u[2], u[0])]); }
  return lm;
}
// pitched roof over a rectangle. axis 'x': ridge runs along x. e = eaves overhang. gable walls get the wall material
export function gable(k, x0, x1, z0, z1, y, h, axis, { c = [.2, .19, .2], m = 'shingle', wall = 'brick', tint = [.5, .5, .5], trim = [.75, .74, .7], e = .45, g = .3 } = {}) {
  const X = axis === 'x', a0 = X ? x0 : z0, a1 = X ? x1 : z1, b0 = X ? z0 : x0, b1 = X ? z1 : x1, mid = (b0 + b1) / 2, half = (b1 - b0) / 2, sl = h / half, L = Math.hypot(half + e, sl * (half + e)), A = k.alloc(a1 - a0 + 2 * g, 2 * L), P = (a, yy, b) => X ? [a, yy, b] : [b, yy, a];
  for (const s of [-1, 1]) { const be = mid + s * (half + e), ye = y - sl * e, yr = y + h, nl = Math.hypot(1, sl), n = X ? [0, 1 / nl, s * sl / nl] : [s * sl / nl, 1 / nl, 0], lm = (a, t) => A(a - a0 + g, L + s * (L - t)), T = 2.4;
    const quad = (p, nn, uv, lmv, cc, mm = m, px = 0) => { const v1 = p[1].map((v, i) => v - p[0][i]), v2 = p[2].map((v, i) => v - p[0][i]), cr = [v1[1] * v2[2] - v1[2] * v2[1], v1[2] * v2[0] - v1[0] * v2[2], v1[0] * v2[1] - v1[1] * v2[0]]; if (cr[0] * nn[0] + cr[1] * nn[1] + cr[2] * nn[2] < 0) { p.reverse(); uv.reverse(); lmv.reverse(); } k.quad(mm, p, nn, uv, lmv, cc); if (px) k.proxies.push({ p:p.map(v => [...v]), lm:lmv.map(v => [...v]), e:null }); };
    const lt = .16, pr = [P(a0 - g, ye + lt, be), P(a1 + g, ye + lt, be), P(a1 + g, yr + lt, mid), P(a0 - g, yr + lt, mid)], W = a1 - a0 + 2 * g; quad(pr.slice(), n, [[0, 0], [W / T, 0], [W / T, L / T], [0, L / T]], [lm(a0 - g, 0), lm(a1 + g, 0), lm(a1 + g, L), lm(a0 - g, L)], c, m, 1);
    quad([P(a0 - g, ye, be), P(a1 + g, ye, be), P(a1 + g, yr, mid), P(a0 - g, yr, mid)], n.map(v => -v), [[0, 0], [W / T, 0], [W / T, 1], [0, 1]], [lm(a0, 0), lm(a1, 0), lm(a1, 0), lm(a0, 0)], mul(trim, .4), 'wood');
    quad([P(a0 - g, ye - .06, be), P(a1 + g, ye - .06, be), P(a1 + g, ye + lt, be), P(a0 - g, ye + lt, be)], X ? [0, 0, s] : [s, 0, 0], [[0, 0], [W / 3, 0], [W / 3, .1], [0, .1]], [lm(a0, 0), lm(a1, 0), lm(a1, 0), lm(a0, 0)], trim, 'wood');
    for (const q of [-1, 1]) { const a = q < 0 ? a0 - g : a1 + g, nn = X ? [q, 0, 0] : [0, 0, q]; quad([P(a, ye - .06, be), P(a, yr - .06, mid), P(a, yr + lt, mid), P(a, ye + lt, be)], nn, [[0, 0], [L / 3, 0], [L / 3, .1], [0, .1]], [lm(a, 0), lm(a, L), lm(a, L), lm(a, 0)], trim, 'wood');
      const w = q < 0 ? a0 : a1, bw = mid + s * half; quad([P(w, y, bw), P(w, y, mid), P(w, y + h, mid), P(w, y + h, mid)], nn, [[bw / 2.4, 0], [mid / 2.4, 0], [mid / 2.4, h / 2.4], [mid / 2.4, h / 2.4]], [lm(w, 0), lm(w, 0), lm(w, 0), lm(w, 0)], tint, wall); } }
  k.occ.push([(x0 + x1) / 2, y, (z0 + z1) / 2, X ? x1 - x0 : (x1 - x0) * .5, h * .6, X ? (z1 - z0) * .5 : z1 - z0, 0]);
}
