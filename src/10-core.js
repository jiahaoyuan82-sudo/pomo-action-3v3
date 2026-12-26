// ───────────────────────── 基础工具 ─────────────────────────
THREE.ColorManagement.enabled = false;
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
// 地图用固定种子，保证每次一样
let _seed = 7331;
const srand = (a = 1, b) => { _seed = (_seed * 1664525 + 1013904223) >>> 0; const r = _seed / 4294967296; return b === undefined ? r * a : a + r * (b - a); };
const hex3 = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

const COL = {
  paper: 0xf1e9d6, ink: 0x15171c, inkSoft: 0x3a4048, red: 0xd2331f, redDeep: 0x8f1d16, teal: 0x16a093,
  jade: 0x3f8f7c, blue: 0x2c5f8a, gold: 0xe0a02f, wood: 0x5d3a28, stone: 0xc4bca8, stoneD: 0x8c8a86,
  tile: 0x35535a, slate: 0x46586a, wall: 0xf4e7cb, leaf: 0x3d7a4a, skin: 0xe8b48c
};
const TEAM = [
  { name: '青锋', hex: 0x12b3a4, css: '#12b3a4', v: new V3(.07, .72, .66) },
  { name: '朱砂', hex: 0xe5371f, css: '#e5371f', v: new V3(.92, .20, .11) }
];

const store = { get(k, d) { try { const v = localStorage.getItem('pomo_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('pomo_' + k, JSON.stringify(v)); } catch (e) {} } };
const CFG0 = store.get('cfg', {}); if (!(CFG0.dv >= 2)) { // 初始值换过一次：没有自己改过的旧存档跟着换
  CFG0.dv = 2; CFG0.music = .1; if (CFG0.sens === 1) CFG0.sens = .9; if (CFG0.ads === 'hold') CFG0.ads = 'toggle'; }
const CFG = Object.assign({ dv: 2, sens: .9, vol: .8, music: .1, fov: 78, quality: 'auto', diff: 1, shake: 1, hero: 0, ads: 'toggle', track: 'auto', eg: '', gyro: 'ads', gsens: 1.2, tsens: 1, tads: .7, tsize: 1, talpha: .75, autof: true, assist: true, fire2: false, vib: true, lay: null, map: 0, mode: 0 }, CFG0);
const saveCfg = () => store.set('cfg', CFG);
// Edge 的“鼠标手势”把按住右键拖动当成关闭标签页 / 后退；网页无权关掉它，所以在设置里放了关闭步骤，也可改用中键
const EDGE = /Edg\//.test(navigator.userAgent) && !matchMedia('(pointer:coarse)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TOUCH = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;

// ───────────────────────── 噪声贴图（可平铺） ─────────────────────────
function makeNoiseTex() {
  const S = 256, data = new Uint8Array(S * S * 4), chan = [];
  const layer = (seed, base, oct, ridged) => {
    const out = new Float32Array(S * S); let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) {
      const P = base << o, lat = new Float32Array(P * P); let s = seed + o * 977;
      for (let i = 0; i < P * P; i++) { s = (s * 1664525 + 1013904223) >>> 0; lat[i] = s / 4294967296; }
      for (let y = 0; y < S; y++) {
        const fy = y / S * P, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 % P * P, b = (y0 + 1) % P * P;
        for (let x = 0; x < S; x++) {
          const fx = x / S * P, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % P, x2 = x0 % P;
          let v = lerp(lerp(lat[a + x2], lat[a + x1], sx), lerp(lat[b + x2], lat[b + x1], sx), sy);
          if (ridged) v = 1 - Math.abs(v * 2 - 1);
          out[y * S + x] += v * amp;
        }
      }
      tot += amp; amp *= .55;
    }
    let mn = 9, mx = -9; for (const v of out) { if (v < mn) mn = v; if (v > mx) mx = v; }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) / (mx - mn);
    return out;
  };
  chan.push(layer(11, 4, 6), layer(523, 4, 5), layer(91, 32, 3), layer(777, 4, 5, true));
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = chan[c][i] * 255;
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// ───────────────────────── 几何拼装器 ─────────────────────────
// 每个顶点：位置 法线 颜色 meta(材质,描边ID,u,v) 以及可选骨骼(b0,b1,w)
const MAT = { plain: 0, plaster: 1, tile: 2, wood: 3, stone: 4, pave: 5, leaf: 6, water: 7, glow: 8, metal: 9, cloth: 10, skin: 11, earth: 12, peak: 13, team: 14, fur: 15 };
let _oid = 0;
const nextId = () => { _oid = (_oid + 37) % 211; return (_oid + 4) / 255; };
class GB {
  constructor(skin) { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.b = skin ? [] : null; this.bone = 0; }
  reset() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, c, mat, id, u, v, b0 = this.bone, b1 = b0, w = 0) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.m.push(mat, id, u, v);
    if (this.b) this.b.push(b0, b1, w); return this.count - 1;
  }
  geo(g, m, hex, mat = 0, o = {}) {
    const base = this.count, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, id = o.id ?? nextId(), c = hex3(hex), v = new V3(), n = new V3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); if (o.warp) o.warp(v); v.applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.vert(v.x, v.y, v.z, n.x, n.y, n.z, c, mat, id, U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(base + i);
    return this;
  }
  tri(a, b, c, col, mat, id, two) { // 平面三角
    const e = new V3().subVectors(b, a), f = new V3().subVectors(c, a), n = e.cross(f).normalize();
    const s = this.count; [a, b, c].forEach((q, k) => this.vert(q.x, q.y, q.z, n.x, n.y, n.z, col, mat, id, k === 1 ? 1 : 0, k === 2 ? 1 : 0));
    this.i.push(s, s + 1, s + 2);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 4));
    if (this.b) g.setAttribute('aB', new THREE.Float32BufferAttribute(this.b, 3));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}
const _e = new THREE.Euler();
const TR = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new M4().compose(new V3(x, y, z), new Q4().setFromEuler(_e.set(rx, ry, rz, 'YXZ')), new V3(sx, sy, sz));
// 倒角方块：漫画描边在倒角处会吃到更漂亮的线
const _cbCache = new Map();
function chamfer(w, h, d, c = .02) {
  const key = [w, h, d, c].map(v => v.toFixed(3)).join(); if (_cbCache.has(key)) return _cbCache.get(key);
  c = Math.min(c, w * .45, h * .45, d * .45); const X = w / 2, Y = h / 2, Z = d / 2, pos = [], nor = [], uv = [];
  const pt = (sx, sy, sz, ax) => new V3(sx * (ax === 0 ? X : X - c), sy * (ax === 1 ? Y : Y - c), sz * (ax === 2 ? Z : Z - c));
  const poly = pts => {
    let n = new V3().subVectors(pts[1], pts[0]).cross(new V3().subVectors(pts[2], pts[0])).normalize(); const ctr = pts.reduce((a, p) => a.add(p), new V3());
    if (n.dot(ctr) < 0) { pts.reverse(); n.negate(); }
    for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(p.x + p.z, p.y); }
  };
  for (const s of [-1, 1]) { poly([pt(s, -1, -1, 0), pt(s, 1, -1, 0), pt(s, 1, 1, 0), pt(s, -1, 1, 0)]); poly([pt(-1, s, -1, 1), pt(1, s, -1, 1), pt(1, s, 1, 1), pt(-1, s, 1, 1)]); poly([pt(-1, -1, s, 2), pt(1, -1, s, 2), pt(1, 1, s, 2), pt(-1, 1, s, 2)]); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { poly([pt(a, b, -1, 0), pt(a, b, 1, 0), pt(a, b, 1, 1), pt(a, b, -1, 1)]); poly([pt(-1, a, b, 1), pt(1, a, b, 1), pt(1, a, b, 2), pt(-1, a, b, 2)]); poly([pt(a, -1, b, 0), pt(a, 1, b, 0), pt(a, 1, b, 2), pt(a, -1, b, 2)]); for (const e of [-1, 1]) poly([pt(a, b, e, 0), pt(a, b, e, 1), pt(a, b, e, 2)]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  _cbCache.set(key, g); return g;
}
const CYL = (r1, r2, h, s = 14, open = false) => new THREE.CylinderGeometry(r1, r2, h, s, 1, open);
// 沿任意中心线放样（x,y,z,rx,rz）——人物、枪、龙、树都用它
function loft(gb, rings, sides = 12, o = {}) {
  const R = rings.length, P = [], N = [], ex = o.sq || 1;
  for (let i = 0; i < R; i++) { const r = rings[i]; P.push([]); for (let j = 0; j < sides; j++) { const a = j / sides * TAU; let ca = Math.cos(a), sa = Math.sin(a); const cx = Math.sign(ca) * Math.pow(Math.abs(ca), ex), sz = Math.sign(sa) * Math.pow(Math.abs(sa), ex); P[i].push(r.F ? r.F(cx * r.rx, sz * r.rz) : new V3(r.p[0] + cx * r.rx, r.p[1] + (r.t || 0) * sz * r.rz, r.p[2] + sz * r.rz)); } }
  for (let i = 0; i < R; i++) { N.push([]); for (let j = 0; j < sides; j++) { const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][(j + sides - 1) % sides], d = P[i][(j + 1) % sides]; const n = new V3().subVectors(d, c).cross(new V3().subVectors(b, a)); if (n.lengthSq() < 1e-14) n.set(0, i ? 1 : -1, 0); N[i].push(n.normalize()); } }
  // 判断朝向
  const mid = new V3(); for (const q of P[R >> 1]) mid.add(q); mid.divideScalar(sides); const flip = N[R >> 1][0].dot(new V3().subVectors(P[R >> 1][0], mid)) < 0; if (flip) for (const row of N) for (const n of row) n.negate();
  let id = o.id ?? nextId(), last = null;
  for (let i = 0; i < R - 1; i++) {
    const r = rings[i], q = rings[i + 1], c = hex3(r.c ?? o.c ?? 0xffffff), mat = r.m ?? o.m ?? 0; if (last !== null && last !== r.c && o.id === undefined) id = nextId(); last = r.c;
    const s = gb.count;
    for (let k = 0; k < 2; k++) { const rr = k ? q : r; for (let j = 0; j < sides; j++) { const p = P[i + k][j], n = N[i + k][j]; let b0 = rr.b ?? gb.bone, b1 = rr.b1 ?? b0, w = rr.w ?? 0; if (rr.B) [b0, b1, w] = rr.B(j / sides * TAU); gb.vert(p.x, p.y, p.z, n.x, n.y, n.z, c, mat, id, j / sides, (i + k) / (R - 1), b0, b1, w); } }
    for (let j = 0; j < sides; j++) { const a = s + j, b = s + (j + 1) % sides, d = a + sides, e = b + sides; if (flip) gb.i.push(a, b, d, b, e, d); else gb.i.push(a, d, b, b, d, e); }
  }
}
