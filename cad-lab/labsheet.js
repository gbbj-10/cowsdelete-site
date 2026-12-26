/* 무카 CAD [테스트 서버] 판금 전개 (명령 SM · 판금전개) — 2026-12-20, 5화 판금 자동화 1단계
   유튜브 댓글(기계 설계): 고객 도면 → 오토캐드로 다시 그림 → 치수 지움 → 연신율 적용 → 레이저 가공(렌텍 CAM)
   이 명령: 옆모습(꺾인 선 하나) + 두께·안쪽 R·K계수·폭 → 전개도(CUT) + 절곡선(BEND, 점선) + 접는 방향·각도 + 절곡표 + 전개 길이
   - 연신율 기본 = K계수 0.43 (조미료님 결정 12-20 밤, 처음 0.33). 회사 공제표(두께·R·각도 → 공제값)를 붙여 넣으면 그 값이 K계수보다 먼저 (이 브라우저에만 저장)
   - 옆모습 치수 기준: 바깥(기본) · 안쪽 · 두께 가운데 — 꺾인 곳마다 그 기준의 날카로운 꼭짓점까지 잰 길이로 봄
   - 계산: BA = θ·(R + K·t) · 셋백 SB = (R+t)·tan(θ/2) [바깥] / R·tan(θ/2) [안쪽] / (R+t/2)·tan(θ/2) [가운데] · 공제 BD = 2·SB − BA
          전개 길이 = Σ 변 길이 − Σ BD · 절곡선 위치(왼쪽 끝부터) = 그 꺾임까지 변 길이 합 − 앞 꺾임 BD 합 − 자기 BD/2
          180°(헴)은 tan 이 무한대라 SB = R+t [바깥] / R [안쪽] / R+t/2 [가운데]
   - 방향: 옆모습을 왼쪽 끝에서 따라갈 때 왼쪽으로 꺾이면(반시계) '위', 오른쪽(시계)이면 '아래'
   AI(mucca_draw): {"cmd":"sheetmetal","profile":[50,90,30],"t":2,"r":2,"k":0.43,"w":100,"ref":"out","at":[0,0]}
   사용: window.MUCCASM.calc(spec) · .parse("50 90 30 -90 20") · .fromEntities(ents) · .draw(spec,[x,y]) · .open(spec) */
(function () {
  'use strict';
  if (typeof TOOLS !== 'object' || typeof COMMANDS !== 'object') return;
  const LS = 'muccacad.sm2', LST = 'muccacad.smtable';
  const D = { profile: '50 90 30', t: 2, r: 2, k: 0.43, w: 100, ref: 'out' };
  try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); if (s && typeof s === 'object') for (const k of Object.keys(D)) if (s[k] != null) D[k] = s[k]; } catch (_) { }
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(D)); } catch (_) { } };
  const r3 = x => Math.round(x * 1000) / 1000, f2 = x => (Math.round(x * 100) / 100).toString();
  const REF_KO = { out: '바깥 치수', in: '안쪽 치수', mid: '두께 가운데 치수' };

  /* "50 90 30 -90 20" · "50, 위90, 30, 아래 90, 20" → {segs:[50,30,20], bends:[{ang:90,dir:1},{ang:90,dir:-1}]} (변·각도·변·각도·변 차례) */
  function parse(str) {
    if (Array.isArray(str)) str = str.join(' ');
    const s = String(str || '').replace(/위\s*/g, '+').replace(/아래\s*/g, '-').replace(/[°도]/g, ' ').replace(/[,/|;]/g, ' ').trim();
    const toks = s.split(/\s+/).filter(Boolean);
    if (toks.length < 3 || toks.length % 2 === 0) throw new Error('옆모습은 「변 각도 변 … 변」 차례로 적으세요 (예: 50 90 30 -90 20 — 각도 + 위, − 아래)');
    const segs = [], bends = [];
    toks.forEach((t, i) => {
      const n = +t; if (!isFinite(n)) throw new Error(`숫자가 아닙니다: ${t}`);
      if (i % 2 === 0) { if (!(n > 0)) throw new Error(`변 길이는 0보다 커야 합니다: ${t}`); segs.push(n); }
      else { const a = Math.abs(n); if (!(a > 0 && a <= 180)) throw new Error(`꺾는 각도는 0 초과 180 이하: ${t}`); bends.push({ ang: a, dir: n < 0 ? -1 : 1 }); }
    });
    return { segs, bends };
  }
  const fmtProfile = (segs, bends) => segs.map((L, i) => f2(L) + (i < bends.length ? ' ' + (bends[i].dir < 0 ? '-' : '') + f2(bends[i].ang) : '')).join(' ');

  /* 회사 공제표: 줄마다 「두께 R 각도 공제값」 */
  function parseTable(txt) {
    const rows = [];
    for (const line of String(txt || '').split(/\r?\n/)) {
      const n = line.replace(/[,\t]/g, ' ').trim().split(/\s+/).map(Number);
      if (n.length >= 4 && n.slice(0, 4).every(isFinite) && n[0] > 0 && n[2] > 0) rows.push({ t: n[0], r: n[1], ang: n[2], bd: n[3] });
    }
    return rows;
  }
  const loadTable = () => { try { return localStorage.getItem(LST) || ''; } catch (_) { return ''; } };
  const saveTable = t => { try { localStorage.setItem(LST, t || ''); } catch (_) { } };

  /* 계산 — spec:{segs,bends,t,r,k,ref,table?} 또는 {profile:"..."/[..]} */
  function calc(spec) {
    const S = Object.assign({}, D, spec || {});
    const P = S.segs && S.bends ? { segs: S.segs.map(Number), bends: S.bends.map(b => ({ ang: Math.abs(+b.ang), dir: (+b.dir || 1) < 0 ? -1 : 1 })) } : parse(S.profile);
    const t = +S.t, R = +S.r, K = +S.k, ref = S.ref in REF_KO ? S.ref : 'out';
    if (!(t > 0)) throw new Error('두께 t 는 0보다 커야 합니다');
    if (!(R >= 0)) throw new Error('안쪽 R 은 0 이상이어야 합니다');
    if (!(K > 0 && K <= 0.5)) throw new Error('K계수는 0 초과 0.5 이하 (보통 0.3~0.5)');
    const table = Array.isArray(S.table) ? S.table : parseTable(S.table != null ? S.table : loadTable());
    const off = ref === 'out' ? R + t : ref === 'in' ? R : R + t / 2;
    const bends = P.bends.map((b, i) => {
      const th = b.ang * Math.PI / 180, BA = th * (R + K * t);
      const SB = b.ang >= 179.5 ? off : off * Math.tan(th / 2);
      let BD = 2 * SB - BA, src = 'K';
      const row = table.find(x => Math.abs(x.t - t) < 1e-6 && Math.abs(x.r - R) < 1e-6 && Math.abs(x.ang - b.ang) < 0.5);
      if (row && ref === 'out') { BD = row.bd; src = '공제표'; }
      return { no: i + 1, ang: b.ang, dir: b.dir, BA, SB, BD, src };
    });
    let sum = 0, bdSum = 0; const warn = [];
    bends.forEach((b, i) => { sum += P.segs[i]; b.x = sum - bdSum - b.BD / 2; bdSum += b.BD; });
    sum += P.segs[P.segs.length - 1];
    const flat = sum - bdSum;
    /* 플랜지가 너무 짧은지: 변 길이 − 양쪽 셋백 = 곧은 부분 */
    P.segs.forEach((L, i) => {
      const s0 = i > 0 ? bends[i - 1].SB : 0, s1 = i < bends.length ? bends[i].SB : 0, straight = L - s0 - s1;
      if (straight < 0) warn.push(`${i + 1}번째 변(${f2(L)})이 꺾임 반지름보다 짧습니다 (곧은 부분 ${f2(straight)})`);
      else if (i > 0 && i < P.segs.length - 1 ? false : straight < t * 2 && bends.length) warn.push(`${i + 1}번째 변(끝 플랜지) 곧은 부분 ${f2(straight)} — 프레스 금형에 물리기 어려울 수 있음 (보통 두께의 3~4배 이상)`);
    });
    if (bends.some(b => b.src === 'K') && table.length && ref === 'out') warn.push('공제표에 없는 꺾임은 K계수로 계산했습니다');
    if (table.length && ref !== 'out') warn.push('공제표는 바깥 치수 기준일 때만 씁니다 (지금은 K계수)');
    const out = { segs: P.segs, bends, t, r: R, k: K, ref, w: +S.w || 0, flat, sumSegs: sum, warn, profile: fmtProfile(P.segs, P.bends), holes: [] };
    if (spec && Array.isArray(spec.holes) && spec.holes.length) { const q = holesOf(spec.holes, out); out.holes = q.H; warn.push(...q.warn); }
    return out;
  }

  /* ---------- 구멍 (12-26) ----------
     {seg:변 번호(1~), from:'start'|'end', d:그 변의 시작(끝) 꼭짓점부터 구멍 중심까지, w:폭 앞 끝(뒤 끝)부터 중심까지, wfrom:'front'|'back',
      dia | len·wid·dir('u' 전개 방향|'w' 폭 방향) 긴 구멍(전체 길이) | a·b 사각(전개 방향 × 폭 방향)}
     - 거리 d 의 기준면은 옆모습 치수 기준(바깥·안쪽·가운데)과 같음
     - 전개 위치 x = 앞 변 길이 합 − 앞 꺾임 공제 합 + d, y = w. 전개도는 '위' 쪽에서 본 모양이라 아래 변(y=0)이 옆모습을 보는 사람 쪽(앞) */
  const KIND = { c: '원', s: '긴 구멍', r: '사각' };
  function holeOf(h, C, no) {
    const N = `구멍 ${no}`, num = (x, n) => { const v = x === '' || x == null ? NaN : +x; if (!isFinite(v)) throw new Error(`${N}: ${n} 값을 넣으세요`); return v; };
    const seg = Math.round(num(h.seg, '변 번호')); if (!(seg >= 1 && seg <= C.segs.length)) throw new Error(`${N}: 변 번호는 1~${C.segs.length} 입니다`);
    const kind = h.dia != null ? 'c' : h.len != null ? 's' : 'r', L = C.segs[seg - 1]; let a, b, dir = h.dir === 'w' ? 'w' : 'u', label;
    if (kind === 'c') { a = b = num(h.dia, '지름'); label = 'Ø' + f2(a); }
    else if (kind === 's') { const l = num(h.len, '길이'), q = num(h.wid, '폭'); if (!(l > q)) throw new Error(`${N}: 긴 구멍은 전체 길이가 폭보다 커야 합니다`); a = dir === 'u' ? l : q; b = dir === 'u' ? q : l; label = `긴 구멍 ${f2(l)}×${f2(q)}`; }
    else { a = num(h.a, '가로'); b = num(h.b, '세로'); label = `사각 ${f2(a)}×${f2(b)}`; }
    if (!(a > 0 && b > 0)) throw new Error(`${N}: 크기는 0보다 커야 합니다`);
    const d0 = num(h.d, '거리'), w0 = num(h.w, '폭 위치'); if (d0 < 0 || d0 > L) throw new Error(`${N}: 거리 ${f2(d0)} 이 ${seg}번 변 길이(${f2(L)})를 벗어납니다`);
    const d = h.from === 'end' ? L - d0 : d0, y = h.wfrom === 'back' ? C.w - w0 : w0; let x = d; for (let i = 0; i < seg - 1; i++) x += C.segs[i] - C.bends[i].BD;
    const e = 1e-6; if (x - a / 2 < -e || x + a / 2 > C.flat + e || y - b / 2 < -e || y + b / 2 > C.w + e) throw new Error(`${N}: 판 밖으로 나갑니다 (${label}, 전개 위치 ${f2(x)}, ${f2(y)})`);
    return { no, seg, kind, a, b, dir, label, x, y };
  }
  function holesOf(list, C) {
    const H = (list || []).map((h, i) => holeOf(h, C, i + 1)), warn = [], t = C.t, lim = 2 * t + C.r;
    if (H.length && !(C.w > 0)) throw new Error('구멍을 넣으려면 폭이 있어야 합니다');
    for (const h of H) {
      for (const b of C.bends) {
        const g = Math.abs(h.x - b.x) - h.a / 2; if (g < b.BA / 2 - 1e-6) warn.push(`구멍 ${h.no}(${h.label})이 ${b.no}번 꺾임의 접히는 부분에 걸립니다 — 접으면 찌그러집니다`);
        else if (g < lim - 1e-6) warn.push(`구멍 ${h.no}(${h.label})이 ${b.no}번 절곡선에 가깝습니다 (${f2(g)} < 2t+R ${f2(lim)}) — 접을 때 늘어날 수 있음`);
      }
      const m = Math.min(h.x - h.a / 2, C.flat - h.x - h.a / 2, h.y - h.b / 2, C.w - h.y - h.b / 2); if (m < t - 1e-6) warn.push(`구멍 ${h.no}(${h.label})과 판 끝 사이가 ${f2(m)} — 판 두께보다 얇습니다`);
    }
    for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) {
      const p = H[i], q = H[j], dx = Math.abs(p.x - q.x), dy = Math.abs(p.y - q.y), gx = dx - (p.a + q.a) / 2, gy = dy - (p.b + q.b) / 2;
      const g = p.kind === 'c' && q.kind === 'c' ? Math.hypot(dx, dy) - (p.a + q.a) / 2 : gx > 0 && gy > 0 ? Math.hypot(gx, gy) : Math.max(gx, gy);
      if (g < -1e-6 || (dx < 1e-6 && dy < 1e-6)) throw new Error(`구멍 ${p.no}과 ${q.no}이 겹칩니다`); if (g < t - 1e-6) warn.push(`구멍 ${p.no}과 ${q.no} 사이가 ${f2(g)} — 판 두께보다 얇습니다`);
    }
    return { H, warn };
  }

  /* 도면의 선·폴리선(이어진 꺾인 선 하나) → 변·각도 */
  function fromEntities(ents) {
    const segs = [];
    for (const e of ents || []) {
      if (!e) continue;
      if (e.type === 'line') segs.push([e.a, e.b]);
      else if (e.type === 'polyline' && e.pts) {
        if ((e.b || e.bulges) && [...(e.b || e.bulges)].some(b => Math.abs(b || 0) > 1e-9)) throw new Error('둥근 모서리(호)가 있는 폴리선입니다 — 꺾인 곳을 날카롭게 그린 옆모습을 고르세요');
        for (let i = 0; i + 1 < e.pts.length; i++) segs.push([e.pts[i], e.pts[i + 1]]);
        if (e.closed) throw new Error('닫힌 폴리선입니다 — 두께 없는 옆모습 선(열린 꺾인 선)을 고르세요');
      } else if (e.type === 'arc') throw new Error('호가 섞여 있습니다 — 꺾인 곳을 날카롭게(호 없이) 그린 옆모습을 고르세요');
    }
    const S = segs.filter(s => Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y) > 1e-9);
    if (!S.length) throw new Error('옆모습 선(선·폴리선)이 선택되지 않았습니다');
    let ext = 0; for (const s of S) ext = Math.max(ext, Math.abs(s[0].x), Math.abs(s[0].y), Math.abs(s[1].x), Math.abs(s[1].y));
    const tol = Math.max(1e-6, ext * 1e-7) * 100;
    const same = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) <= tol;
    /* 끝점(한 번만 나오는 점) 찾기 */
    const pts = S.flatMap(s => [s[0], s[1]]);
    const ends = pts.filter(p => pts.filter(q => same(p, q)).length === 1);
    if (ends.length !== 2) throw new Error(ends.length ? '선이 갈라지거나 끊겨 있습니다 — 한 줄로 이어진 옆모습만 고르세요' : '닫힌 모양입니다 — 열린 옆모습 선을 고르세요');
    ends.sort((a, b) => a.x - b.x || a.y - b.y);
    const left = S.slice(), chain = []; let cur = ends[0];
    while (left.length) {
      const i = left.findIndex(s => same(s[0], cur) || same(s[1], cur));
      if (i < 0) throw new Error('선이 한 줄로 이어지지 않습니다');
      const s = left.splice(i, 1)[0], nx = same(s[0], cur) ? s[1] : s[0];
      chain.push([cur, nx]); cur = nx;
    }
    /* 한 줄에 놓인 이웃 선은 합침 */
    const V = []; for (const [a, b] of chain) { const v = { x: b.x - a.x, y: b.y - a.y }, L = Math.hypot(v.x, v.y); const u = { x: v.x / L, y: v.y / L }; const last = V[V.length - 1];
      if (last && Math.abs(last.u.x * u.y - last.u.y * u.x) < 1e-7 && last.u.x * u.x + last.u.y * u.y > 0) last.L += L; else V.push({ u, L }); }
    if (V.length < 2) throw new Error('꺾인 곳이 없습니다 — 꺾인 옆모습을 고르세요');
    const outSegs = V.map(v => v.L), bends = [];
    for (let i = 0; i + 1 < V.length; i++) {
      const a = V[i].u, b = V[i + 1].u, cr = a.x * b.y - a.y * b.x, dt = a.x * b.x + a.y * b.y;
      const ang = Math.abs(Math.atan2(cr, dt)) * 180 / Math.PI;
      bends.push({ ang: Math.round(ang * 1000) / 1000, dir: cr >= 0 ? 1 : -1 });
    }
    return { segs: outSegs.map(r3), bends, profile: fmtProfile(outSegs, bends) };
  }

  /* 그릴 명령 목록 (CUT · BEND · 치수 · 문자) */
  function plan(C, at) {
    const x0 = at[0], y0 = at[1], L = C.flat, W = C.w > 0 ? C.w : Math.max(20, L * 0.25);
    const th = Math.min(40, Math.max(2.5, Math.min(L, W * 3) * 0.022));
    const c = [];
    if (!layerOf('CUT')) c.push({ cmd: 'layer', name: 'CUT', color: 7 });
    if (!layerOf('BEND')) c.push({ cmd: 'layer', name: 'BEND', color: 4, linetype: 'hidden' });
    c.push({ cmd: 'rect', from: [x0, y0], to: [x0 + L, y0 + W], layer: 'CUT' });
    const xs = [x0];
    for (const b of C.bends) {
      const x = x0 + b.x; xs.push(x);
      c.push({ cmd: 'line', from: [x, y0], to: [x, y0 + W], layer: 'BEND' });
      c.push({ cmd: 'text', at: [x + th * 0.35, y0 + W + th * 0.8], text: `${b.no} ${b.dir < 0 ? '아래' : '위'} ${f2(b.ang)}°`, h: th * 0.85 });
    }
    xs.push(x0 + L);
    const H = C.holes || [];
    if (H.length && !layerOf('중심선')) c.push({ cmd: 'layer', name: '중심선', color: 1, linetype: 'center' });
    for (const h of H) {
      const X = x0 + h.x, Y = y0 + h.y, o = Math.max(1, Math.min(h.a, h.b) * 0.25);
      if (h.kind === 'c') c.push({ cmd: 'circle', center: [X, Y], r: h.a / 2, layer: 'CUT' });
      else if (h.kind === 'r') c.push({ cmd: 'rect', from: [X - h.a / 2, Y - h.b / 2], to: [X + h.a / 2, Y + h.b / 2], layer: 'CUT' });
      else c.push({ cmd: 'sm_slot', center: [X, Y], a: h.a, b: h.b, layer: 'CUT' });
      c.push({ cmd: 'line', from: [X - h.a / 2 - o, Y], to: [X + h.a / 2 + o, Y], layer: '중심선' }, { cmd: 'line', from: [X, Y - h.b / 2 - o], to: [X, Y + h.b / 2 + o], layer: '중심선' });
      c.push({ cmd: 'text', at: [X + h.a / 2 + th * 0.3, Y + h.b / 2 + th * 0.2], text: 'H' + h.no, h: th * 0.7 });
    }
    /* 구멍 위치 치수: 아래(전개 방향)·오른쪽(폭 방향) — 자리가 좁거나 너무 많으면 치수 대신 아래 표로 */
    const uniq = (v, end) => { const q = [0, ...v, end].map(r3).sort((a, b) => a - b).filter((n, i, A) => !i || n - A[i - 1] > 1e-3); return v.length && q.length <= 8 && q.every((n, i) => !i || n - q[i - 1] >= th * 2.4) ? q : null; };
    const hx = uniq(H.map(h => h.x), L), hy = uniq(H.map(h => h.y), W), ox = hx ? 7 : 3.5, oy = hy ? 7 : 3.5;
    if (hx) for (let i = 1; i < hx.length; i++) c.push({ cmd: 'dim_linear', p1: [x0 + hx[i - 1], y0], p2: [x0 + hx[i], y0], at: [x0 + (hx[i - 1] + hx[i]) / 2, y0 - th * 3.5], dir: 'h' });
    if (hy) for (let i = 1; i < hy.length; i++) c.push({ cmd: 'dim_linear', p1: [x0 + L, y0 + hy[i - 1]], p2: [x0 + L, y0 + hy[i]], at: [x0 + L + th * 3.5, y0 + (hy[i - 1] + hy[i]) / 2], dir: 'v' });
    for (let i = 0; i + 1 < xs.length; i++) c.push({ cmd: 'dim_linear', p1: [xs[i], y0 + W], p2: [xs[i + 1], y0 + W], at: [(xs[i] + xs[i + 1]) / 2, y0 + W + th * 4], dir: 'h' });
    c.push({ cmd: 'dim_linear', p1: [x0, y0], p2: [x0 + L, y0], at: [x0 + L / 2, y0 - th * ox], dir: 'h' });
    c.push({ cmd: 'dim_linear', p1: [x0 + L, y0], p2: [x0 + L, y0 + W], at: [x0 + L + th * oy, y0 + W / 2], dir: 'v' });
    const lines = [`전개 ${f2(L)} × ${f2(W)}  ·  t${f2(C.t)} · 안쪽 R${f2(C.r)} · K ${f2(C.k)} · ${REF_KO[C.ref]} 기준  ·  옆모습 ${C.profile}`];
    for (const b of C.bends) lines.push(`${b.no}: ${b.dir < 0 ? '아래' : '위'} ${f2(b.ang)}° · BA ${r3(b.BA)} · 공제 ${r3(b.BD)}${b.src === '공제표' ? ' (공제표)' : ''} · 왼쪽 끝에서 ${r3(b.x)}`);
    for (const h of H.slice(0, 40)) lines.push(`H${h.no}: ${h.seg}번 변 · ${h.label} · 전개 위치 왼쪽 끝에서 ${r3(h.x)} · 아래(앞) 끝에서 ${r3(h.y)}`);
    if (H.length > 40) lines.push(`… 구멍 외 ${H.length - 40}개`);
    lines.forEach((s, i) => c.push({ cmd: 'text', at: [x0, y0 - th * (ox + 3.5 + i * 1.7)], text: s, h: th * (i ? 0.8 : 0.9) }));
    return c;
  }
  COMMANDS.sm_slot = function (c) {   // 긴 구멍 = 닫힌 폴리선 하나 (양 끝 반원)
    const [x, y] = c.center, u = c.a >= c.b, r = Math.min(c.a, c.b) / 2, k = Math.max(c.a, c.b) / 2 - r;
    const pts = u ? [[x - k, y - r], [x + k, y - r], [x + k, y + r], [x - k, y + r]] : [[x + r, y - k], [x + r, y + k], [x - r, y + k], [x - r, y - k]];
    return { id: newEnt({ type: 'polyline', pts: pts.map(p => ({ x: p[0], y: p[1] })), closed: true, b: [0, 1, 0, 1] }, c) };
  };
  function draw(spec, at) {
    const C = spec && spec.flat != null && spec.bends ? spec : calc(spec);
    const p = Array.isArray(at) ? at : at ? [at.x, at.y] : [0, 0];
    const r = commit(plan(C, p), `판금 전개: 길이 ${f2(C.flat)} · 꺾임 ${C.bends.length}곳${C.holes && C.holes.length ? ` · 구멍 ${C.holes.length}개` : ''} (K ${f2(C.k)}${C.bends.some(b => b.src === '공제표') ? ' · 공제표' : ''}) — CUT=외형 · BEND=절곡선`);
    if (r.ok) { for (const w of C.warn) log('판금 전개: ' + w, 'err'); window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'SM_OK' }); }
    return Object.assign({ ok: r.ok }, C);
  }

  /* AI·배치용 명령 */
  COMMANDS.sheetmetal = function (c, ctx) {
    const C = calc({ profile: c.profile, segs: c.segs, bends: c.bends, t: c.t ?? D.t, r: c.r ?? D.r, k: c.k ?? D.k, w: c.w ?? D.w, ref: c.ref || D.ref, table: c.table, holes: c.holes });
    const ids = [];
    for (const x of plan(C, c.at ? (Array.isArray(c.at) ? c.at : [c.at.x, c.at.y]) : [0, 0])) {
      const r = COMMANDS[x.cmd](x, ctx); if (r && r.id) ids.push(r.id);
    }
    return { ids, flat: r3(C.flat), w: C.w, bends: C.bends.map(b => ({ no: b.no, dir: b.dir < 0 ? '아래' : '위', ang: b.ang, x: r3(b.x), BA: r3(b.BA), BD: r3(b.BD), src: b.src })), holes: C.holes.map(h => ({ no: h.no, seg: h.seg, size: h.label, x: r3(h.x), y: r3(h.y) })), warn: C.warn };
  };

  /* ---------- 3단계(12-25): AI 가 사진·PDF·손그림을 읽어 양식 칸만 채움 → 사람이 확인 → 계산·작도는 무카 CAD ---------- */
  let AIF = null;   // AI 가 채운 값 (양식 창이 열릴 때 한 번 씀)
  const AI_F = { profile: '옆모습', t: '두께', r: '안쪽 R', w: '폭', ref: '치수 기준' };
  const sTxt = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n || 60);
  /* 구멍 한 줄 ↔ 양식 칸 */
  const nz = x => x == null ? '' : x;
  function rowOf(h) {
    const kind = h.len != null || h.wid != null ? 's' : h.a != null || h.b != null ? 'r' : 'c', size = kind === 'c' ? nz(h.dia) : kind === 's' ? (h.len != null && h.wid != null ? `${h.len}x${h.wid}` : '') : h.a != null && h.b != null ? `${h.a}x${h.b}` : '';
    return { seg: nz(h.seg), from: h.from === 'end' ? 'end' : 'start', d: nz(h.d), w: nz(h.w), wfrom: h.wfrom === 'back' ? 'back' : 'front', kind, size: String(size), dir: h.dir === 'w' ? 'w' : 'u' };
  }
  function rowTo(g) {
    const o = { seg: g.seg, from: g.from, d: g.d, w: g.w, wfrom: g.wfrom }, q = String(g.size).replace(/[Øø⌀φΦ]/g, '').trim().split(/\s*[xX×*]\s*/).map(x => x === '' ? null : x);
    if (g.kind === 'c') o.dia = q[0] == null ? '' : q[0]; else if (g.kind === 's') { o.len = nz(q[0]); o.wid = nz(q[1]); o.dir = g.dir; } else { o.a = nz(q[0]); o.b = nz(q[1]); } return o;
  }
  COMMANDS.sheetmetal_form = function (c) {
    if (c.multi) throw new Error('여러 면이 서로 다른 방향으로 접히는 상자형은 아직 양식으로 펼 수 없습니다 — 사용자에게 그렇게 알리고 끝내세요');
    const v = {}, st = {}, src = c.src && typeof c.src === 'object' ? c.src : {}, un = new Set((Array.isArray(c.unsure) ? c.unsure : []).map(String));
    if (c.profile != null && c.profile !== '') { const q = parse(c.profile); v.profile = fmtProfile(q.segs, q.bends); }
    for (const k of ['t', 'r', 'w', 'k']) if (c[k] != null && c[k] !== '') { const n = +c[k]; if (!isFinite(n) || n < 0 || (n === 0 && k !== 'r')) throw new Error(`${AI_F[k] || 'K계수'} 값이 숫자가 아니거나 0 이하입니다: ${sTxt(c[k], 20)}`); v[k] = n; }
    if (c.ref != null && c.ref !== '') { if (!REF_KO[c.ref]) throw new Error('ref 는 out(바깥)·in(안쪽)·mid(가운데) 중 하나'); v.ref = c.ref; }
    if (!Object.keys(v).length) throw new Error('채울 값이 없습니다 — 읽은 값만 넣고 못 읽은 칸은 빼세요');
    for (const k of Object.keys(AI_F)) st[k] = { s: v[k] == null ? 'miss' : un.has(k) ? 'unsure' : 'read', src: sTxt(src[k]) };
    if (v.r == null) v.r = v.t != null ? v.t : D.r;
    if (v.ref == null) v.ref = 'out';
    if (v.profile == null) v.profile = ''; if (v.t == null) v.t = ''; if (v.w == null) v.w = '';
    /* 구멍: 배열이면 줄마다 채움(빠진 값은 빈칸), 숫자면 개수만 알림 */
    const rows = (Array.isArray(c.holes) ? c.holes : []).slice(0, 60).map((h, i) => {
      if (!h || typeof h !== 'object') throw new Error(`holes[${i}] 는 {seg,from,d,w,wfrom,dia …} 모양이어야 합니다`);
      const g = rowOf(h); for (const k of ['seg', 'd', 'w']) if (g[k] !== '' && !(isFinite(+g[k]) && +g[k] >= 0)) throw new Error(`holes[${i}].${k} 가 숫자가 아닙니다`);
      g.st = g.seg === '' || g.d === '' || g.w === '' || !g.size ? 'miss' : h.unsure ? 'unsure' : 'read'; g.src = sTxt(h.src); g.ok = g.st === 'read'; return g;
    });
    const total = Math.max(rows.length, Math.round(+c.holes_total) || 0, Array.isArray(c.holes) ? 0 : Math.round(+c.holes) || 0);
    if (v.profile && v.t) { const C = calc(Object.assign({}, D, v)); if (v.w) rows.forEach((g, i) => { if (g.st !== 'miss') holeOf(rowTo(g), C, i + 1); }); }   // 계산이 안 되는 값이면 AI 에게 오류로 돌려줌
    const im = [...document.querySelectorAll('#aiLog .aiMsg.me')].pop();
    AIF = { v, st, mat: sTxt(c.mat, 30), name: sTxt(c.name, 40), qty: +c.qty > 0 ? Math.round(+c.qty) : 0, rows, total, note: sTxt(c.note, 300), imgs: im ? [...im.querySelectorAll('.aiThumbs img')].map(x => x.src) : [] };
    document.querySelectorAll('.modal.smForm').forEach(m => m.remove());
    setTimeout(() => startTool('sm'), 60);
    window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'SM_AI_FORM' });
    return { form: true, need_check: Object.keys(st).filter(k => st[k].s !== 'read').concat(rows.map((g, i) => g.ok ? '' : `holes[${i}]`).filter(Boolean), total > rows.length ? [`구멍 ${total - rows.length}개 못 채움`] : []) };
  };
  const AI_ASK = '첨부한 판금 도면을 읽고 무카 CAD 판금 전개 양식의 칸만 채워줘. 도면은 그리지 마. mucca_guide 의 "판금 도면 → 양식 채우기" 규칙대로 sheetmetal_form 을 한 번만 보내고, 어떤 값을 어디서 읽었는지와 내가 확인할 칸을 짧게 알려줘.';
  async function askAI(files) {
    const ai = window.AIREF, ta = document.getElementById('aiIn'), go = document.getElementById('bAi'); if (!ai || !ta) return log('AI 입력칸을 찾지 못했습니다', 'err');
    const side = document.getElementById('side'); if (side && matchMedia('(max-width:820px)').matches) side.classList.add('open');
    const n = await ai.add(files); if (!n) return log('사진(JPG·PNG)이나 PDF 를 고르세요', 'err');
    ta.value = AI_ASK; const A = window.__aic;
    if (A && A.state === 'on' && A.claude && !A.busy && go) { log(`판금 도면 ${n}장을 내 AI 에게 보냅니다 — 다 읽으면 양식이 다시 열립니다`, 'ok'); setTimeout(() => go.click(), 30); }
    else { log('도면과 요청을 오른쪽 AI 창에 넣었습니다 → 상단 [AI 연결] 뒤 [그리기]를 누르세요', 'ok'); if (window.__aiChat) window.__aiChat.nudge(); ta.focus(); }
  }
  const GUIDE = `판금 도면 → 양식 채우기 — 사용자가 판금 도면(사진·PDF·손그림)을 주고 전개·펼침을 원할 때
 · 순서: 첨부 이미지 보기 → {"cmd":"sheetmetal_form",...} 을 mucca_draw 로 한 번 → 사용자가 양식에서 확인하고 직접 그림. 전개 길이·공제는 계산하지 말 것(무카 CAD 가 계산). 도면에서 읽은 값으로 sheetmetal 이나 선을 바로 그리지 말 것
 · {"cmd":"sheetmetal_form","profile":"50 90 30","t":2,"r":2,"w":40,"ref":"out","mat":"SPCC","name":"브래킷","qty":1,"holes_total":2,"holes":[{"seg":1,"from":"start","d":15,"w":10,"wfrom":"front","dia":6.5,"src":"평면도 15·10"},{"seg":1,"from":"start","d":15,"w":10,"wfrom":"back","dia":6.5}],"src":{"profile":"정면도 50·30","t":"표제란 t2.0","w":"측면도 40"},"unsure":["r"],"note":"R 표기가 흐림"}
 · profile = 꺾인 옆모습(ㄱ·ㄷ·Z 모양이 보이는 뷰)을 한쪽 끝에서 다른 끝까지 '변 각도 변 …'. 각도는 꺾이는 각(편 상태 0): 직각 90, 사이각 135° 로 적혀 있으면 45, 헤밍 180. 진행 방향 왼쪽으로 꺾이면 +, 오른쪽이면 −. ㄷ자 = 30 90 60 90 30, Z자 = 25 90 40 -90 25
 · 변 길이 = 도면에 적힌 치수. ref: 치수선이 바깥 면끼리면 out, 안쪽 면끼리면 in, 두께 중심이면 mid. 바깥·안쪽이 섞여 있으면 바깥으로 바꿔 넣고 unsure 에 profile, note 에 바꾼 셈을 적기 (90° 에서 바깥 = 안쪽 + 두께, 양쪽이 꺾인 변은 + 두께×2)
 · w = 옆모습과 직각인 방향의 폭. 폭의 '앞(front)' = profile 을 읽은 뷰에서 보는 사람 쪽 끝, '뒤(back)' = 먼 쪽 끝
 · holes = 구멍을 하나씩 모두(4-Ø6.5 면 4줄). seg = 구멍이 뚫린 변 번호(profile 을 읽은 차례 1부터), d = 그 변의 시작 꼭짓점(from:"start") 또는 끝 꼭짓점(from:"end")부터 구멍 중심까지, w = 폭의 앞 끝(wfrom:"front") 또는 뒤 끝("back")부터 중심까지. 크기는 원 dia / 긴 구멍 len(전체 길이)·wid·dir("u" 전개 방향, "w" 폭 방향) / 사각 a(전개 방향)·b(폭 방향)
 · 구멍 거리는 ref 와 같은 면 기준. 치수가 다른 면에서 시작하면 바꿔 넣고(90° 에서 바깥 기준 = 안쪽 기준 + 두께) 그 구멍에 "unsure":true. 가운데 정렬·대칭 표시로 얻은 값도 unsure. 위치 치수가 없으면 그 칸을 비울 것(눈대중 금지). holes_total = 도면에 보이는 구멍 수 전체. 접시·탭 구멍은 레이저로 뚫을 지름이 적혀 있을 때만 dia, 아니면 비우고 note 에 적기
 · 앞뒤 찾기(정면도에서 profile 을 읽었을 때): 평면도(위에서 본 그림)는 1각법·3각법 모두 아래가 앞(밑에서 본 저면도면 위가 앞). 정면도 오른쪽에 있는 측면도는 3각법이면 정면도에 가까운(왼쪽) 끝이 앞, 1각법이면 먼(오른쪽) 끝이 앞. 측면도에서 profile 을 읽었으면 측면도를 보는 사람 쪽이 앞. 각법이 안 적혀 있고 좌우가 다른 구멍이면 unsure
 · 안 적힌 값은 넣지 말 것(추측·눈대중 금지, 칸을 비우면 무카가 '도면에 없음' 으로 표시). 흐리거나 애매한 값은 넣되 unsure 에. 계산으로 얻은 값도 unsure 에. k 는 도면에 적혀 있을 때만
 · 서로 다른 방향으로 여러 면이 접히는 상자형(정면·평면 양쪽에서 꺾임이 보임)이면 {"cmd":"sheetmetal_form","multi":true} 로 보내고 아직 안 된다고 알리기`;
  const hookG = () => { const g = window.LAB2D; if (g && typeof g.guide === 'string') { if (!g.guide.includes('sheetmetal_form')) g.guide += '\n\n' + GUIDE; return true; } return false; };
  if (!hookG()) { let n = 0; const t = setInterval(() => { if (hookG() || ++n > 40) clearInterval(t); }, 500); }

  /* 양식 창 */
  function openForm(T, given, ai) {
    const v = Object.assign({}, D, given || {}, ai ? ai.v : {});
    const marks = {};   // AI 가 채운 칸: {ok, el}
    const rows = ai ? ai.rows : T.rows || []; T.rows = rows;
    const box = document.createElement('div');
    box.style.cssText = 'display:grid;grid-template-columns:auto 1fr;gap:8px 10px;align-items:center;min-width:min(460px,82vw)';
    const add = (label, el, tip, key) => {
      const lb = document.createElement('label'); lb.textContent = label; if (tip) lb.title = tip; const s = ai && key && ai.st[key];
      if (!s) { box.append(lb, el); return el; }
      const wrap = document.createElement('div'), b = document.createElement(s.s === 'read' ? 'span' : 'button'); wrap.style.cssText = 'display:grid;grid-template-columns:minmax(90px,1fr) minmax(0,1.3fr);gap:8px;align-items:center'; el.style.minWidth = '0'; el.style.width = '100%';
      b.className = 'smMark ' + s.s; marks[key] = { ok: s.s === 'read', b, s }; b.dataset.k = key; if (s.s !== 'read') { b.type = 'button'; b.title = '맞으면 누르세요'; b.onclick = () => { confirmF(key); refresh(); }; }
      wrap.append(el, b); box.append(lb, wrap); paintMark(key); return el;
    };
    const paintMark = k => { const m = marks[k], s = m.s; m.b.classList.toggle('done', m.ok); m.b.textContent = m.edited ? '✓ 직접 고침' : s.s === 'read' ? '✓ ' + (s.src || '도면에서 읽음') : (m.ok ? '✓ 확인함' : s.s === 'miss' ? '도면에 없음 — 확인' : '애매함 — 확인') + (s.src ? ' · ' + s.src : ''); };
    const confirmF = (k, edited) => { const m = marks[k]; if (!m) return; m.ok = true; if (edited) m.edited = true; paintMark(k); };
    const inp = (k, mode) => { const el = document.createElement('input'); el.value = v[k]; if (mode) el.inputMode = mode; el.oninput = () => { v[k] = mode ? +el.value : el.value; confirmF(k, true); refresh(); }; return el; };
    const pf = add('옆모습', inp('profile'), '변 각도 변 … 변 (각도 + 위 · − 아래). 예: 50 90 30 -90 20', 'profile');
    pf.placeholder = '50 90 30 -90 20';
    const pick = document.createElement('button'); pick.className = 'tbtn'; pick.textContent = '도면에서 옆모습 고르기';
    const aiB = document.createElement('button'); aiB.className = 'tbtn'; aiB.id = 'smAiBtn'; aiB.textContent = 'AI로 사진·PDF에서 채우기'; aiB.title = '내 AI 가 도면을 읽어 칸만 채웁니다. 값은 직접 확인하고, 계산은 무카 CAD 가 합니다';
    const fi = document.createElement('input'); fi.type = 'file'; fi.id = 'smAiFile'; fi.accept = 'image/*,.pdf,application/pdf'; fi.multiple = true; fi.hidden = true; aiB.onclick = () => fi.click();
    fi.onchange = () => { const L = [...fi.files]; if (!L.length) return; m.remove(); askAI(L); };
    const two = document.createElement('div'); two.style.cssText = 'grid-column:2;display:flex;gap:8px;flex-wrap:wrap'; two.append(pick, aiB, fi); box.append(two);
    add('두께 t', inp('t', 'decimal'), '', 't');
    add('안쪽 R', inp('r', 'decimal'), '', 'r');
    add('K계수', inp('k', 'decimal'), '연신율 — 기본 0.43 (재질·R/t·굽힘 방식에 따라 다름). 회사 공제표가 있으면 아래에 붙여 넣기');
    add('폭 (안쪽으로 들어가는 길이)', inp('w', 'decimal'), '', 'w');
    const ref = document.createElement('select'); ref.innerHTML = Object.entries(REF_KO).map(([k, n]) => `<option value="${k}">${n}</option>`).join(''); ref.value = v.ref; ref.onchange = () => { v.ref = ref.value; confirmF('ref', true); refresh(); };
    add('옆모습 치수 기준', ref, '', 'ref');
    /* 구멍 표 */
    const hb = document.createElement('div'); hb.className = 'smHoles'; box.append(hb);
    function paintRows() {
      hb.textContent = ''; const hd = document.createElement('div'); hd.className = 'smHh'; const tt = document.createElement('b'); tt.textContent = rows.length ? `구멍 ${rows.length}개` : '구멍'; const ad = document.createElement('button'); ad.type = 'button'; ad.className = 'tbtn'; ad.id = 'smHoleAdd'; ad.textContent = '+ 구멍 추가';
      ad.onclick = () => { const z = rows[rows.length - 1]; rows.push(z ? Object.assign({}, z, { st: null, src: '', ok: true, w: '' }) : { seg: 1, from: 'start', d: '', w: '', wfrom: 'front', kind: 'c', size: '', dir: 'u', ok: true }); paintRows(); refresh(); const q = hb.querySelectorAll('.smHr'); const f = q[q.length - 1].querySelector(z ? '[data-f=w]' : '[data-f=d]'); f && f.focus(); };
      hd.append(tt, ad); hb.append(hd); if (!rows.length) return;
      const wrap = document.createElement('div'); wrap.className = 'smHw'; hb.append(wrap); const h0 = document.createElement('div'); h0.className = 'smHr smHt'; ['', '변', '거리', '', '폭 위치', '', '모양', '크기', ''].forEach(x => { const q = document.createElement('span'); q.textContent = x; h0.append(q); }); wrap.append(h0);
      rows.forEach((g, i) => {
        const R = document.createElement('div'); R.className = 'smHr'; const no = document.createElement('span'); no.textContent = 'H' + (i + 1); R.append(no); let mk;
        const ed = () => { if (g.st) { g.ok = true; g.edited = true; pm(); } refresh(); }, pm = () => { if (mk) { mk.className = 'smMark ' + (g.st === 'read' ? 'read' : g.st) + (g.ok ? ' done' : ''); mk.textContent = g.edited ? '✓ 직접 고침' : g.st === 'read' ? '✓ ' + (g.src || '도면에서 읽음') : (g.ok ? '✓ 확인함' : g.st === 'miss' ? '빈 칸을 채우세요' : '애매함 — 확인') + (g.src ? ' · ' + g.src : ''); } };
        const I = (k, l, ph) => { const e = document.createElement('input'); e.value = g[k]; e.dataset.f = k; e.setAttribute('aria-label', `H${i + 1} ${l}`); if (ph) e.placeholder = ph; if (k !== 'size') e.inputMode = 'decimal'; e.oninput = () => { g[k] = e.value.trim(); ed(); }; R.append(e); return e; };
        const O = (k, l, o) => { const e = document.createElement('select'); e.dataset.f = k; e.setAttribute('aria-label', `H${i + 1} ${l}`); for (const [a, b] of o) { const q = document.createElement('option'); q.value = a; q.textContent = b; e.append(q); } e.value = g[k]; e.onchange = () => { g[k] = e.value; if (k === 'kind') paintRows(); ed(); }; R.append(e); return e; };
        let n = 1; try { n = parse(v.profile).segs.length; } catch (_) { } const so = []; for (let q = 1; q <= Math.max(n, +g.seg || 1); q++) so.push([String(q), q + '번']); if (g.seg === '') so.unshift(['', '?']); g.seg = String(g.seg);
        O('seg', '변', so); I('d', '거리'); O('from', '거리 기준', [['start', '시작부터'], ['end', '끝부터']]); I('w', '폭 위치'); O('wfrom', '폭 기준', [['front', '앞부터'], ['back', '뒤부터']]); O('kind', '모양', Object.entries(KIND));
        const z = document.createElement('div'); z.style.cssText = 'display:flex;gap:4px;min-width:0'; const si = I('size', '크기', g.kind === 'c' ? 'Ø' : g.kind === 's' ? '길이x폭' : '전개x폭'); z.append(si); if (g.kind === 's') z.append(O('dir', '방향', [['u', '↔'], ['w', '↕']])); R.append(z);
        const x = document.createElement('button'); x.type = 'button'; x.className = 'tbtn'; x.textContent = '✕'; x.title = `H${i + 1} 빼기`; x.onclick = () => { rows.splice(i, 1); paintRows(); refresh(); }; R.append(x);
        if (g.st) { mk = document.createElement(g.st === 'unsure' ? 'button' : 'span'); if (g.st === 'unsure') { mk.type = 'button'; mk.title = '맞으면 누르세요'; mk.onclick = () => { g.ok = true; pm(); refresh(); }; } mk.dataset.h = i; mk.style.gridColumn = '2/-1'; pm(); R.append(mk); }
        wrap.append(R);
      });
    }
    const pv = document.createElement('div'); pv.className = 'smPv'; box.append(pv);
    /* 미리보기: 옆모습(변 번호·시작) + 전개도 */
    function preview(C) {
      const pts = [[0, 0]]; let a = 0; C.segs.forEach((L, i) => { const p = pts[pts.length - 1], q = a * Math.PI / 180; pts.push([p[0] + L * Math.cos(q), p[1] + L * Math.sin(q)]); if (C.bends[i]) a += C.bends[i].dir * C.bends[i].ang; });
      const N = 'vector-effect="non-scaling-stroke"', fr = (x0, y0, x1, y1, g, l) => { const W = Math.max(x1 - x0, 1), H = Math.max(y1 - y0, 1), m = Math.max(W, H) * 0.12, fs = Math.max(W, H) * 0.055; return `<svg viewBox="${x0 - m} ${-y1 - m} ${W + 2 * m} ${H + 2 * m}" role="img" aria-label="${l}">${g(fs)}</svg>`; };
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), T1 = (x, y, s, fs, c) => `<text x="${x}" y="${-y + fs * 0.35}" font-size="${fs}" fill="${c}" text-anchor="middle">${s}</text>`;
      const A = fr(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), fs => `<polyline points="${pts.map(p => p[0] + ',' + -p[1]).join(' ')}" fill="none" stroke="#f2f4f7" stroke-width="2" ${N}/><circle cx="0" cy="0" r="${fs * 0.35}" fill="#5bd68a"/>` + C.segs.map((_, i) => { const p = pts[i], q = pts[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return T1((p[0] + q[0]) / 2 - (q[1] - p[1]) / L * fs, (p[1] + q[1]) / 2 + (q[0] - p[0]) / L * fs, (i + 1) + '번', fs, '#ffd166'); }).join(''), '옆모습');
      const W = C.w || 1, B = fr(0, 0, C.flat, W, fs => `<rect x="0" y="${-W}" width="${C.flat}" height="${W}" fill="none" stroke="#f2f4f7" stroke-width="1.5" ${N}/>` + C.bends.map(b => `<path d="M${b.x} 0V${-W}" stroke="#2fd3e6" stroke-width="1.5" stroke-dasharray="6 4" ${N}/>`).join('') + C.holes.map(h => `<rect x="${h.x - h.a / 2}" y="${-h.y - h.b / 2}" width="${h.a}" height="${h.b}" rx="${h.kind === 'r' ? 0 : Math.min(h.a, h.b) / 2}" fill="none" stroke="#f2f4f7" stroke-width="1.5" ${N}/>` + T1(h.x + h.a / 2 + fs * 0.7, h.y + h.b / 2 + fs * 0.3, 'H' + h.no, fs * 0.8, '#ffd166')).join('') + `<circle cx="0" cy="0" r="${fs * 0.35}" fill="#5bd68a"/>` + T1(C.flat / 2, -fs * 0.9, '앞 (옆모습을 보는 쪽)', fs * 0.8, '#9aa4b5') + T1(C.flat / 2, W + fs * 0.9, '뒤', fs * 0.8, '#9aa4b5'), '전개도');
      pv.innerHTML = `<figure>${A}<figcaption>옆모습 · 초록 점이 시작</figcaption></figure><figure>${B}<figcaption>전개도 ${f2(C.flat)} × ${f2(C.w)}</figcaption></figure>`;
    }
    const det = document.createElement('details'); det.style.gridColumn = '1/-1';
    const sm = document.createElement('summary'); sm.textContent = '회사 공제표 (선택 · 이 브라우저에만 저장)'; sm.style.cursor = 'pointer'; sm.style.fontSize = '12px';
    const ta = document.createElement('textarea'); ta.rows = 4; ta.style.cssText = 'width:100%;margin-top:6px;font:12px monospace'; ta.placeholder = '줄마다: 두께 R 각도 공제값  (예: 2 2 90 3.8)'; ta.value = loadTable();
    if (ta.value.trim()) det.open = true;
    ta.oninput = () => { saveTable(ta.value); refresh(); };
    det.append(sm, ta); box.append(det);
    const info = document.createElement('div'); info.style.cssText = 'grid-column:1/-1;font-size:12px;line-height:1.6;white-space:pre-wrap;opacity:.9';
    const err = document.createElement('div'); err.style.cssText = 'grid-column:1/-1;font-size:12px;color:var(--danger,#d14)';
    box.append(info, err);
    const ok = document.createElement('button'); ok.className = 'tbtn primary'; ok.textContent = '전개도 그리기';
    let C = null;
    if (ai) {
      const head = document.createElement('div'); head.className = 'smAi'; const p = document.createElement('p'); p.textContent = 'AI 가 도면에서 읽은 값입니다. 도면과 견주어 보고, 노란 칸은 눌러서 확인하거나 고치세요.'; head.append(p);
      for (const u of ai.imgs) { const i = document.createElement('img'); i.src = u; i.alt = '읽은 도면'; i.title = '누르면 크게·작게'; i.onclick = () => i.classList.toggle('big'); head.append(i); }
      const ex = [ai.mat && '재질 ' + ai.mat, ai.name && '부품명 ' + ai.name, ai.qty && '수량 ' + ai.qty].filter(Boolean).join(' · '); const line = (t, c) => { const d = document.createElement('div'); d.textContent = t; if (c) d.style.color = c; head.append(d); };
      if (ex) line(ex + ' (가공용 DXF 창으로 넘어감)'); if (ai.note) line('AI 메모: ' + ai.note); if (ai.total > ai.rows.length) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'smMark miss'; b.id = 'smHoleMiss'; b.textContent = `도면에 구멍 ${ai.total}개, 위치를 읽은 것은 ${ai.rows.length}개 — 아래에 추가하거나, 없이 그리려면 누르세요`; marks.holes = { ok: false, b, s: {} }; b.onclick = () => { marks.holes.ok = marks.holes.skip = true; b.classList.add('done'); b.textContent = '✓ 확인함 — 있는 구멍만 그립니다'; refresh(); }; head.append(b);
      }
      box.prepend(head);
    }
    function refresh() {
      const mh = marks.holes; if (mh && !mh.skip) { mh.ok = rows.length >= ai.total; mh.b.classList.toggle('done', mh.ok); }
      try { C = calc(v); pv.hidden = !(C.w > 0); if (C.w > 0) { try { preview(C); } catch (_) { } } if (rows.length && C.w > 0) { const q = holesOf(rows.map(rowTo), C); C.holes = q.H; C.warn.push(...q.warn); preview(C); }
        err.textContent = C.warn.join('\n'); err.style.color = C.warn.length ? '#d9a300' : '';
        info.textContent = `전개 길이 ${f2(C.flat)} mm (변 합 ${f2(C.sumSegs)} − 공제 합 ${f2(C.sumSegs - C.flat)})\n` + C.bends.map(b => `${b.no}. ${b.dir < 0 ? '아래' : '위'} ${f2(b.ang)}° · 공제 ${r3(b.BD)}${b.src === '공제표' ? ' (공제표)' : ''} · 절곡선 ${r3(b.x)}`).join('\n');
        const left = Object.keys(marks).filter(k => !marks[k].ok).concat(rows.filter(g => g.st && !g.ok)); ok.textContent = left.length ? `확인할 칸 ${left.length}개 남음` : '전개도 그리기';
        ok.disabled = !(+v.w > 0) || left.length > 0; if (!(+v.w > 0)) { err.style.color = ''; err.textContent = '폭을 넣으세요'; }
      } catch (e) { C = null; info.textContent = ''; err.style.color = ''; err.textContent = ai && (!v.profile || !(+v.t > 0)) ? '빈 칸을 채우세요 (도면에서 읽지 못한 값)' : e.message || String(e); ok.disabled = true; ok.textContent = ai ? '빈 칸을 채우세요' : '전개도 그리기'; }
    }
    const m = modal(ai ? '판금 전개 — AI 가 읽은 값 확인' : '판금 전개 (K계수 · 렌텍용 CUT/BEND)', [box], [ok]); m.classList.add('smForm');
    const host = m.parentNode, obs = new MutationObserver(() => { if (!m.isConnected) { obs.disconnect(); if (T && T.stage === 'form' && tool === T) endTool(); } });
    obs.observe(host, { childList: true });
    pick.onclick = () => { Object.assign(D, v); save(); T.stage = 'pick'; m.remove(); sel.clear(); T.selecting = true; T.prompt = '전개할 옆모습(꺾인 선·폴리선)을 고른 뒤 Enter:'; setPrompt(T.prompt); dirty = true; };
    ok.onclick = () => {
      if (!C) return; Object.assign(D, v); D.w = +v.w; save(); T.C = C; if (ai && window.MUCCACUT) { const Q = MUCCACUT.D; if (ai.mat) Q.mat = ai.mat; if (ai.name) Q.name = ai.name; if (ai.qty) Q.qty = ai.qty; }
      if (window.MUCCACUT) { MUCCACUT.D.t = +v.t; MUCCACUT.D.r = +v.r; } T.stage = 'place'; m.remove();
      T.wantsPoint = true; T.prompt = `전개도(${f2(C.flat)} × ${f2(+v.w)})를 놓을 위치(왼쪽 아래) 지정:`; setPrompt(T.prompt); dirty = true;
    };
    pf.onchange = () => paintRows(); paintRows(); refresh(); setTimeout(() => { try { pf.focus(); } catch (_) { } });
    return m;
  }
  TOOLS.sm = function () {
    const T = { name: 'sm', stage: 'form', prompt: '판금 전개 — 양식 창에 값을 넣으세요', wantsPoint: false, C: null,
      afterSelect() {
        let got = null; try { got = fromEntities([...sel].map(byId)); } catch (e) { log('판금 전개: ' + e.message, 'err'); }
        sel.clear(); T.stage = 'form'; T.prompt = '판금 전개 — 양식 창에 값을 넣으세요'; T.wantsPoint = false; setPrompt(T.prompt);
        if (got) log(`옆모습: ${got.profile} (변·각도 — 각도 + 위 · − 아래)`, 'ok');
        openForm(T, got ? { profile: got.profile } : null);
      },
      onPoint(p) { if (T.stage !== 'place' || !T.C) return; draw(Object.assign({}, T.C), p); endTool(); },
      onEnter() { endTool(); }
    };
    let pre = null;
    const ents = [...sel].map(byId).filter(e => e && (e.type === 'line' || e.type === 'polyline'));
    if (ents.length) { try { pre = fromEntities(ents); sel.clear(); log(`옆모습: ${pre.profile}`, 'ok'); } catch (_) { } }
    const ai = AIF; AIF = null;
    setTimeout(() => { if (tool === T) openForm(T, pre && !ai ? { profile: pre.profile } : null, ai); });
    return T;
  };
  try {
    Object.assign(ALIAS, { SM: 'sm', SHEETMETAL: 'sm', UNFOLD: 'sm', FLATPATTERN: 'sm' });
    Object.assign(CMD_KO, { sm: '판금 전개' });
    if (typeof CMD_WORD === 'object') Object.assign(CMD_WORD, { sm: ['SM', '판금전개'] });
    Object.assign(KO_CMD, { 판금전개: 'sm', 판금: 'sm', 전개: 'sm', 전개도: 'sm', 판금전개도: 'sm', 연신율: 'sm', 절곡전개: 'sm', 벤딩전개: 'sm' });
  } catch (e) { console.warn('sm hook', e); }
  const css = document.createElement('style'); css.textContent = `.smMark{font:12px/1.35 inherit;text-align:left;padding:4px 7px;border-radius:5px;border:1px solid transparent;background:none;color:#5bd68a;overflow-wrap:anywhere}button.smMark{cursor:pointer;color:#ffd166;border-color:#d9a300;background:rgba(217,163,0,.12)}button.smMark.done{color:#5bd68a;border-color:transparent;background:none}.smHoles,.smPv{grid-column:1/-1;min-width:0}.smHh{display:flex;gap:10px;align-items:center;font-size:12px}.smHw{overflow-x:auto;margin-top:6px}.smHr{display:grid;grid-template-columns:30px 62px 62px 88px 62px 78px 78px minmax(110px,1fr) 34px;gap:5px;align-items:center;min-width:650px;margin-bottom:5px;font-size:12px}.smHr input,.smHr select{width:100%;min-width:0}.smHt{color:var(--ink-dim,#9aa4b5);margin-bottom:2px}.smPv{display:grid;grid-template-columns:1fr 2fr;gap:8px}.smPv[hidden]{display:none}.smPv figure{margin:0}.smPv svg{width:100%;height:170px;background:#0b0d11;border:1px solid var(--line,#2a303a);border-radius:6px}.smPv figcaption{font-size:11px;color:var(--ink-dim,#9aa4b5)}.smAi{grid-column:1/-1;font-size:12px;line-height:1.55}.smAi p{margin:0 0 6px}.smAi img{max-width:100%;max-height:200px;background:#fff;border-radius:5px;cursor:zoom-in;margin:0 6px 6px 0}.smAi img.big{max-height:none;width:100%;cursor:zoom-out}`; document.head.appendChild(css);
  window.MUCCASM = { holesOf, askAI, GUIDE, calc, parse, parseTable, fromEntities, plan, draw, open: g => { startTool('sm'); }, D };
})();
