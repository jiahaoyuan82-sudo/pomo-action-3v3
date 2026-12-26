// ───────────────────────── 靶场：校场 ─────────────────────────
// 站位在 x = -32，朝 +x 打；五条靶道分别是 8 / 15 / 25 / 35 / 50 米
const RNG_X = -32, RNG_LANE = [[8, 6.6, 0], [15, 1.4, 2.6], [25, -5.2, 0], [35, 4.6, 5.0], [50, -.6, 0]]; // [距离, z, 左右走动幅度]
function buildRange() {
  _seed = 20261228; const g = new THREE.PlaneGeometry(1, 1), F = (x0, x1, z0, z1, y = 0, m = MAT.pave, c = 0xd3cbb6) => W.geo(g, TR((x0 + x1) / 2, y, (z0 + z1) / 2, -Math.PI / 2, 0, 0, x1 - x0, z1 - z0, 1), c, m, { id: .2 }), Z = 12.5;
  F(-AX, AX, -AZ, AZ, 0, MAT.earth, 0xcdb98c); Wfar.geo(g, TR(0, -.12, 0, -Math.PI / 2, 0, 0, 420, 420, 1), 0xb9b39a, MAT.earth, { id: .3 }); F(-40, -30.4, -Z, Z, .012, MAT.pave, 0xd3cbb6);
  // 朱墙围场，尽头加高做挡弹墙
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) redWall(-40 + i * 16.5, s * Z, -23.5 + i * 16.5, s * Z, 3.6); } redWall(-40, -Z, -40, Z, 3.6); redWall(26, -Z, 26, Z, 6.6); addCol(0, -Z, 42, .3, 0, 30); addCol(0, Z, 42, .3, 0, 30); addCol(26, 0, .3, Z, 0, 30); addCol(-40, 0, .3, Z, 0, 30);
  // 点将台：身后的大殿
  box(W, -42.6, 3.4, 0, .6, 6.8, 17, CN.red, MAT.plaster); for (let i = 0; i < 7; i++) rcol(-40.9, 3.8, lerp(-7.5, 7.5, i / 6), .24, 3.2); croof(W, -42.4, 7.4, 0, 5.4, 17, 3.6, { swap: 1, over: 1.6, c: CN.gold, up: 1.1 }); sign('n9', -39.68, 2.6, 0, 3.0, 1.7, Math.PI / 2); for (const z of [-3.2, 3.2]) guardLion(-38.4, z, Math.PI / 2 * 1);
  // 射位：白玉矮台 + 站位格
  for (const z of [-9.4, -4.7, 0, 4.7, 9.4]) { box(W, -29.9, .46, z, .5, .92, 3.5, CN.jade, MAT.stone); box(W, -29.9, .96, z, .68, .12, 3.7, CN.gold, MAT.stone); addCol(-29.9, z, .3, 1.8, 0, 1.0); }
  // 兵器架、战鼓、缸
  for (const s of [-1, 1]) { box(W, -35.4, .9, s * 11.4, 2.6, .12, .3, CN.redD, MAT.wood); box(W, -35.4, 1.6, s * 11.4, 2.6, .12, .3, CN.redD, MAT.wood); for (const q of [-1.2, 1.2]) box(W, -35.4 + q, .95, s * 11.4, .14, 1.9, .3, CN.redD, MAT.wood); for (let i = 0; i < 5; i++) { const x = -36.3 + i * .45; cyl(W, x, 1.35, s * 11.3, .025, .025, 2.7, 0x6a4326, MAT.wood, { s: 7 }); W.geo(new THREE.ConeGeometry(.07, .36, 4), TR(x, 2.85, s * 11.3), 0xb9c0c4, MAT.metal); ball(W, x, 2.62, s * 11.3, .07, .09, .07, 0xc5341f, MAT.cloth, { s: 7, s2: 5 }); } addCol(-35.4, s * 11.4, 1.35, .25, 0, 2.2); W.geo(CYL(.75, .75, .9, 24), TR(-31.6, 1.35, s * 11.2, 0, 0, Math.PI / 2), CN.red, MAT.wood); for (const q of [-1, 1]) W.geo(CYL(.70, .70, .04, 24), TR(-31.6 + q * .47, 1.35, s * 11.2, 0, 0, Math.PI / 2), 0xf1e6cc, 0); box(W, -31.6, .32, s * 11.2, .9, .64, .8, CN.redD, MAT.wood); addCol(-31.6, s * 11.2, .5, .75, 0, 2.1); vat(-38.8, s * 9.6, 1.05); }
  // 靶道：地上的金线与距离牌
  RNG_LANE.forEach(([d], i) => { const x = RNG_X + d; F(x - .09, x + .09, -Z + .5, Z - .5, .016, MAT.stone, CN.gold); for (const s of [-1, 1]) { box(W, x, .55, s * 11.7, .12, 1.1, .12, 0x2b2623, MAT.wood); box(W, x, 1.62, s * 11.7, .1, 1.24, 1.3, 0x2b2623, MAT.wood); sign('d' + i, x - .06, 1.62, s * 11.7, 1.2, 1.14, -Math.PI / 2); } });
  // 箭靶：草垛圆靶，立在靶道两侧和尽头
  const butt = (x, z, r, y = r + .35) => { W.geo(CYL(r, r, .34, 28), TR(x, y, z, 0, 0, Math.PI / 2), 0xc9a45c, MAT.wood); [[.94, 0xf2ead6], [.74, 0x23272d], [.54, 0x2f86c4], [.34, 0xd6321c], [.15, 0xf0b428]].forEach(([k, c], j) => W.geo(new THREE.CircleGeometry(r * k, 32), TR(x - .18 - j * .006, y, z, 0, -Math.PI / 2, 0), c, 0)); for (const q of [-1, 1]) tube(W, [[x + .1, y + r * .5, z + q * r * .5], [x + .5, 0, z + q * r * .95]], .05, 0x5a3a22, MAT.wood, { s: 7 }); addCol(x, z, .2, r, 0, y + r); };
  for (const [x, z, r] of [[-20.6, -8.6, .75], [-13.4, 8.8, .75], [-3.6, 1.2, .85], [6.4, -7.8, .95], [14.6, 7.6, 1.0]]) butt(x, z, r); butt(25.2, 0, 2.3, 3.5); for (const z of [-7.4, 7.4]) butt(25.3, z, 1.5, 2.6);
  // 掩体与练习台阶
  crate(-10.5, 0, -9.6, 1.2, .2, { c: 0x8a3a22 }); crate(-10.4, 1.2, -9.6, .8, .6, { c: 0x8a3a22 }); crate(9.5, 0, 9.3, 1.2, -.3, { c: 0x8a3a22 }); box(W, 1.6, .5, -9.9, 3.2, 1.0, 2.6, CN.jade, MAT.stone); addCol(1.6, -9.9, 1.6, 1.3, 0, 1.0, { walk: 1 }); rock(19.6, .6, -10.2, 1.1, 1.3, .9, { seed: 5 });
  for (const [x, s] of [[-24, 1], [-24, -1], [-6, 1], [-6, -1], [12, 1], [12, -1]]) banner(x, 0, s * 12.0, 5.2, s < 0 ? 0x14a89b : 0xd93a22, 0, s < 0 ? 'f0' : 'f1'); for (const x of [-27, -9, 9]) for (const s of [-1, 1]) lanternRow(x, 5.0, s * 12, x + 15, 5.0, s * 12, 4, .8); for (const [x, z, k] of [[-46, 16, 1.6], [-30, 16.5, 1.7], [-8, 16, 1.8], [14, 16.5, 1.7], [30, 9, 1.8], [30, -9, 1.9], [-20, -16.5, 1.8], [4, -16, 1.7], [22, -16.5, 1.6]]) pine(Wfol, x, -.2, z, k);
  changFar();
}
// 靶子：不还手的假人，照样有血量、会倒下；数据只统计最近这一段
const RNG = { on: false, shots: 0, hits: 0, heads: 0, kills: 0, log: [], best: 0, t: 0,
  names: ['八米靶', '十五米动靶', '二十五米靶', '三十五米动靶', '五十米靶'],
  reset() { this.shots = this.hits = this.heads = this.kills = 0; this.log.length = 0; this.best = 0; },
  dummy(f, i) { f.lane = i; f.ai = { tgt: null, update: dt => this.walk(f, dt), hear() { }, hurt() { }, reset() { }, sense() { }, skills() { } }; },
  // 站位：动靶在中心左右往返
  place(f) { if (f.me) { f.x = RNG_X; f.z = 0; f.y = 0; f.yaw = -Math.PI / 2; f.protect = 0; return; } const [d, z] = RNG_LANE[f.lane]; f.x = RNG_X + d; f.z = z; f.y = 0; f.yaw = Math.PI / 2; f.protect = 0; f.dirZ = f.lane % 2 ? 1 : -1; },
  walk(f) { const [d, z, a] = RNG_LANE[f.lane], I = f.in; I.fire = I.jump = I.q = I.e = I.ads = I.reload = 0; I.mx = I.mz = 0; f.yaw = Math.PI / 2; f.pitch = 0; if (f.lastHurt > 2.2 && f.hp < f.H.hp) f.hp = f.H.hp; const hx = RNG_X + d; if (a) { if (f.z > z + a) f.dirZ = -1; else if (f.z < z - a) f.dirZ = 1; } const wz = a ? f.dirZ * .5 : clamp(z - f.z, -1, 1), wx = clamp(hx - f.x, -1, 1); if (Math.abs(wx) + Math.abs(wz) > .12) { const c = Math.cos(f.yaw), s = Math.sin(f.yaw); I.mx = wx * c - wz * s; I.mz = wx * s + wz * c; } },
  shot(tot) { this.shots++; if (tot.size) { this.hits++; for (const e of tot.values()) if (e.h) { this.heads++; break; } } },
  dmg(v, dead) { this.log.push([M.t, v]); if (dead) this.kills++; },
  // 每秒伤害：最近 3 秒的平均，刚开火时按实际开火时长算
  dps() { const L = this.log; while (L.length && M.t - L[0][0] > 3) L.shift(); if (!L.length) return 0; const s = L.reduce((a, b) => a + b[1], 0); return s / clamp(M.t - L[0][0], 1, 3); },
  swap(i) { i = (i + HERO.length) % HERO.length; const o = M.me; if (!this.on || !o || i === o.hero) return; const at = [o.x, o.y, o.z], y = o.yaw, p = o.pitch; o.body.dispose(); for (const q of [M.dragons, M.walls, M.falcons]) q[o.idx]?.stop(); M.nades.length = M.zones.length = M.winds.length = M.petals.length = M.suns.length = 0; VEIL.clear(); const n = M.F.length; const f = new Fighter(i, 0, '你', true); f.idx = o.idx; if (M.F.length > n) M.F.length = n; M.F[M.F.indexOf(o)] = f; M.me = f; f.slot = 0; f.spawn(0); [f.x, f.y, f.z] = at; f.yaw = y; f.pitch = p; f.protect = 0; CFG.hero = i; saveCfg(); matchView(i); UI.tipT = .01; P.u.wipe = .55; sfx('clack', .5); this.reset(); this.strip(); },
  strip() { document.querySelectorAll('#rh button').forEach((b, i) => b.setAttribute('aria-pressed', i === M.me.hero)); },
  ui() { const set = (k, v) => { if (this['_' + k] !== v) { this['_' + k] = v; $(k).textContent = v; } }; const d = Math.round(this.dps()); this.best = Math.max(this.best, d); set('rg-d', d); set('rg-b', this.best); set('rg-a', this.shots ? Math.round(this.hits / this.shots * 100) + '%' : '—'); set('rg-h', this.hits ? Math.round(this.heads / this.hits * 100) + '%' : '—'); set('rg-k', this.kills); },
  init() { $('rh').innerHTML = HERO.map((h, i) => `<button data-i="${i}" style="--c:${h.ui}" aria-label="${h.name}"><img src="${PORTRAIT[i]}" alt=""><span>${h.name}</span></button>`).join(''); $('rh').onpointerdown = e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); this.swap(+b.dataset.i); } }; $('rg-r').onpointerdown = e => { e.stopPropagation(); this.reset(); sfx('click', .4); }; addEventListener('keydown', e => { if (!this.on || M.state !== 'play' || e.repeat || !M.me) return; if (e.code === 'KeyZ') this.swap(M.me.hero - 1); else if (e.code === 'KeyX') this.swap(M.me.hero + 1); else if (e.code === 'KeyT') { this.reset(); sfx('click', .4); } }); }
};
