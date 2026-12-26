// The city itself: streets, blocks and every building, described with the kit.
import { Kit, Frame, rng, col, mul, roof, hvac, vent, tank, bulkhead, GX0, GZ0, GSIZE } from './kit.js';
import { parts, C, HW, SW, KERB } from './parts.js';
import { RX, RZ, h as hs, v as vs, legs, junction } from './net.js';
import { companies } from './companies.js';
import { fillers } from './fillers.js';
export { GX0, GZ0, GSIZE, RX, RZ, HW, SW, KERB };
export const cell = (i, j, i1 = i, j1 = j) => ({ x0:RX[i] + HW, x1:RX[i1 + 1] - HW, z0:RZ[j] + HW, z1:RZ[j1 + 1] - HW, cx:(RX[i] + RX[i1 + 1]) / 2, cz:(RZ[j] + RZ[j1 + 1]) / 2 });
export const SHORE = { x:156, z:150, R:16, y:-1.5 };     // quay edge and water level

export function buildCity({ only } = {}) {
  const k = new Kit(11), r = k.rand, on = id => !only || only.includes(id), P = parts(k), { street, box4, planter } = P, bench = P.bench;
  // ---- roads ----
  const RXE = RX[5] + HW + .2, RZE = RZ[5] + HW + .2; k.rectXZ('asphalt', GX0, RXE, GZ0, RZE, 0, [.215, .217, .225]);
  const paint = (x0, x1, z0, z1, c = C.paint, y = .012) => k.rectXZ('paint', x0, x1, z0, z1, y, c);
  // one stretch of street between two junctions. axis 0 runs along x
  const seg = (axis, c, a, b, ja, jb) => { const Q = (s0, s1, o0, o1, cc) => axis ? paint(c + o0, c + o1, s0, s1, cc) : paint(s0, s1, c + o0, c + o1, cc), A = a + (ja ? 12.2 : 0), B = b - (jb ? 12.2 : 0);
    const n = Math.round((B - A) / 5); for (let i = 0; i < n; i++) { const s = A + (B - A) * i / n; Q(s, s + 2.4, -.07, .07, C.yellow); }
    const PA = a + (ja ? 15 : 2), PB = b - (jb ? 15 : 2), m = Math.floor((PB - PA) / 6.1), p0 = (PA + PB) / 2 - m * 3.05; for (const o of [-1, 1]) for (let i = 0; i <= m; i++) { const s = p0 + i * 6.1; Q(s - .05, s + .05, o > 0 ? 3.45 : -5.4, o > 0 ? 5.4 : -3.45);
      if (i < m && r.p(.52)) { const t = s + 3.05 + r.r(-.25, .25), off = c + o * 4.45; k.parked.push({ x:axis ? off : t, z:axis ? t : off, y:.01, ry:axis ? (o > 0 ? Math.PI : 0) : (o > 0 ? Math.PI / 2 : -Math.PI / 2), kind:null, curb:1 }); } }
    for (const [q, d, j] of [[a, 1, ja], [b, -1, jb]]) { if (!j) continue; const mm = q + d * 7.6; for (let o = -4.9; o <= 4.9; o += .98) Q(mm - 1.3, mm + 1.3, o - .24, o + .24); const st = q + d * 10; Q(st - .2, st + .2, (axis ? -d : d) < 0 ? .25 : -3.3, (axis ? -d : d) < 0 ? 3.3 : -.25); } };
  for (let j = 0; j < 6; j++) for (let i = -1; i < 5; i++) if (hs(i, j)) seg(0, RZ[j], i < 0 ? GX0 : RX[i], RX[i + 1], i >= 0 && junction(i, j), junction(i + 1, j));
  for (let i = 0; i < 6; i++) for (let j = -1; j < 5; j++) if (vs(i, j)) seg(1, RX[i], j < 0 ? GZ0 : RZ[j], RZ[j + 1], j >= 0 && junction(i, j), junction(i, j + 1));

  // ---- blocks: kerb, sidewalk, corner radius ----
  const rounded = (x0, x1, z0, z1, R, n = 6) => { const p = []; [[x1 - R, z1 - R, 0], [x1 - R, z0 + R, 1], [x0 + R, z0 + R, 2], [x0 + R, z1 - R, 3]].forEach(([cx, cz, q]) => { for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2; p.push([cx + R * Math.sin(a), cz + R * Math.cos(a)]); } }); return p; };
  const block = (b, inner = [.33, .33, .335], mat = 'paver') => {
    const o = rounded(b.x0, b.x1, b.z0, b.z1, 3.2), i = rounded(b.x0 + .3, b.x1 - .3, b.z0 + .3, b.z1 - .3, 2.9);
    for (let q = 0; q < o.length; q++) { const a = o[q], c = o[(q + 1) % o.length], e = i[q], f = i[(q + 1) % i.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, n = [-(c[1] - a[1]) / l, 0, (c[0] - a[0]) / l], L = p => k.groundLM(p[0], p[1]);
      k.quad('stone', [[a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], KERB, c[1]], [a[0], KERB, a[1]]], n, [[0, 0], [l / 3, 0], [l / 3, .05], [0, .05]], [a, c, c, a].map(L), mul(C.kerb, .7));
      k.quad('stone', [[a[0], KERB, a[1]], [c[0], KERB, c[1]], [f[0], KERB, f[1]], [e[0], KERB, e[1]]], [0, 1, 0], [[0, 0], [l / 3, 0], [l / 3, .1], [0, .1]], [a, c, f, e].map(L), C.kerb); }
    k.flat('paver', i, KERB, C.walk);
    if (inner) k.rectXZ(mat, b.x0 + SW, b.x1 - SW, b.z0 + SW, b.z1 - SW, KERB + .012, inner);
  };
  const ctx = { k, r, on, P, block, cell, bench, planter, rounded, paint };

  // ================= Corporate Bank =================
  if (on('bank')) { const b = cell(4, 2); block(b, [.40, .385, .36]); street(b, { trees:'ewn', gaps:[['s', 101, 121]] }); const cx = 111, st = mul(C.stone, 1), dk = mul(C.stone, .8), W = 27, x0 = cx - W / 2, x1 = cx + W / 2, zb = b.z0 + SW + 2, zf = 6, H = 12.6;
    const f = box4(x0, x1, zb, zf, KERB, H), win = { wall:'stone', tint:st, winW:1.9, winH:4.6, sillH:3.1, bay:4.3, edge:1.4, frame:C.bronze, panes:'grid', lintel:'hood', surround:true, trim:mul(C.lime, 1.05), sillMat:'stone', reveal:.55, lit:1, lum:.9, kind:'lobby' };
    ['e', 'n', 'w'].forEach(q => { const F = f[q]; F.storey(0, 9.3, win); F.rect('stone', 0, F.W, 9.3, H, 0, st, { s1:.85 }); F.proxy([[0, 3, null], [3, 7.8, [.5, .33, .18]], [7.8, H, null]]); F.box('stone', -.15, F.W + .15, 0, 1.3, 0, .16, dk, { s0:.75 }); F.belt(1.3, st, { h:.18, d:.24 }); F.belt(9.3, C.lime, { h:.4, d:.22 }); F.cornice(H - 1.1, C.lime);
      const n = Math.round((F.W - 2.8) / 4.3), bw = (F.W - 2.8) / n; for (let i = 0; i <= n; i++) { const a = 1.4 + i * bw; F.box('stone', a - .42, a + .42, 1.48, 9.3, 0, .2, st, { top:0, bot:0, s0:.8 }); F.box('stone', a - .55, a + .55, 8.75, 9.3, 0, .3, C.lime); F.box('stone', a - .55, a + .55, 1.48, 1.9, 0, .3, C.lime); } });
    // front wall behind the columns: three tall doors, the round vault door glows in the middle bay
    const F = f.s, bays = [[x => x, 0]]; F.proxy([[0, .8, null], [.8, 8, [.9, .55, .26]], [8, H, null]]);
    const doors = [4.2, 13.5, 22.8], dw = 3.1; let a = 0; doors.forEach((m, i) => { const w = i === 1 ? 4.6 : dw, y1 = i === 1 ? 6.4 : 6.2, y0 = 1.65, p0 = m - w / 2, p1 = m + w / 2; F.rect('stone', a, p0, 0, H, 0, st, { s0:.9 }); F.rect('stone', p0, p1, y1, H, 0, st); F.rect('stone', p0, p1, 0, y0, 0, st);
      if (i !== 1) { F.window(p0, p1, y0, y1, { ...win, frame:C.bronze, sill:false, reveal:.6 }, { cell:5, lum:1.25, blind:0, seed:.4 }, [p0 - .3, p1 + .3, y0, y1 + .5]); }
      else { for (const s of [[p0, 1], [p1, -1]]) F.side('stone', s[0], y0, y1, -1.1, 0, s[1], st, .8); F.lid('stone', p0, p1, y1, -1.1, 0, false, st, .55); F.lid('stone', p0, p1, y0, -1.1, 0, true, st, .9); F.rect('stone', p0, p1, y0, y1, -1.1, mul(st, .75), { s0:.9, s1:.75 }); for (const e of [[p0 - .35, p0], [p1, p1 + .35]]) F.box('stone', e[0], e[1], y0, y1, 0, .14, C.lime, { top:0 }); F.box('stone', p0 - .35, p1 + .35, y1, y1 + .45, 0, .16, C.lime); F.box('stone', p0 - .7, p1 + .7, y1 + .45, y1 + .7, 0, .5, C.lime); }
      a = p1; }); F.rect('stone', a, F.W, 0, H, 0, st, { s0:.9 });
    k.vault = { x:cx, y:KERB + 1.65 + 2.35, z:zf - .95, r:2.0 }; k.lamp([cx, 6.0, zf + 2.2], [1, .75, .42], 150); [-9, 9].forEach(d => k.lamp([cx + d, 6.4, zf + 2.6], [1, .75, .42], 90)); 
    // steps, stylobate, columns
    const zp = 13.2, sy = KERB + 1.5; k.box('stone', cx, KERB, (zf + zp) / 2, W + .6, 1.5, zp - zf, st, { side:.85 }); for (let i = 0; i < 8; i++) k.box('stone', cx, KERB, zp + .2 + (7 - i) * .19 - .3, W - 5.4, .1875 * (i + 1) - .0, .4, mul(st, 1), { side:.7 });
    for (const s of [-1, 1]) { k.box('stone', cx + s * (W / 2 - 1.2), KERB, zp + 1.0, 2.7, 1.7, 2.6, C.lime); k.cyl('metal', cx + s * (W / 2 - 1.2), KERB + 1.7, zp + 1.1, .22, .12, 1.7, 10, C.bronze); [[0, 0, 2.05, .3], [.42, 0, 1.75, .2], [-.42, 0, 1.75, .2]].forEach(([dx, dz, h, q]) => k.ball('light', cx + s * (W / 2 - 1.2) + dx, KERB + 1.7 + h, zp + 1.1 + dz, q, [2.6, 1.7, .85])); k.lamp([cx + s * (W / 2 - 1.2), KERB + 3.9, zp + 1.1], [1, .7, .4], 55); k.halos.push([cx + s * (W / 2 - 1.2), KERB + 3.7, zp + 1.1, .8]); }
    const colH = 8.1, n = 6; for (let i = 0; i < n; i++) { const x = cx - W / 2 + 1.7 + i * (W - 3.4) / (n - 1), z = zp - 1.5; k.box('stone', x, sy, z, 1.9, .28, 1.9, C.lime); k.cyl('stone', x, sy + .28, z, .92, .86, .16, 20, C.lime); k.cyl('stone', x, sy + .44, z, .78, .66, colH - 1.3, 32, mul(C.lime, 1.02), { flutes:true, cap:false }); k.cyl('stone', x, sy + colH - .86, z, .7, .95, .36, 20, C.lime); k.box('stone', x, sy + colH - .5, z, 2.0, .5, 1.7, C.lime, { bottom:true }); k.occ.push([x, sy, z, 1.45, colH, 1.45, 0]);
      k.lamp([x, sy + .35, z - 1.3], [1, .72, .42], 60, { up:1 }); k.box('light', x, sy, z - 1.3, .3, .06, .3, [2.2, 1.5, .8]); }
    // entablature + pediment
    const ey = sy + colH, E = k.frame([x0 - .3, ey, zp - .35], [1, 0, 0], W + .6, 2.1), Ee = k.frame([x1 + .3, ey, zp - .35], [0, 0, -1], zp - .35 - zf, 2.1), Ew = k.frame([x0 - .3, ey, zf], [0, 0, 1], zp - .35 - zf, 2.1);
    [E, Ee, Ew].forEach(q => { q.rect('stone', 0, q.W, 0, 2.1, 0, C.lime); q.belt(.62, C.lime, { h:.12, d:.09 }); q.proxy(); q.cornice(1.35, C.lime, { size:.72 }); }); k.flat('stone', [[x0 - .3, zf], [x1 + .3, zf], [x1 + .3, zp - .35], [x0 - .3, zp - .35]], ey + 2.1, C.lime, (x, z) => E.lm(x - x0, 2));
    { const L = E.lm; k.quad('stone', [[x0 - .3, ey, zf], [x1 + .3, ey, zf], [x1 + .3, ey, zp - .35], [x0 - .3, ey, zp - .35]], [0, -1, 0], [[0, 0], [9, 0], [9, 2.3], [0, 2.3]], [L(0, .2), L(W, .2), L(W, .2), L(0, .2)], mul(C.lime, .8)); }
    E.sign(k.sign('CORPORATE BANK', { bg:null, fg:'#ffe2ae', font:'serif' }), 5.2, W - 4.6, .66, 1.46, .06);
    { const py = ey + 2.15, ph = 3.5, z1 = zp + .1, z0 = zf - 3, xl = x0 - .75, xr = x1 + .75, L = (x, y, z) => E.lm(x - x0, 1.6), tri = (z, n, c) => { const p = [[xl + .9, py, z], [xr - .9, py, z], [cx, py + ph - .55, z], [cx, py + ph - .55, z]]; if (n < 0) { [p[0], p[1]] = [p[1], p[0]]; } k.quad('stone', p, [0, 0, n], p.map(q => [q[0] / 3, q[1] / 3]), p.map(q => E.lm(q[0] - x0, 1.9)), c); };
      tri(z1 - .55, 1, mul(C.lime, .82)); tri(z0 + .4, -1, mul(C.lime, .82)); const sl = Math.atan2(ph, (xr - xl) / 2), len = Math.hypot(ph, (xr - xl) / 2);
      for (const s of [-1, 1]) { const A = [cx + s * (xr - xl) / 2, py], Bp = [cx, py + ph], nx = s * Math.sin(sl), ny = Math.cos(sl), R = (d0, d1, h0, h1, c, m) => { const o = (P, h) => [P[0] + nx * h, P[1] + ny * h], a0 = o(A, h0), b0 = o(Bp, h0), a1 = o(A, h1), b1 = o(Bp, h1), q = (p, nn, uv, c) => { if (s < 0) p = [p[1], p[0], p[3], p[2]]; k.quad(m, p, nn, uv, p.map(() => E.lm(W / 2, 1.9)), c); };
          q([[a1[0], a1[1], d1], [a1[0], a1[1], d0], [b1[0], b1[1], d0], [b1[0], b1[1], d1]], [nx, ny, 0], [[0, 0], [(d1 - d0) / 2.4, 0], [(d1 - d0) / 2.4, len / 2.4], [0, len / 2.4]], c); q([[a0[0], a0[1], d1], [a1[0], a1[1], d1], [b1[0], b1[1], d1], [b0[0], b0[1], d1]], [0, 0, 1], [[0, 0], [0, .1], [4, .1], [4, 0]], mul(C.lime, .95)); q([[b0[0], b0[1], d1], [b0[0], b0[1], d0], [a0[0], a0[1], d0], [a0[0], a0[1], d1]].map(p => p), [-nx, -ny, 0], [[0, 0], [1, 0], [1, 4], [0, 4]], mul(C.lime, .5)); };
        R(z0, z1 - .3, .0, .22, [.12, .17, .155], 'shingle'); R(z1 - .75, z1 + .25, -.18, .3, C.lime, 'stone'); R(z1 - .75, z1, -.42, -.18, C.lime, 'stone'); }
      k.cyl('stone', cx, py + 1.35, z1 - .52, .001, .001, .001, 3, C.lime); k.disc('metal', [cx, py + 1.25, z1 - .5], [0, 0, 1], .85, C.gold, 28, (x) => E.lm(W / 2, 1.9)); k.occ.push([cx, ey, (zf + zp) / 2 - .2, W, 2.1, zp - zf - .4, 0]); }
    // roof behind the pediment: attic, lantern dome, plant
    const lm = roof(k, x0, x1, zb, zf - .02, KERB + H, { wall:'stone', tint:st, cope:C.lime, par:1.1, thick:.5 }), ry = KERB + H; k.box('stone', cx, ry, -8.5, 13, 2.6, 12, st, { lm }); k.box('stone', cx, ry + 2.6, -8.5, 13.6, .35, 12.6, C.lime, { lm, bottom:true }); k.occ.push([cx, ry, -8.5, 13, 2.9, 12, 0]);
    const dy = ry + 2.95; k.cyl('stone', cx, dy, -8.5, 4.7, 4.7, 2.3, 32, C.lime, { lm }); for (let i = 0; i < 16; i++) { const q = i / 16 * 6.283; k.box('light', cx + Math.sin(q) * 4.68, dy + .5, -8.5 + Math.cos(q) * 4.68, .75, 1.3, .1, [1.5, .95, .5], { rot:q, side:1 }); } k.cyl('stone', cx, dy + 2.3, -8.5, 5.1, 5.1, .35, 32, C.lime, { lm });
    const dome = [.13, .25, .22]; let pr = 4.6, y = dy + 2.65; for (let i = 1; i <= 8; i++) { const q = i / 8 * Math.PI / 2 * .93, R = 4.6 * Math.cos(q), yy = dy + 2.65 + 3.5 * Math.sin(q); k.cyl('metal', cx, y, -8.5, pr, R, yy - y, 32, i % 2 ? dome : mul(dome, .93), { lm, cap:i === 8, flutes:false }); pr = R; y = yy; } k.cyl('stone', cx, y, -8.5, .55, .5, 1, 12, C.lime, { lm }); k.cyl('metal', cx, y + 1, -8.5, .6, .05, .7, 12, C.gold, { lm }); k.bar('metal', [cx, y + 1.7, -8.5], [cx, y + 5.5, -8.5], .04, C.dark, { lm }); k.occ.push([cx, dy, -8.5, 7.5, 5.6, 7.5, 0]);
    hvac(k, x0 + 3.4, ry, -16, 2.6, 1.3, 1.8, lm); hvac(k, x0 + 3.4, ry, -12.6, 2.6, 1.3, 1.8, lm); vent(k, x1 - 2.4, ry, -14, lm); vent(k, x1 - 3.4, ry, -14.6, lm, .6); bulkhead(k, x1 - 3.4, ry, 1.6, 3, 2.6, lm, 'stone', st);
    // forecourt: lawns, hedges, trees
    for (const s of [-1, 1]) { const X = cx + s * 12.4; k.rectXZ('grass', X - 4.9, X + 4.9, zp + 2.9, b.z1 - SW - .3, KERB + .03, C.grass.map(v => v * .5)); }
    [[-14.8, 16.9], [14.8, 16.9]].forEach(([dx, z]) => { k.tree(cx + dx, z - .6, .9); });
    for (const s of [-1, 1]) { const x = cx + s * 9.4; k.cyl('metal', x, KERB, b.z1 - 4.4, .07, .045, 10, 8, [.5, .5, .5]); k.ball('metal', x, 10.2, b.z1 - 4.4, .12, C.gold); k.flags = (k.flags || []).concat([[x, 9.9, b.z1 - 4.4]]); }
    k.doors.bank = { x:cx, z:zp + 2.4, side:'s' }; k.info.bank = { x:cx, z:-2, h:27, w:32, d:40 };
  }

  // ================= Northgate Lending: brick and limestone office, corner of the block, with a smaller neighbour =================
  if (on('fin')) { const b = cell(3, 2); block(b); street(b, { gaps:[['s', 55, 71]] }); const x0 = b.x0 + 14.5, x1 = b.x1 - SW, z0 = b.z0 + SW, z1 = b.z1 - SW, f1 = 5.2, fh = 3.7, N = 6, H = f1 + .9 + fh * N + 1.6, br = C.brick, li = C.lime;
    const f = box4(x0, x1, z0, z1, KERB, H), st = { wall:'brick', tint:br, trim:li, sillMat:'stone', winW:2.3, winH:2.35, sillH:.85, bay:4.1, edge:1.25, frame:[.04, .05, .055], panes:'pairsash', lintel:'key', kind:'office', lit:.62, base:li, baseMat:'stone', pierW:.95, shopBay:5.4 };
    const top = { ...st, wall:'stone', tint:li, lintel:null, surround:false, lit:.75, kind:'office' };
    const shops = { s:[{ sign:'NORTHGATE LENDING', cell:5, bg:null, fg:'#ffe9c4', font:'serif' }], e:[{ sign:'CAFE', cell:12, awn:0x7a1f22, stripe:1, bg:null, fg:'#ffd9a0' }, { sign:'BOOKS', cell:13, awn:0x1f4a3d, bg:null, fg:'#fff0d0' }], w:[{ cell:5 }], n:[{ cell:13, closed:1 }] };
    for (const q of ['s', 'e', 'n', 'w']) { const F = f[q]; F.proxy([[0, 4.3, q === 'n' ? [.05, .03, .02] : [2.2, 1.45, .8]], [4.3, f1 + .9, null], [f1 + .9, H - 1.6, [.16, .12, .08]], [H - 1.6, H, null]]);
      F.shops(0, f1, { ...st, shopBay:q === 's' ? 5.2 : 5.6 }, q === 's' ? Array.from({ length:9 }, (_, i) => ({ cell:i % 2 ? 5 : 6 })) : shops[q]); F.rect('stone', 0, F.W, f1, f1 + .9, 0, li); F.belt(f1 + .55, li, { h:.35, d:.3 });
      for (let i = 0; i < N; i++) { const y = f1 + .9 + i * fh; F.storey(y, y + fh, i >= N - 1 ? top : st, { shade1:i === N - 1 ? .7 : 1 }); if (i === N - 2) F.belt(y + fh - .18, li, { h:.36, d:.22 }); if (i === 0) F.belt(y + fh - .12, li, { h:.24, d:.1 }); }
      { const n = Math.max(1, Math.round((F.W - 2.5) / 4.1)), bw = (F.W - 2.5) / n, yb = f1 + .9 + fh, yt = f1 + .9 + fh * (N - 1) - .2; for (let i = 1; i < n; i++) { const a = 1.25 + i * bw; F.box('brick', a - .48, a + .48, yb + .15, yt - .9, 0, .24, br, { top:0, bot:.6 }); F.box('stone', a - .56, a + .56, yt - .9, yt - .3, 0, .32, li); F.box('stone', a - .56, a + .56, yb + .15, yb + .6, 0, .3, li); }
        for (let j = 1; j < N - 1; j++) for (let i = 0; i < n; i++) { const m = 1.25 + (i + .5) * bw, y = f1 + .9 + j * fh; F.box('brick', m - 1.05, m + 1.05, y + .12, y + .6, 0, .05, C.brickD, { front:.95 }); } }
      F.rect('stone', 0, F.W, H - 1.6, H, 0, li, { s0:.75 }); F.cornice(H - 1.45, li, { size:1.25 });
      for (const [a0, a1] of [[0, .62], [F.W - .62, F.W]]) for (let y = f1 + .95; y < H - fh - 1.9; y += .84) F.box('stone', a0, a1, y, y + .56, 0, .06, li, { ends:true }); }
    // entrance canopy with the name on it
    { const F = f.s, m = F.W / 2, w = 8.4; F.box('metal', m - w / 2, m + w / 2, 3.95, 4.55, 0, 2.6, C.bronze, { bot:.8 }); F.sign(k.sign('NORTHGATE LENDING', { fg:'#ffe6bd', font:'serif' }), m - w / 2 + .25, m + w / 2 - .25, 3.98, 4.52, 2.63); for (let i = 0; i < 4; i++) { const p = F.P(m - 3 + i * 2, 3.93, 1.4); k.box('light', p[0], p[1], p[2], .35, .03, .35, [3, 2.1, 1.2], { bottom:true, side:1 }); } k.lamp(F.P(m, 3.7, 1.4), [1, .74, .46], 160); [-1, 1].forEach(s => { k.bar('metal', F.P(m + s * 3.7, 4.55, 2.4), F.P(m + s * 3.7, 6.3, .1), .035, C.dark); const p = F.P(m + s * 4.9, 0, 1.1); planter(p[0], p[2], 1.2, 1.2, .7); }); }
    // roof: penthouse, tank, plant
    const ry = KERB + H, lm = roof(k, x0, x1, z0, z1, ry, { wall:'brick', tint:br, cope:li, par:1.1 }); const px0 = x0 + 5, px1 = x1 - 9, pz0 = z0 + 5, pz1 = z1 - 7, P = box4(px0, px1, pz0, pz1, ry, 4.2), ps = { ...st, tint:C.brickD, sillH:.9, winH:2.2, winW:1.7, bay:3.2, lintel:'flat', panes:'grid', lit:.8, kind:'flat' };
    for (const q of ['s', 'e', 'n', 'w']) { P[q].storey(0, 4.2, ps); P[q].proxy([[0, 4.2, [.3, .2, .1]]]); P[q].belt(3.85, li, { h:.35, d:.2 }); } const lp = roof(k, px0, px1, pz0, pz1, ry + 4.2, { wall:'brick', tint:C.brickD, cope:li, par:.6 }); tank(k, px0 + 3.2, ry + 4.2, pz0 + 3.4, lp, 1.05); hvac(k, px1 - 3, ry + 4.2, (pz0 + pz1) / 2, 3.2, 1.5, 2, lp); vent(k, px1 - 1.4, ry + 4.2, pz1 - 1.4, lp);
    hvac(k, x1 - 4.4, ry, z0 + 5, 3.4, 1.6, 2.2, lm); hvac(k, x1 - 4.4, ry, z0 + 9, 3.4, 1.6, 2.2, lm); for (let i = 0; i < 4; i++) vent(k, x0 + 2.2, ry, z0 + 6 + i * 3.1, lm, .7 + r() * .5); bulkhead(k, x1 - 4.2, ry, z1 - 9, 3, 3.6, lm, 'brick', br);
    k.box('wood', (px0 + px1) / 2, ry, z1 - 3.7, px1 - px0, .12, 5, [.34, .22, .14], { lm }); for (let i = 0; i < 4; i++) { const x = px0 + 1.5 + i * 3.6; k.box('stone', x, ry + .12, z1 - 1.7, 1.6, .6, .8, li, { lm }); k.box('leafy', x, ry + .72, z1 - 1.7, 1.4, .6, .6, [.07, .13, .05], { lm }); } 
    { const y = ry + 3.1; for (const [a, c] of [[px0 + .4, z1 - 1.4], [px1 - .4, z1 - 1.4]]) k.bar('metal', [a, ry, c], [a, y, c], .04, C.dark, { lm }); const A = [px0 + .4, y, z1 - 1.4], Bq = [px1 - .4, y, z1 - 1.4]; for (let i = 0; i < 10; i++) { const u = i / 10, v = (i + 1) / 10, s = t => -.55 * Math.sin(Math.PI * t), p = [A[0] + (Bq[0] - A[0]) * u, y + s(u), A[2]], q = [A[0] + (Bq[0] - A[0]) * v, y + s(v), A[2]]; k.bar('metal', p, q, .012, C.dark, { lm, seg:3 }); k.ball('light', q[0], q[1] - .1, q[2], .09, [4, 2.6, 1.2]); } k.lamp([(px0 + px1) / 2, y - .4, z1 - 2.2], [1, .68, .36], 45); }
    // neighbour on the same block: four-storey brownstone with shops
    { const X0 = b.x0 + SW, X1 = x0 - .05, Z0 = b.z0 + SW + 6, Z1 = z1, h1 = 4.4, n = 3, hh = 3.3, H2 = h1 + n * hh + 1.3, g = box4(X0, X1, Z0, Z1, KERB, H2), s2 = { wall:'brick', tint:C.brickB, trim:mul(C.stone, .8), sillMat:'stone', winW:1.35, winH:2.0, sillH:.8, bay:2.7, edge:.7, frame:[.55, .54, .5], fr:.09, panes:'sash', lintel:'hood', kind:'flat', lit:.55, base:[.06, .09, .1], baseMat:'concrete', pierW:.6, shopBay:5, ac:.18 };
      for (const q of ['s', 'w', 'n']) { const F = g[q]; F.proxy([[0, 3.5, q === 'n' ? null : [2.0, 1.3, .7]], [3.5, h1, null], [h1, H2 - 1.2, [.12, .08, .045]], [H2 - 1.2, H2, null]]); F.shops(0, h1, s2, [{ sign:'BAKERY', cell:14, awn:0x9c5a1e, stripe:1, fg:'#ffe6c0' }, { sign:'FLOWERS', cell:13, awn:0x2f5d50, fg:'#fff4de' }, { sign:'TAILOR', cell:15, fg:'#ffe9cf' }]); for (let i = 0; i < n; i++) F.storey(h1 + i * hh, h1 + (i + 1) * hh, s2); F.rect('brick', 0, F.W, H2 - 1.3, H2, 0, C.brickB, { s0:.7 }); F.cornice(H2 - 1.05, col(0x4a3a30), { size:.85 }); }
      g.e.proxy(); const l2 = roof(k, X0, X1, Z0, Z1, KERB + H2, { wall:'brick', tint:C.brickB, par:.7 }); bulkhead(k, X0 + 3, KERB + H2, Z0 + 5, 2.6, 3, l2, 'brick', C.brickB); hvac(k, X1 - 3, KERB + H2, Z0 + 5, 1.8, 1, 1.5, l2); for (let i = 0; i < 3; i++) vent(k, X1 - 1.6, KERB + H2, Z0 + 12 + i * 3, l2); k.box('metal', X0 + 5.5, KERB + H2, Z1 - 7, 2.6, .35, 1.6, C.dark, { lm:l2 }); k.box('glassy', X0 + 5.5, KERB + H2 + .35, Z1 - 7, 2.4, .12, 1.4, [.3, .22, .12], { lm:l2 }); }
    k.info.fin = { x:60, z:-2, h:42, w:36, d:38 }; k.doors.fin = { x:(x0 + x1) / 2, z:z1 + .6, side:'s' };
  }

  // ================= everyone else =================
  companies(ctx); fillers(ctx);
  return k;
}
