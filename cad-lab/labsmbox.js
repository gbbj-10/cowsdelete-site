/* 무카 CAD [테스트 서버] 판금 전개 — 여러 방향으로 접히는 모양 (2026-12-28, 5화 판금 자동화 · 상자형)
   모양 = 벽(옆모습 한 줄 × 폭, labsheet.js 가 계산) + 벽의 앞·뒤 끝에서 접히는 '다리' + 다리 구멍 + 판 모서리 자르기
   다리: {seg:벽 번호, side:'front'|'back', off:벽 시작(끝) 꼭짓점부터 다리 옆선까지, from:'start'|'end', wid:다리 폭, len:다리 길이,
          lenfrom:'face'(접히는 쪽 벽 면부터) | 'out'(바깥 전체 — 두께 포함), dir:1 위|-1 아래, ang:90, c:끝 모서리 모따기}
   - 벽의 폭(w)은 다리 바깥 면까지 잰 전체 높이. 다리 공제는 바깥 치수 기준(공제표가 있으면 먼저)
   - 전개도 좌표: x = 옆모습 방향, y = 폭 방향(0 = 앞). 뒤 다리는 y>w 쪽, 앞 다리는 y<0 쪽
     절곡선 y = w − BD/2 (앞은 BD/2), 다리 끝 y = w − BD + 바깥 길이 (앞은 부호 반대)
   - 릴리프 홈: 다리 옆이 판 끝이 아니면 폭 t × 깊이 R+t+1 로 자동 (relief:{w,d} 로 바꿈, w 0 이면 없음)
   다리 구멍: {seg:'F1', d:다리 옆선(시작/끝쪽)부터, w:벽 면부터(wfrom 'front') 또는 다리 끝부터('back')}
   모서리 자르기 cuts: [{at:'start-front'|'start-back'|'end-front'|'end-back', a:옆모습 방향, b:폭 방향}] */
(function () {
  'use strict';
  const E = 1e-6, f2 = x => (Math.round(x * 100) / 100).toString(), r3 = x => Math.round(x * 1000) / 1000;
  const num = (x, n) => { const v = x === '' || x == null ? NaN : +x; if (!isFinite(v)) throw new Error(`${n} 값을 넣으세요`); return v; };
  const CORNER = { 'start-front': '시작·앞', 'start-back': '시작·뒤', 'end-front': '끝·앞', 'end-back': '끝·뒤' };
  const segX = C => { const s = [0]; C.bends.forEach((b, i) => s.push(s[i] + C.segs[i] - b.BD)); return s; };

  function solve(C, flaps, cuts, relief) {
    if (!(C.w > 0)) throw new Error('다리를 넣으려면 폭(벽 높이)이 있어야 합니다');
    const { t, r: R, k: K, w: W, flat: L } = C, sx = segX(C), warn = [], rw = relief && relief.w != null && relief.w !== '' ? num(relief.w, '릴리프 홈 폭') : t, rd0 = relief && relief.d != null && relief.d !== '' ? num(relief.d, '릴리프 홈 깊이') : null;
    if (rw < 0 || rd0 < 0) throw new Error('릴리프 홈은 0 이상이어야 합니다');
    const F = (flaps || []).map((f, i) => {
      const N = `다리 F${i + 1}`, seg = Math.round(num(f.seg, N + ' 벽 번호')); if (!(seg >= 1 && seg <= C.segs.length)) throw new Error(`${N}: 벽 번호는 1~${C.segs.length} 입니다`);
      const side = f.side === 'front' ? 'front' : 'back', o = side === 'front' ? -1 : 1, wid = num(f.wid, N + ' 폭'), len0 = num(f.len, N + ' 길이'), off = num(f.off, N + ' 위치'), ang = f.ang == null || f.ang === '' ? 90 : Math.abs(num(f.ang, N + ' 각도')), c = f.c == null || f.c === '' ? 0 : num(f.c, N + ' 모따기'), dir = f.dir === 'down' || +f.dir < 0 ? -1 : 1;
      if (!(ang > 0 && ang <= 150)) throw new Error(`${N}: 각도는 0 초과 150 이하`); if (!(wid > 0 && len0 > 0)) throw new Error(`${N}: 폭과 길이는 0보다 커야 합니다`); if (off < 0) throw new Error(`${N}: 위치는 0 이상이어야 합니다`);
      const th = ang * Math.PI / 180, tn = Math.tan(th / 2), BA = th * (R + K * t), SB = (R + t) * tn; let BD = 2 * SB - BA, src = 'K';
      const row = (C.table || []).find(q => Math.abs(q.t - t) < E && Math.abs(q.r - R) < E && Math.abs(q.ang - ang) < 0.5); if (row) { BD = row.bd; src = '공제표'; }
      const len = f.lenfrom === 'out' ? len0 : len0 + t * tn, S = C.segs[seg - 1], a = f.from === 'end' ? S - off - wid : off, x0 = sx[seg - 1] + a, x1 = x0 + wid;
      if (a < -E || a + wid > S + E) throw new Error(`${N}: ${seg}번 벽(${f2(S)}) 밖으로 나갑니다 (위치 ${f2(off)} + 폭 ${f2(wid)})`);
      const bl = C.bends[seg - 2], br = C.bends[seg - 1], lo = bl ? bl.x + bl.BA / 2 : 0, hi = br ? br.x - br.BA / 2 : L;
      if (x0 < lo - E || x1 > hi + E) throw new Error(`${N}: 벽이 꺾이는 둥근 부분에 걸립니다 — 꺾인 모서리에서 ${f2(Math.max(bl ? bl.SB : 0, br ? br.SB : 0))} 이상 떨어져야 합니다`);
      if (len - SB < -E) throw new Error(`${N}: 길이가 꺾임 반지름보다 짧습니다`); if (len - SB < 2 * t) warn.push(`${N} 곧은 부분 ${f2(len - SB)} — 프레스 금형에 물리기 어려울 수 있음 (보통 두께의 3~4배 이상)`);
      if (c < 0 || c * 2 > wid + E || c > len - SB + E) throw new Error(`${N}: 모따기 ${f2(c)} 이 너무 큽니다`); if (SB > W + E) throw new Error('벽 높이가 꺾임 반지름보다 짧습니다');
      const y0 = o > 0 ? W : 0;
      return { id: 'F' + (i + 1), no: C.bends.length + i + 1, seg, side, o, a, wid, len, dir, ang, c, x0, x1, y0, yb: y0 - o * BD / 2, yt: y0 + o * (len - BD), BA, SB, BD, src, face: t * tn, nl: x0 > E && rw > 0, nr: x1 < L - E && rw > 0, rd: rd0 != null ? rd0 : Math.ceil(SB + 1 - E) };
    });
    const cut = {}; for (const q of cuts || []) { if (!CORNER[q.at]) throw new Error('모서리 자르기 위치는 ' + Object.keys(CORNER).join('·') + ' 중 하나'); const a = num(q.a, '모서리 자르기 가로'), b = num(q.b, '모서리 자르기 세로'); if (!(a > 0 && b > 0)) throw new Error('모서리 자르기 크기는 0보다 커야 합니다'); if (cut[q.at]) throw new Error(CORNER[q.at] + ' 모서리를 두 번 적었습니다'); cut[q.at] = { a, b }; }
    for (const e of ['start', 'end']) if ((cut[e + '-front'] ? cut[e + '-front'].b : 0) + (cut[e + '-back'] ? cut[e + '-back'].b : 0) > W + E) throw new Error('모서리 자르기가 벽 높이보다 큽니다');
    /* 한 변(앞·뒤)의 점들: 왼쪽 → 오른쪽 */
    const edge = side => {
      const o = side === 'front' ? -1 : 1, y0 = o > 0 ? W : 0, A = F.filter(f => f.side === side).sort((p, q) => p.x0 - q.x0), P = [], c0 = cut['start-' + side], c1 = cut['end-' + side];
      if ((c0 ? c0.a : 0) + (c1 ? c1.a : 0) > L + E) throw new Error('모서리 자르기가 전개 길이보다 큽니다');
      if (!(A.length && A[0].x0 <= E)) P.push(...(c0 ? [[0, y0 - o * c0.b], [c0.a, y0]] : [[0, y0]]));
      A.forEach((f, i) => {
        const p = A[i - 1], n = A[i + 1], left = c0 ? c0.a : 0, right = L - (c1 ? c1.a : 0), gp = p ? f.x0 - p.x1 : 1e9; if (gp < -E) throw new Error(`다리 ${p.id}와 ${f.id}가 전개도에서 겹칩니다`);
        if (f.x0 - (f.nl ? rw : 0) < left - E && !(f.x0 <= E && !c0) || f.x1 + (f.nr ? rw : 0) > right + E && !(f.x1 >= L - E && !c1)) throw new Error(`다리 ${f.id}가 판 끝이나 모서리 자르기와 겹칩니다`);
        const joined = p && gp < 2 * rw + E; if (f.nl) { if (!joined) P.push([f.x0 - rw, y0], [f.x0 - rw, y0 - o * f.rd]); else if (p.rd !== f.rd) P.push([f.x0, y0 - o * p.rd]); P.push([f.x0, y0 - o * f.rd]); } else if (f.x0 > E) P.push([f.x0, y0]);
        if (f.c) P.push([f.x0, f.yt - o * f.c], [f.x0 + f.c, f.yt], [f.x1 - f.c, f.yt], [f.x1, f.yt - o * f.c]); else P.push([f.x0, f.yt], [f.x1, f.yt]);
        const jn = n && n.x0 - f.x1 < 2 * rw + E; if (f.nr) { P.push([f.x1, y0 - o * f.rd]); if (!jn) P.push([f.x1 + rw, y0 - o * f.rd], [f.x1 + rw, y0]); } else if (f.x1 < L - E) P.push([f.x1, y0]);
        for (const b of C.bends) for (const [on, q] of [[f.nl, f.x0 - rw / 2], [f.nr, f.x1 + rw / 2]]) if (on && Math.abs(q - b.x) < b.BA / 2 + rw / 2) warn.push(`다리 ${f.id}의 릴리프 홈이 ${b.no}번 꺾임에 걸립니다`);
        if (rw > 0 && f.rd < f.SB - E && (f.nl || f.nr)) warn.push(`다리 ${f.id}의 릴리프 홈 깊이 ${f2(f.rd)} 가 접히는 부분(${f2(f.SB)})보다 얕습니다`);
      });
      const z = A[A.length - 1]; if (!(z && z.x1 >= L - E)) P.push(...(c1 ? [[L - c1.a, y0], [L, y0 - o * c1.b]] : [[L, y0]]));
      return P;
    };
    const out = [...edge('front'), ...edge('back').reverse()].filter((p, i, A) => { const q = A[(i + A.length - 1) % A.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-9; });
    const ys = out.map(p => p[1]); Object.assign(C, { flaps: F, cuts: cut, relief: { w: rw }, box: true, out, y0: Math.min(...ys), y1: Math.max(...ys) }); C.high = C.y1 - C.y0;
    collide(C, warn); C.warn.push(...warn); return C;
  }

  /* 접은 뒤 옆모습 평면에서 본 벽(꺾인 선)과 다리(사각형) */
  function foot(C) {
    const P = [[0, 0]], U = []; let a = 0; C.segs.forEach((L, i) => { const p = P[i], u = [Math.cos(a), Math.sin(a)]; U.push(u); P.push([p[0] + u[0] * L, p[1] + u[1] * L]); if (C.bends[i]) a += C.bends[i].dir * C.bends[i].ang * Math.PI / 180; });
    const Q = (C.flaps || []).map(f => { const p = P[f.seg - 1], u = U[f.seg - 1], n = [-u[1] * f.dir, u[0] * f.dir], s = Math.sin(f.ang * Math.PI / 180), at = (x, y) => [p[0] + u[0] * x + n[0] * y * s, p[1] + u[1] * x + n[1] * y * s]; return { f, at, q: [at(f.a, 0), at(f.a + f.wid, 0), at(f.a + f.wid, f.len), at(f.a, f.len)], drop: -Math.cos(f.ang * Math.PI / 180) * f.len }; });
    return { P, U, Q };
  }
  const sat = (A, B, m) => { for (const Z of [A, B]) for (let i = 0; i < Z.length; i++) { const p = Z[i], q = Z[(i + 1) % Z.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < E) continue; const n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], d = V => { const v = V.map(x => x[0] * n[0] + x[1] * n[1]); return [Math.min(...v), Math.max(...v)]; }, [a, b] = d(A), [c, e] = d(B); if (b < c + m || e < a + m) return false; } return true; };
  function collide(C, warn) {
    const { P, Q } = foot(C), m = C.t + 1e-3;
    for (let i = 0; i < Q.length; i++) {
      for (let j = i + 1; j < Q.length; j++) if (Q[i].f.side === Q[j].f.side && sat(Q[i].q, Q[j].q, 1e-3)) warn.push(`접으면 다리 ${Q[i].f.id}와 ${Q[j].f.id}가 부딪힙니다`);
      for (let k = 0; k < C.segs.length; k++) if (k !== Q[i].f.seg - 1) { const a = P[k], b = P[k + 1]; if (sat(Q[i].q, [a, b], Math.abs(k - Q[i].f.seg + 1) === 1 ? m : 1e-3)) { warn.push(`접으면 다리 ${Q[i].f.id}가 ${k + 1}번 벽에 부딪힙니다`); } }
    }
  }

  /* 구멍 — 벽 구멍은 labsheet 의 holeOf, 다리 구멍은 여기 */
  function flapHole(h, C, no, base) {
    const N = `구멍 ${no}`, f = C.flaps.find(q => q.id === String(h.seg).toUpperCase()); if (!f) throw new Error(`${N}: ${h.seg} 다리가 없습니다`);
    const s = base(h, N), d0 = num(h.d, N + ' 거리'), w0 = num(h.w, N + ' 위치'), x = h.from === 'end' ? f.x1 - d0 : f.x0 + d0, y = h.wfrom === 'back' ? f.yt - f.o * w0 : f.y0 + f.o * (w0 + f.face - f.BD);
    return Object.assign(s, { no, seg: f.id, flap: f, x, y });
  }
  function checkHoles(H, C) {
    const warn = [], t = C.t, lim = 2 * t + C.r, P = C.out, n = P.length;
    const inside = (x, y) => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const segD = (x, y, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy))); return Math.hypot(x - a[0] - k * vx, y - a[1] - k * vy); };
    const rim = h => { const r = h.kind === 'r' ? 0 : Math.min(h.a, h.b) / 2, kx = h.a / 2 - r, ky = h.b / 2 - r, o = []; if (h.kind === 'r') { for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) o.push([h.x - h.a / 2 + h.a * i / 8, h.y + s * h.b / 2], [h.x + s * h.a / 2, h.y - h.b / 2 + h.b * i / 8]); } else for (let i = 0; i < 48; i++) { const q = i * Math.PI / 24, c = Math.cos(q), s = Math.sin(q); o.push([h.x + Math.sign(Math.round(c * 1e9)) * kx + r * c, h.y + Math.sign(Math.round(s * 1e9)) * ky + r * s]); } return o; };
    const R = H.map(rim);
    H.forEach((h, i) => {
      if (!R[i].every(p => inside(p[0], p[1]))) throw new Error(`구멍 ${h.no}: 판 밖으로 나갑니다 (${h.label}, 전개 위치 ${f2(h.x)}, ${f2(h.y)})`);
      let m = 1e9; for (const p of R[i]) for (let j = 0; j < n; j++) m = Math.min(m, segD(p[0], p[1], P[j], P[(j + 1) % n])); if (m < t - 1e-3) warn.push(`구멍 ${h.no}(${h.label})과 판 끝 사이가 ${f2(m)} — 판 두께보다 얇습니다`);
      const near = (g, b) => { if (g < b.BA / 2 - E) warn.push(`구멍 ${h.no}(${h.label})이 ${b.no}번 꺾임의 접히는 부분에 걸립니다 — 접으면 찌그러집니다`); else if (g < lim - E) warn.push(`구멍 ${h.no}(${h.label})이 ${b.no}번 절곡선에 가깝습니다 (${f2(g)} < 2t+R ${f2(lim)}) — 접을 때 늘어날 수 있음`); };
      for (const b of C.bends) near(Math.abs(h.x - b.x) - h.a / 2, b);
      for (const f of C.flaps) if (h.x + h.a / 2 > f.x0 && h.x - h.a / 2 < f.x1) near(Math.abs(h.y - f.yb) - h.b / 2, f);
      for (let j = i + 1; j < H.length; j++) { const q = H[j], dx = Math.abs(h.x - q.x), dy = Math.abs(h.y - q.y), gx = dx - (h.a + q.a) / 2, gy = dy - (h.b + q.b) / 2, g = h.kind === 'c' && q.kind === 'c' ? Math.hypot(dx, dy) - (h.a + q.a) / 2 : gx > 0 && gy > 0 ? Math.hypot(gx, gy) : Math.max(gx, gy); if (g < -E || (dx < E && dy < E)) throw new Error(`구멍 ${h.no}과 ${q.no}이 겹칩니다`); if (g < t - E) warn.push(`구멍 ${h.no}과 ${q.no} 사이가 ${f2(g)} — 판 두께보다 얇습니다`); }
    });
    return warn;
  }

  /* 전개도 그리기 명령. 치수 규칙(12-28, COWS-01 수정 코멘트): 전개도만 보고 자를 수 있게 — 구멍은 가로·세로, 다리 시작·폭·높이, 접는 선, 전체 크기. 같은 치수는 한 번만, 작은 치수가 안쪽 */
  function plan(C, at, api) {
    const X = at[0], Y = at[1] - C.y0, L = C.flat, W = C.w, H = C.holes || [], c = [], th = Math.min(40, Math.max(2.5, Math.min(L, C.high * 3) * 0.022));
    for (const [n, col, lt] of [['CUT', 7], ['BEND', 4, 'hidden'], ['중심선', 1, 'center']]) if (!api.layerOf(n) && (n !== '중심선' || H.length)) c.push(Object.assign({ cmd: 'layer', name: n, color: col }, lt ? { linetype: lt } : {}));
    c.push({ cmd: 'sm_outline', pts: C.out.map(p => [X + p[0], Y + p[1]]), layer: 'CUT' });
    const body = x => { let lo = 0, hi = W; for (const [k, q] of Object.entries(C.cuts)) { const s = k.startsWith('start'), d = s ? x : L - x; if (d < q.a) { const v = q.b * (1 - d / q.a); if (k.endsWith('front')) lo = Math.max(lo, v); else hi = Math.min(hi, W - v); } } return [lo, hi]; };
    for (const b of C.bends) { const [lo, hi] = body(b.x); c.push({ cmd: 'line', from: [X + b.x, Y + lo], to: [X + b.x, Y + hi], layer: 'BEND' }); }
    for (const f of C.flaps) c.push({ cmd: 'line', from: [X + f.x0, Y + f.yb], to: [X + f.x1, Y + f.yb], layer: 'BEND' });
    for (const h of H) {
      const x = X + h.x, y = Y + h.y, o = Math.max(1, Math.min(h.a, h.b) * 0.25);
      c.push(h.kind === 'c' ? { cmd: 'circle', center: [x, y], r: h.a / 2, layer: 'CUT' } : h.kind === 'r' ? { cmd: 'rect', from: [x - h.a / 2, y - h.b / 2], to: [x + h.a / 2, y + h.b / 2], layer: 'CUT' } : { cmd: 'sm_slot', center: [x, y], a: h.a, b: h.b, layer: 'CUT' });
      c.push({ cmd: 'line', from: [x - h.a / 2 - o, y], to: [x + h.a / 2 + o, y], layer: '중심선' }, { cmd: 'line', from: [x, y - h.b / 2 - o], to: [x, y + h.b / 2 + o], layer: '중심선' });
      c.push({ cmd: 'text', at: [x + h.a / 2 + th * 0.35, y + h.b / 2 + th * 0.35], text: 'H' + h.no, h: th * 0.7 });
    }
    /* 접는 번호: 구멍·다른 글자를 피한 첫 자리 */
    const used = H.map(h => [h.x - h.a / 2 - th * 0.5, h.y - h.b / 2 - th * 0.5, h.x + h.a / 2 + th * 2, h.y + h.b / 2 + th * 1.4]), tag = (s, spots) => { const w = th * 2.9, hh = th, box = p => [p[0] - th * 0.2, p[1] - th * 0.2, p[0] + w, p[1] + hh], hit = b => used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]); const p = spots.find(q => !hit(box(q))) || spots[0]; used.push(box(p)); c.push({ cmd: 'text', at: [X + p[0], Y + p[1]], text: s, h: th * 0.9 }); };
    for (const b of C.bends) tag(`${b.no} ${b.dir < 0 ? '아래' : '위'}`, [0.5, 0.6, 0.4, 0.7, 0.3, 0.8, 0.2].map(k => [b.x + th * 0.4, W * k]));
    for (const f of C.flaps) { const y = f.yb - f.o * (f.rd + th * (f.o > 0 ? 1.7 : 0.7)); tag(`${f.no} ${f.dir < 0 ? '아래' : '위'}`, [0.5, 0.2, 0.8, 0.05, 0.35, 0.65].map(k => [f.x0 + Math.max(0, f.wid - th * 3) * k, y])); }
    /* 치수 자리 잡기: 겹치지 않는 가장 안쪽 줄 */
    const mk = sh => { const tiers = [], seen = sh || new Set(); let lo = 0; return { put(a, b) { if (a > b) [a, b] = [b, a]; if (b - a < 1e-3) return -1; const k = r3(a) + '_' + r3(b); if (seen.has(k)) return -1; seen.add(k); const g = Math.max(0, (f2(b - a).length * 0.62 + 0.4) * th - (b - a)) / 2; let i = lo; for (; ; i++) { const T = tiers[i] || (tiers[i] = []); if (!T.some(q => a - g < q[1] - E && b + g > q[0] + E)) { T.push([a - g, b + g]); return i; } } }, next() { lo = tiers.length; }, get n() { return tiers.length; } }; };
    const vs = new Set(), S = { top: mk(), bot: mk(), left: mk(vs), right: mk(vs) }   /* 세로 치수는 좌우 통틀어 한 번만 */, off = i => th * (3.2 + 2.9 * i);
    const hd = (s, a, ya, b, yb) => { const i = S[s].put(a, b); if (i < 0) return; const y = s === 'top' ? Y + C.y1 + off(i) : Y + C.y0 - off(i); c.push({ cmd: 'dim_linear', p1: [X + a, Y + ya], p2: [X + b, Y + yb], at: [X + (a + b) / 2, y], dir: 'h' }); };
    const vd = (s, a, xa, b, xb) => { const i = S[s].put(a, b); if (i < 0) return; const x = s === 'right' ? X + L + off(i) : X - off(i); c.push({ cmd: 'dim_linear', p1: [X + xa, Y + a], p2: [X + xb, Y + b], at: [x, Y + (a + b) / 2], dir: 'v' }); };
    const many = H.length > 16, lr = x => x < L / 2 ? 'left' : 'right', has = s => C.flaps.some(f => f.side === s), wall = has('back') && !has('front') ? 'bot' : 'top', ref = [0, ...C.bends.map(b => b.x), L];
    if (!many) for (const h of H) if (h.flap) { const f = h.flap, s = f.o > 0 ? 'top' : 'bot'; hd(s, f.x0, f.yt, h.x, h.y); vd(lr(h.x), h.y, h.x, f.yt, lr(h.x) === 'left' ? f.x0 : f.x1); }
      else { const q = ref.reduce((p, x) => Math.abs(x - h.x) < Math.abs(p - h.x) ? x : p), y = wall === 'bot' ? 0 : W; hd(wall, q, y, h.x, h.y); const e = h.y < W / 2 ? 0 : W; vd(lr(h.x), h.y, h.x, e, lr(h.x) === 'left' ? 0 : L); }
    for (const [k, q] of Object.entries(C.cuts)) { const st = k.startsWith('start'), fr = k.endsWith('front'); hd(fr ? 'bot' : 'top', st ? 0 : L - q.a, fr ? (st ? q.b : 0) : (st ? W - q.b : W), st ? q.a : L, fr ? (st ? 0 : q.b) : (st ? W : W - q.b)); vd(st ? 'left' : 'right', fr ? 0 : W - q.b, st ? (fr ? q.a : 0) : (fr ? L - q.a : L), fr ? q.b : W, st ? (fr ? 0 : q.a) : (fr ? L : L - q.a)); }
    for (const s of ['top', 'bot']) S[s].next();
    for (const sd of ['front', 'back']) { const A = C.flaps.filter(f => f.side === sd).sort((p, q) => p.x0 - q.x0); if (!A.length) continue; const s = sd === 'back' ? 'top' : 'bot', y0 = A[0].y0; let p = [0, y0]; for (const f of A) { if (f.x0 > E) hd(s, p[0], p[1], f.x0, f.yt); hd(s, f.x0, f.yt, f.x1, f.yt); p = [f.x1, f.yt]; } if (p[0] < L - E) hd(s, p[0], p[1], L, y0); }
    for (const f of C.flaps) { const s = lr((f.x0 + f.x1) / 2), x = s === 'left' ? f.x0 : f.x1; vd(s, f.y0, s === 'left' ? 0 : L, f.yt, x); }
    for (const s of ['top', 'bot', 'left', 'right']) S[s].next();
    if (C.bends.length) for (let i = 0; i + 1 < ref.length; i++) hd('top', ref[i], W, ref[i + 1], W);
    if (has('front') && has('back')) vd('right', 0, L, W, L); S.top.next(); S.right.next();
    hd(C.bends.length ? 'bot' : 'top', 0, C.y0, L, C.y0); vd('right', C.y0, L, C.y1, L);
    const REF = { out: '바깥 치수', in: '안쪽 치수', mid: '두께 가운데 치수' }, lines = [`전개 ${f2(L)} × ${f2(C.high)}  ·  t${f2(C.t)} · 안쪽 R${f2(C.r)} · K ${f2(C.k)} · ${REF[C.ref]} 기준  ·  벽 ${C.profile} · 높이 ${f2(W)}`];
    for (const b of C.bends) lines.push(`${b.no}: ${b.dir < 0 ? '아래' : '위'} ${f2(b.ang)}° · 공제 ${r3(b.BD)}${b.src === '공제표' ? ' (공제표)' : ''} · 왼쪽 끝에서 ${r3(b.x)}`);
    for (const f of C.flaps) lines.push(`${f.no}: ${f.dir < 0 ? '아래' : '위'} ${f2(f.ang)}° · 다리 ${f.id} · 공제 ${r3(f.BD)}${f.src === '공제표' ? ' (공제표)' : ''} · 다리 끝에서 절곡선 ${r3(Math.abs(f.yt - f.yb))}${f.c ? ` · 모따기 C${f2(f.c)}` : ''}`);
    if (C.flaps.some(f => f.nl || f.nr)) lines.push(`릴리프 홈: 폭 ${f2(C.relief.w)} × 깊이 ${[...new Set(C.flaps.filter(f => f.nl || f.nr).map(f => f2(f.rd)))].join('·')}`);
    for (const h of H.slice(0, 40)) lines.push(`H${h.no}: ${h.flap ? '다리 ' + h.seg : h.seg + '번 벽'} · ${h.label} · 왼쪽 끝에서 ${r3(h.x)} · 아래 끝에서 ${r3(h.y - C.y0)}`);
    if (H.length > 40) lines.push(`… 구멍 외 ${H.length - 40}개`);
    const yl = Y + C.y0 - off(Math.max(S.bot.n, 1) - 1) - th * 3; lines.forEach((s, i) => c.push({ cmd: 'text', at: [X, yl - i * th * 1.7], text: s, h: th * (i ? 0.8 : 0.9) }));
    return c;
  }

  /* 미리보기: 접은 모양(위에서 비스듬히) */
  function iso(C) {
    const { P, Q } = foot(C), pj = (x, y, d) => [(x - y) * 0.866, -(x + y) * 0.5 - d], W = C.w, F0 = [];
    C.segs.forEach((_, i) => { const a = P[i], b = P[i + 1]; F0.push({ v: [[...a, 0], [...b, 0], [...b, W], [...a, W]], c: '#3b82c4', n: String(i + 1) + '번' }); });
    for (const q of Q) { const y = q.f.o > 0 ? W : 0; F0.push({ v: q.q.map((p, i) => [...p, y + (i > 1 ? q.f.o * -q.drop : 0)]), c: '#d9a300', n: q.f.id }); }
    /* 네 방향 중 이름표가 가장 덜 겹치는 쪽에서 봄 */
    let F, best = -1; for (let k = 0; k < 4; k++) { const G = F0.map(f => Object.assign({}, f, { v: f.v.map(v => { let [x, y] = v; for (let i = 0; i < k; i++) [x, y] = [-y, x]; return [x, y, v[2]]; }) })), m = G.map(f => { const q = f.v.map(v => pj(v[0], v[1], -v[2])); return [q.reduce((s, p) => s + p[0], 0) / 4, q.reduce((s, p) => s + p[1], 0) / 4]; }); let d = 1e9; for (let i = 0; i < m.length; i++) for (let j = 0; j < i; j++) d = Math.min(d, Math.hypot(m[i][0] - m[j][0], m[i][1] - m[j][1])); if (d > best + 1e-6) { best = d; F = G; } }
    for (const f of F) { f.p = f.v.map(v => pj(v[0], v[1], -v[2])); f.z = f.v.reduce((s, v) => s - v[0] - v[1] - v[2], 0) / f.v.length; } F.sort((a, b) => a.z - b.z);
    const A = F.flatMap(f => f.p), x0 = Math.min(...A.map(p => p[0])), x1 = Math.max(...A.map(p => p[0])), y0 = Math.min(...A.map(p => p[1])), y1 = Math.max(...A.map(p => p[1])), m = Math.max(x1 - x0, y1 - y0) * 0.06, fs = Math.max(x1 - x0, y1 - y0) * 0.055;
    return `<svg viewBox="${x0 - m} ${y0 - m} ${x1 - x0 + 2 * m} ${y1 - y0 + 2 * m}" role="img" aria-label="접은 모양">` + F.map(f => `<polygon points="${f.p.map(p => p.map(n => n.toFixed(2)).join(',')).join(' ')}" fill="${f.c}" fill-opacity=".38" stroke="#f2f4f7" stroke-width="1.3" vector-effect="non-scaling-stroke"/>`).join('') + F.map(f => `<text x="${(f.p.reduce((s, p) => s + p[0], 0) / 4).toFixed(2)}" y="${(f.p.reduce((s, p) => s + p[1], 0) / 4 + fs * 0.35).toFixed(2)}" font-size="${fs}" fill="#fff" text-anchor="middle">${f.n}</text>`).join('') + '</svg>';
  }
  function flatSvg(C) {
    const m = Math.max(C.flat, C.high) * 0.05, fs = Math.max(C.flat, C.high) * 0.04, N = 'vector-effect="non-scaling-stroke"';
    return `<svg viewBox="${-m} ${-C.y1 - m} ${C.flat + 2 * m} ${C.high + 2 * m}" role="img" aria-label="전개도"><polygon points="${C.out.map(p => p[0] + ',' + -p[1]).join(' ')}" fill="none" stroke="#f2f4f7" stroke-width="1.5" ${N}/>` + C.bends.map(b => `<path d="M${b.x} 0V${-C.w}" stroke="#2fd3e6" stroke-width="1.5" stroke-dasharray="6 4" ${N}/>`).join('') + C.flaps.map(f => `<path d="M${f.x0} ${-f.yb}H${f.x1}" stroke="#2fd3e6" stroke-width="1.5" stroke-dasharray="6 4" ${N}/><text x="${f.x0 + fs * 0.3}" y="${-(f.yb + f.yt) / 2 + fs * 0.35}" font-size="${fs}" fill="#ffd166">${f.id}</text>`).join('') + (C.holes || []).map(h => `<rect x="${h.x - h.a / 2}" y="${-h.y - h.b / 2}" width="${h.a}" height="${h.b}" rx="${h.kind === 'r' ? 0 : Math.min(h.a, h.b) / 2}" fill="none" stroke="#f2f4f7" stroke-width="1.5" ${N}/><text x="${h.x + h.a / 2 + fs * 0.2}" y="${-h.y - h.b / 2 - fs * 0.1}" font-size="${fs * 0.85}" fill="#ffd166">H${h.no}</text>`).join('') + '</svg>';
  }
  window.SMBOX = { solve, flapHole, checkHoles, plan, iso, flatSvg, foot, CORNER };
})();
