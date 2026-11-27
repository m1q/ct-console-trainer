/* CT Console Trainer — synthetic head phantom (no patient data).
   World coords in mm: x = patient left (+), y = posterior (+), z = superior (+); vertex at z = 0.
   Primitives are painted in order (later ones override), values in HU. */
window.CT = window.CT || {};
(function (CT) {
  'use strict';
  const D2R = Math.PI / 180;

  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  function rotM(rx, ry, rz) {
    const [a, b, c] = [rx * D2R, ry * D2R, rz * D2R];
    const X = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
    const Y = [[Math.cos(b), 0, Math.sin(b)], [0, 1, 0], [-Math.sin(b), 0, Math.cos(b)]];
    const Z = [[Math.cos(c), -Math.sin(c), 0], [Math.sin(c), Math.cos(c), 0], [0, 0, 1]];
    const mul = (P, Q) => P.map((r, i) => [0, 1, 2].map(j => r[0] * Q[0][j] + r[1] * Q[1][j] + r[2] * Q[2][j]));
    return mul(Z, mul(Y, X)); // local -> world
  }

  /* ---------- build primitive list ---------- */
  const P = [];
  function add(t, c, r, v, o) {
    o = o || {};
    const M = rotM(o.rx || 0, o.ry || 0, o.rz || 0);
    const p = { t, c, r, v, shell: o.shell || 0, M, rot: !!(o.rx || o.ry || o.rz) };
    // conservative local half extents
    let h;
    if (t === 'e' || t === 'b') h = r;
    else if (t === 'c') h = [r[0], r[1], r[2]];
    else h = [r[0] + r[1], r[0] + r[1], r[1]]; // torus
    const bb = [];
    for (let i = 0; i < 3; i++) {
      const ext = t === 'e' ? Math.sqrt((M[i][0] * h[0]) ** 2 + (M[i][1] * h[1]) ** 2 + (M[i][2] * h[2]) ** 2)
        : Math.abs(M[i][0]) * h[0] + Math.abs(M[i][1]) * h[1] + Math.abs(M[i][2]) * h[2];
      bb.push(c[i] - ext, c[i] + ext);
    }
    if (o.zmin != null) bb[4] = Math.max(bb[4], o.zmin);
    if (o.zmax != null) bb[5] = Math.min(bb[5], o.zmax);
    if (o.ymin != null) bb[2] = Math.max(bb[2], o.ymin);
    if (o.ymax != null) bb[3] = Math.min(bb[3], o.ymax);
    p.bb = bb;
    P.push(p);
    return p;
  }
  const E = (c, r, v, o) => add('e', c, r, v, o);
  const C = (c, r, v, o) => add('c', c, r, v, o);       // r = [rx, ry, halfLength] along local z
  const T = (c, r, v, o) => add('t', c, r, v, o);       // r = [R, r] ring in local xy-plane
  const B = (c, r, v, o) => add('b', c, r, v, o);
  const both = (fn) => { fn(-1); fn(1); };              // s = -1 patient right, +1 patient left

  const R = rng(20261123);
  // positioning aids: table, head cradle, foam
  B([0, 131, -120], [230, 4, 260], 250);
  C([0, 12, -120], [97, 106, 120], 220, { shell: 4, ymin: 58 });
  C([0, 12, -120], [93, 102, 120], -965, { ymin: 64 });
  // neck and face soft tissue (under the cranium)
  E([0, 24, -205], [55, 60, 85], 40, { zmax: -118 });
  E([0, -48, -128], [60, 54, 64], 40, { zmin: -192, zmax: -62 });
  E([0, -102, -120], [11, 16, 24], 38, { rx: -12 });
  E([0, -86, -176], [32, 22, 20], 40);
  // scalp: skin, fat, muscle
  E([0, 6, -88], [76, 96, 92], 45, { zmin: -150 });
  E([0, 6, -88], [73.5, 93.5, 89.5], -95, { zmin: -150 });
  E([0, 6, -88], [71.5, 91.5, 87.5], 42, { zmin: -150 });
  // posterior fossa bowl + skull-base slab
  E([0, 38, -116], [59, 49, 33], 1500, { ymin: -12 });
  E([0, -5, -118], [46, 38, 7], 1100);
  // cranial vault: outer table, diploe, inner table, brain
  E([0, 6, -86], [68, 88, 84], 1500, { zmin: -122 });
  E([0, 6, -86], [66, 86, 82], 650, { zmin: -122 });
  E([0, 6, -86], [64.5, 84.5, 80.5], 1500, { zmin: -122 });
  E([0, 6, -86], [62.5, 82.5, 78.5], 36, { zmin: -122 });
  E([0, 8, -72], [53, 71, 55], 28, { zmin: -112 });
  B([0, 6, -48], [0.8, 76, 30], 75);
  both(s => E([s * 11, 4, -62], [6, 28, 10], 7, { rz: s * 6 }));
  B([0, 12, -80], [2, 9, 8], 7);
  E([0, -80, -58], [16, 6, 10], -1000);
  // middle cranial fossa (temporal lobes) with bony floor
  both(s => { E([s * 40, -10, -111], [26, 31, 15], 1200); E([s * 40, -10, -109.5], [24.5, 29.5, 13.5], 36, { zmin: -122 }); });
  // cerebellum, 4th ventricle, foramen magnum, brainstem
  E([0, 38, -117], [54, 44, 28], 36, { zmin: -143 });
  E([0, 34, -121], [5, 4.5, 7], 7);
  E([0, 20, -128], [12, 11, 22], 32);
  C([0, 22, -146], [16, 17, 6], 15);
  // sphenoid and clivus
  E([0, -22, -112], [21, 19, 15], 1050);
  E([0, -22, -112], [16, 14, 11], -1000);
  B([0, -22, -112], [0.8, 14, 11], 700);
  E([0, 6, -132], [11, 8, 20], 1000, { rx: -28 });
  // orbits, eyes
  both(s => {
    E([s * 32, -62, -96], [19, 24, 19], 1100, { zmax: -78 });
    E([s * 32, -62, -96], [17, 22, 17], -90);
    E([s * 32, -73, -96], [12, 12, 12], 14);
    E([s * 32, -84, -96], [4, 1.8, 4], 90);
  });
  // ethmoid block with cells, nasal cavity
  E([0, -55, -101], [13, 22, 12], 900);
  for (let i = 0; i < 26; i++) E([(R() - 0.5) * 18, -55 + (R() - 0.5) * 34, -101 + (R() - 0.5) * 16], [2.6, 2.6, 2.6].map(v => v * (0.7 + R() * 0.5)), -980);
  E([0, -63, -129], [15, 33, 24], -1000);
  B([0, -63, -129], [1, 30, 22], 700);
  both(s => { E([s * 10, -60, -137], [4, 22, 5], 40); E([s * 10, -58, -124], [3.5, 18, 4], 40); });
  // maxillary sinuses
  both(s => { E([s * 27, -56, -141], [17, 20, 19], 1100); E([s * 27, -56, -141], [15, 18, 17], -1000); });
  // nasopharynx, oropharynx
  E([0, -15, -149], [13, 9, 12], -1000);
  C([0, -12, -196], [8, 6, 40], -1000);
  // zygomatic arches, condyles, rami, mandible, teeth
  both(s => {
    E([s * 63, -28, -118], [5, 30, 5], 1300, { rz: s * 8 });
    E([s * 50, -8, -123], [9, 6, 7], 1000, { shell: 1.6 });
    E([s * 50, -8, -123], [7.4, 4.4, 5.4], 450);
    E([s * 50, -14, -152], [5, 13, 26], 1100);
  });
  T([0, -48, -172], [40, 6.5], 1200, { ymax: -38 });
  for (let i = 0; i < 14; i++) {
    const a = (-80 + i * 160 / 13) * D2R;
    E([Math.sin(a) * 30, -60 - Math.cos(a) * 24 + 12, -153], [3.2, 3.2, 5], 2600);
    E([Math.sin(a) * 28, -58 - Math.cos(a) * 22 + 12, -162], [3, 3, 5], 2600);
  }
  // cervical spine
  T([0, 18, -150], [16, 3.5], 1000);
  C([0, 6, -154], [5, 5, 11], 1000);
  for (let k = 0; k < 6; k++) {
    const z = -170 - k * 16;
    C([0, 8, z], [9, 8, 6.5], 950, { shell: 0 });
    C([0, 8, z], [7.5, 6.5, 5.5], 320);
    E([0, 44, z - 3], [4, 13, 5], 900, { rx: 15 });
    both(s => E([s * 13, 26, z], [5, 9, 5], 800));
  }
  C([0, 24, -205], [8, 8, 52], 12);
  C([0, 24, -205], [5, 5, 52], 34);

  // ----- temporal bones (the target anatomy) -----
  both(s => {
    // mastoid process with air cells
    E([s * 47, 30, -126], [13.5, 17, 21], 750, { rz: s * 10 });
    for (let gx = -10; gx <= 10; gx += 3.4) for (let gy = -14; gy <= 14; gy += 3.4) for (let gz = -18; gz <= 18; gz += 3.4) {
      const jx = gx + (R() - 0.5) * 1.6, jy = gy + (R() - 0.5) * 1.6, jz = gz + (R() - 0.5) * 1.6;
      if ((jx / 11) ** 2 + (jy / 14.5) ** 2 + (jz / 18) ** 2 > 1) continue;
      if (gz < -14 && R() < 0.5) continue; // more solid tip
      const rr = 1.15 + R() * 0.75;
      E([s * 47 + jx, 30 + jy, -126 + jz], [rr, rr, rr], -960);
    }
    E([s * 42, 18, -114], [3.6, 3.6, 3.6], -1000); // antrum
    // pinna and external auditory canal
    T([s * 80, 16, -113], [12, 3], 60, { ry: 90, rz: s * 15 });
    E([s * 78, 14, -116], [3, 13, 22], 55, { rz: s * 15 });
    C([s * 61, 8, -118], [4, 4.2, 18], -1000, { ry: 90 });
    // petrous pyramid, otic capsule
    E([s * 30, 12.5, -114], [30, 9.5, 11], 1700, { rz: s * 41 });
    E([s * 27, 8, -115], [8, 6, 6.5], 2100, { rz: s * 41 });
    // middle ear cavity + ossicles
    E([s * 40, 8, -116], [3.5, 7, 8], -1000);
    E([s * 41, 6, -114], [1.4, 2, 3], 1300);
    E([s * 39.5, 10, -116.5], [1.2, 1.5, 2.4], 1300);
    // cochlea (two turns), vestibule, semicircular canals, IAC
    T([s * 22, 3, -117], [3, 1], 15, { ry: s * 60, rz: s * 30 });
    T([s * 22.6, 2.6, -117], [1.6, 0.8], 15, { ry: s * 60, rz: s * 30 });
    E([s * 30, 10, -115], [2.6, 3.2, 2.6], 15);
    T([s * 35, 13, -113], [3.4, 0.7], 15);
    T([s * 30.5, 9, -109.5], [3.6, 0.7], 15, { rx: 90, rz: s * 50 });
    T([s * 33, 17, -112], [3.6, 0.7], 15, { rx: 90, rz: s * -40 });
    C([s * 19, 8, -114], [2.5, 2.6, 7], 10, { ry: 90 });
    // carotid canal and jugular foramen
    C([s * 24, -2, -122], [3, 3, 5], 40);
    E([s * 30, 22, -126], [5, 6, 5], 40);
  });

  /* ---------- point-in-primitive ---------- */
  function inside(p, x, y, z) {
    let lx = x - p.c[0], ly = y - p.c[1], lz = z - p.c[2];
    if (p.rot) { const M = p.M; const a = M[0][0] * lx + M[1][0] * ly + M[2][0] * lz, b = M[0][1] * lx + M[1][1] * ly + M[2][1] * lz, c = M[0][2] * lx + M[1][2] * ly + M[2][2] * lz; lx = a; ly = b; lz = c; }
    const r = p.r;
    switch (p.t) {
      case 'e': {
        const q = (lx / r[0]) ** 2 + (ly / r[1]) ** 2 + (lz / r[2]) ** 2;
        if (q > 1) return false;
        if (p.shell) { const t = p.shell; return (lx / (r[0] - t)) ** 2 + (ly / (r[1] - t)) ** 2 + (lz / (r[2] - t)) ** 2 > 1; }
        return true;
      }
      case 'c': {
        if (Math.abs(lz) > r[2]) return false;
        if ((lx / r[0]) ** 2 + (ly / r[1]) ** 2 > 1) return false;
        if (p.shell) { const t = p.shell; return (lx / (r[0] - t)) ** 2 + (ly / (r[1] - t)) ** 2 > 1; }
        return true;
      }
      case 't': { const d = Math.sqrt(lx * lx + ly * ly) - r[0]; return d * d + lz * lz <= r[1] * r[1]; }
      case 'b': return Math.abs(lx) <= r[0] && Math.abs(ly) <= r[1] && Math.abs(lz) <= r[2];
    }
    return false;
  }

  /* chord of an unrotated primitive along world axis ua, other coords in w (axes fa, va).
     returns [lo, hi, innerHalf] (innerHalf < 0 when solid) or null */
  function chord(p, ua, fa, va, w) {
    const r = p.r, c = p.c, la = w[fa] - c[fa], lb = w[va] - c[va];
    let half, ih = -1;
    if (p.t === 'e') {
      const q = (la / r[fa]) ** 2 + (lb / r[va]) ** 2; if (q > 1) return null;
      half = r[ua] * Math.sqrt(1 - q);
      if (p.shell) { const t = p.shell, qi = (la / (r[fa] - t)) ** 2 + (lb / (r[va] - t)) ** 2; if (qi < 1) ih = (r[ua] - t) * Math.sqrt(1 - qi); }
    } else if (p.t === 'c') {
      const lz = fa === 2 ? la : lb, o = fa === 2 ? va : fa, lo = fa === 2 ? lb : la;
      if (Math.abs(lz) > r[2]) return null;
      const q = (lo / r[o]) ** 2; if (q > 1) return null;
      half = r[ua] * Math.sqrt(1 - q);
      if (p.shell) { const t = p.shell, qi = (lo / (r[o] - t)) ** 2; if (qi < 1) ih = (r[ua] - t) * Math.sqrt(1 - qi); }
    } else {
      if (Math.abs(la) > r[fa] || Math.abs(lb) > r[va]) return null;
      half = r[ua];
    }
    return [c[ua] - half, c[ua] + half, ih];
  }

  /* ---------- render an axis-aligned plane ----------
     plane: 'ax' (u=x, v=y at z=pos) | 'cor' (u=x, v=-z at y=pos) | 'sag' (u=y, v=-z at x=pos)  */
  function renderPlane(plane, pos, W, H, u0, u1, v0, v1) {
    const out = new Float32Array(W * H).fill(-1000);
    const du = (u1 - u0) / W, dv = (v1 - v0) / H;
    const fa = plane === 'ax' ? 2 : plane === 'cor' ? 1 : 0, ua = plane === 'sag' ? 1 : 0, va = plane === 'ax' ? 1 : 2, vs = plane === 'ax' ? 1 : -1;
    const w = [0, 0, 0];
    for (const p of P) {
      const bb = p.bb;
      if (pos < bb[fa * 2] || pos > bb[fa * 2 + 1]) continue;
      const umin = bb[ua * 2], umax = bb[ua * 2 + 1];
      const vmin = vs > 0 ? bb[va * 2] : -bb[va * 2 + 1], vmax = vs > 0 ? bb[va * 2 + 1] : -bb[va * 2];
      const i0 = Math.max(0, Math.floor((umin - u0) / du)), i1 = Math.min(W - 1, Math.ceil((umax - u0) / du));
      const j0 = Math.max(0, Math.floor((vmin - v0) / dv)), j1 = Math.min(H - 1, Math.ceil((vmax - v0) / dv));
      if (i0 > i1 || j0 > j1) continue;
      w[fa] = pos;
      for (let j = j0; j <= j1; j++) {
        w[va] = vs * (v0 + (j + 0.5) * dv);
        if (w[va] < bb[va * 2] || w[va] > bb[va * 2 + 1]) continue;
        const row = j * W;
        if (!p.rot && p.t !== 't') { // fast path: fill the chord analytically
          const ch = chord(p, ua, fa, va, w);
          if (!ch) continue;
          const span = (lo, hi) => {
            lo = Math.max(lo, umin); hi = Math.min(hi, umax);
            const a = Math.max(0, Math.ceil((lo - u0) / du - 0.5)), b = Math.min(W - 1, Math.floor((hi - u0) / du - 0.5));
            for (let i = a; i <= b; i++) out[row + i] = p.v;
          };
          if (ch[2] < 0) span(ch[0], ch[1]);
          else { span(ch[0], p.c[ua] - ch[2]); span(p.c[ua] + ch[2], ch[1]); }
          continue;
        }
        for (let i = i0; i <= i1; i++) {
          w[ua] = u0 + (i + 0.5) * du;
          if (w[ua] < umin || w[ua] > umax) continue;
          if (inside(p, w[0], w[1], w[2])) out[row + i] = p.v;
        }
      }
    }
    return out;
  }

  /* ---------- post-processing: blur + quantum noise ---------- */
  function blur(a, W, H, passes) {
    let src = a, tmp = new Float32Array(a.length);
    for (let n = 0; n < passes; n++) {
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i, l = i > 0 ? k - 1 : k, r = i < W - 1 ? k + 1 : k;
        tmp[k] = (src[l] + 2 * src[k] + src[r]) * 0.25;
      }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i, u = j > 0 ? k - W : k, d = j < H - 1 ? k + W : k;
        src[k] = (tmp[u] + 2 * tmp[k] + tmp[d]) * 0.25;
      }
    }
    return src;
  }
  function noise(a, sigma, seed) {
    const r = rng(seed);
    for (let k = 0; k < a.length; k++) {
      if (a[k] < -980) { a[k] += (r() - 0.5) * 6; continue; }
      const g = (r() + r() + r() + r() - 2) * 1.732;
      a[k] += g * sigma;
    }
    return a;
  }
  const sharpF = f => /Sharp|Detail|\(C\)|\(D\)|Lung/.test(f || '');

  /* slab: average sub-planes across slice thickness */
  function slab(plane, pos, thick, W, H, u0, u1, v0, v1) {
    const n = Math.max(1, Math.min(4, Math.round(thick / 0.8)));
    if (n === 1) return renderPlane(plane, pos, W, H, u0, u1, v0, v1);
    const acc = new Float32Array(W * H);
    for (let s = 0; s < n; s++) {
      const a = renderPlane(plane, pos + (s + 0.5 - n / 2) * thick / n, W, H, u0, u1, v0, v1);
      for (let k = 0; k < a.length; k++) acc[k] += a[k] / n;
    }
    return acc;
  }
  function finish(a, W, H, o, seed) {
    const sharp = sharpF(o.filter);
    blur(a, W, H, sharp ? 1 : 2);
    const sigma = (sharp ? 22 : 7) * Math.sqrt(300 / (o.mas || 300)) * Math.sqrt(0.67 / Math.max(0.5, o.thick || 0.67)) * Math.pow(120 / (o.kv || 120), 1.2);
    return noise(a, sigma, seed);
  }

  CT.Phantom = {
    count: P.length,
    axial(z, o) {
      const W = o.W || 512, f = o.fov || 250;
      const a = slab('ax', z, o.thick || 0.67, W, W, -f / 2, f / 2, -f / 2 + (o.yc || 0), f / 2 + (o.yc || 0));
      return { hu: finish(a, W, W, o, 1000 + Math.round(z * 10)), W, H: W, pxmm: W / f };
    },
    coronal(y, zTop, zBot, o) {
      const W = o.W || 512, f = o.fov || 250, pm = W / f;
      const H = Math.max(8, Math.round((zTop - zBot) * pm));
      const a = slab('cor', y, o.thick || 1, W, H, -f / 2, f / 2, -zTop, -zBot);
      return { hu: finish(a, W, H, o, 5000 + Math.round(y * 10)), W, H, pxmm: pm };
    },
    sagittal(x, zTop, zBot, o) {
      const W = o.W || 512, f = o.fov || 250, pm = W / f;
      const H = Math.max(8, Math.round((zTop - zBot) * pm));
      const a = slab('sag', x, o.thick || 1, W, H, -f / 2 + (o.yc || 0), f / 2 + (o.yc || 0), -zTop, -zBot);
      return { hu: finish(a, W, H, o, 9000 + Math.round(x * 10)), W, H, pxmm: pm };
    },
    /* surview projections from a 1.5 mm voxel volume (lazy, computed once) */
    scouts() {
      if (this._sc) return this._sc;
      const vx = 1.5, X0 = -114, Y0 = -130, Z1 = 14, NX = 152, NY = 180, NZ = 143;
      const vol = new Int16Array(NX * NY * NZ).fill(-1000);
      for (const p of P) {
        const bb = p.bb;
        const i0 = Math.max(0, Math.floor((bb[0] - X0) / vx)), i1 = Math.min(NX - 1, Math.ceil((bb[1] - X0) / vx));
        const j0 = Math.max(0, Math.floor((bb[2] - Y0) / vx)), j1 = Math.min(NY - 1, Math.ceil((bb[3] - Y0) / vx));
        const k0 = Math.max(0, Math.floor((Z1 - bb[5]) / vx)), k1 = Math.min(NZ - 1, Math.ceil((Z1 - bb[4]) / vx));
        for (let k = k0; k <= k1; k++) {
          const z = Z1 - (k + 0.5) * vx; if (z < bb[4] || z > bb[5]) continue;
          for (let j = j0; j <= j1; j++) {
            const y = Y0 + (j + 0.5) * vx; if (y < bb[2] || y > bb[3]) continue;
            const base = (k * NY + j) * NX;
            if (!p.rot && p.t !== 't') {
              const ch = chord(p, 0, 1, 2, [0, y, z]); if (!ch) continue;
              const span = (lo, hi) => {
                lo = Math.max(lo, bb[0]); hi = Math.min(hi, bb[1]);
                const a = Math.max(0, Math.ceil((lo - X0) / vx - 0.5)), b = Math.min(NX - 1, Math.floor((hi - X0) / vx - 0.5));
                for (let i = a; i <= b; i++) vol[base + i] = p.v;
              };
              if (ch[2] < 0) span(ch[0], ch[1]); else { span(ch[0], p.c[0] - ch[2]); span(p.c[0] + ch[2], ch[1]); }
              continue;
            }
            for (let i = i0; i <= i1; i++) { const x = X0 + (i + 0.5) * vx; if (inside(p, x, y, z)) vol[base + i] = p.v; }
          }
        }
      }
      const lat = new Float32Array(NY * NZ), fro = new Float32Array(NX * NZ);
      for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) {
        const base = (k * NY + j) * NX;
        for (let i = 0; i < NX; i++) {
          const mu = Math.max(0, vol[base + i] + 1000) * 0.0015; // mm water-equivalent per voxel
          lat[k * NY + j] += mu; fro[k * NX + i] += mu;
        }
      }
      const toImg = (a, w, h, K) => {
        const g = new Float32Array(a.length);
        for (let n = 0; n < a.length; n++) g[n] = 1 - Math.exp(-a[n] / K);
        blur(g, w, h, 1); const b = Float32Array.from(g); blur(b, w, h, 2);
        for (let n = 0; n < g.length; n++) g[n] = CT.clamp(g[n] + 1.0 * (g[n] - b[n]), 0, 1); // edge enhancement
        return g;
      };
      this._sc = {
        lat: { g: toImg(lat, NY, NZ, 150), w: NY, h: NZ, u0: Y0, du: vx, z1: Z1, dz: vx },
        fro: { g: toImg(fro, NX, NZ, 120), w: NX, h: NZ, u0: X0, du: vx, z1: Z1, dz: vx }
      };
      return this._sc;
    }
  };
})(window.CT);
