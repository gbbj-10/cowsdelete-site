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
    return { segs: P.segs, bends, t, r: R, k: K, ref, w: +S.w || 0, flat, sumSegs: sum, warn, profile: fmtProfile(P.segs, P.bends) };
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
      c.push({ cmd: 'text', at: [x, y0 + W + th * 0.8], text: `${b.no} ${b.dir < 0 ? '아래' : '위'} ${f2(b.ang)}°`, h: th, align: 'center' });
    }
    xs.push(x0 + L);
    for (let i = 0; i + 1 < xs.length; i++) c.push({ cmd: 'dim_linear', p1: [xs[i], y0 + W], p2: [xs[i + 1], y0 + W], at: [(xs[i] + xs[i + 1]) / 2, y0 + W + th * 4], dir: 'h' });
    c.push({ cmd: 'dim_linear', p1: [x0, y0], p2: [x0 + L, y0], at: [x0 + L / 2, y0 - th * 3.5], dir: 'h' });
    c.push({ cmd: 'dim_linear', p1: [x0 + L, y0], p2: [x0 + L, y0 + W], at: [x0 + L + th * 3.5, y0 + W / 2], dir: 'v' });
    const lines = [`전개 ${f2(L)} × ${f2(W)}  ·  t${f2(C.t)} · 안쪽 R${f2(C.r)} · K ${f2(C.k)} · ${REF_KO[C.ref]} 기준  ·  옆모습 ${C.profile}`];
    for (const b of C.bends) lines.push(`${b.no}: ${b.dir < 0 ? '아래' : '위'} ${f2(b.ang)}° · BA ${r3(b.BA)} · 공제 ${r3(b.BD)}${b.src === '공제표' ? ' (공제표)' : ''} · 왼쪽 끝에서 ${r3(b.x)}`);
    lines.forEach((s, i) => c.push({ cmd: 'text', at: [x0, y0 - th * (7 + i * 1.7)], text: s, h: th * (i ? 0.8 : 0.9) }));
    return c;
  }
  function draw(spec, at) {
    const C = spec && spec.flat != null && spec.bends ? spec : calc(spec);
    const p = Array.isArray(at) ? at : at ? [at.x, at.y] : [0, 0];
    const r = commit(plan(C, p), `판금 전개: 길이 ${f2(C.flat)} · 꺾임 ${C.bends.length}곳 (K ${f2(C.k)}${C.bends.some(b => b.src === '공제표') ? ' · 공제표' : ''}) — CUT=외형 · BEND=절곡선`);
    if (r.ok) { for (const w of C.warn) log('판금 전개: ' + w, 'err'); window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'SM_OK' }); }
    return Object.assign({ ok: r.ok }, C);
  }

  /* AI·배치용 명령 */
  COMMANDS.sheetmetal = function (c, ctx) {
    const C = calc({ profile: c.profile, segs: c.segs, bends: c.bends, t: c.t ?? D.t, r: c.r ?? D.r, k: c.k ?? D.k, w: c.w ?? D.w, ref: c.ref || D.ref, table: c.table });
    const ids = [];
    for (const x of plan(C, c.at ? (Array.isArray(c.at) ? c.at : [c.at.x, c.at.y]) : [0, 0])) {
      const r = COMMANDS[x.cmd](x, ctx); if (r && r.id) ids.push(r.id);
    }
    return { ids, flat: r3(C.flat), w: C.w, bends: C.bends.map(b => ({ no: b.no, dir: b.dir < 0 ? '아래' : '위', ang: b.ang, x: r3(b.x), BA: r3(b.BA), BD: r3(b.BD), src: b.src })), warn: C.warn };
  };

  /* ---------- 3단계(12-25): AI 가 사진·PDF·손그림을 읽어 양식 칸만 채움 → 사람이 확인 → 계산·작도는 무카 CAD ---------- */
  let AIF = null;   // AI 가 채운 값 (양식 창이 열릴 때 한 번 씀)
  const AI_F = { profile: '옆모습', t: '두께', r: '안쪽 R', w: '폭', ref: '치수 기준' };
  const sTxt = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n || 60);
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
    if (v.profile && v.t) calc(Object.assign({}, D, v));   // 계산이 안 되는 값이면 AI 에게 오류로 돌려줌
    const im = [...document.querySelectorAll('#aiLog .aiMsg.me')].pop();
    AIF = { v, st, mat: sTxt(c.mat, 30), name: sTxt(c.name, 40), qty: +c.qty > 0 ? Math.round(+c.qty) : 0, holes: Math.max(0, Math.round(+c.holes) || 0), note: sTxt(c.note, 300), imgs: im ? [...im.querySelectorAll('.aiThumbs img')].map(x => x.src) : [] };
    document.querySelectorAll('.modal.smForm').forEach(m => m.remove());
    setTimeout(() => startTool('sm'), 60);
    window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'SM_AI_FORM' });
    return { form: true, need_check: Object.keys(st).filter(k => st[k].s !== 'read') };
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
 · {"cmd":"sheetmetal_form","profile":"50 90 30","t":2,"r":2,"w":40,"ref":"out","mat":"SPCC","name":"브래킷","qty":1,"holes":2,"src":{"profile":"정면도 50·30","t":"표제란 t2.0","w":"측면도 40"},"unsure":["r"],"note":"R 표기가 흐림"}
 · profile = 꺾인 옆모습(ㄱ·ㄷ·Z 모양이 보이는 뷰)을 한쪽 끝에서 다른 끝까지 '변 각도 변 …'. 각도는 꺾이는 각(편 상태 0): 직각 90, 사이각 135° 로 적혀 있으면 45, 헤밍 180. 진행 방향 왼쪽으로 꺾이면 +, 오른쪽이면 −. ㄷ자 = 30 90 60 90 30, Z자 = 25 90 40 -90 25
 · 변 길이 = 도면에 적힌 치수. ref: 치수선이 바깥 면끼리면 out, 안쪽 면끼리면 in, 두께 중심이면 mid. 바깥·안쪽이 섞여 있으면 바깥으로 바꿔 넣고 unsure 에 profile, note 에 바꾼 셈을 적기 (90° 에서 바깥 = 안쪽 + 두께, 양쪽이 꺾인 변은 + 두께×2)
 · w = 옆모습과 직각인 방향의 폭. holes = 도면에 보이는 구멍 수(아직 전개도에 그려지지 않아 사용자에게 알리는 용도)
 · 안 적힌 값은 넣지 말 것(추측·눈대중 금지, 칸을 비우면 무카가 '도면에 없음' 으로 표시). 흐리거나 애매한 값은 넣되 unsure 에. 계산으로 얻은 값도 unsure 에. k 는 도면에 적혀 있을 때만
 · 서로 다른 방향으로 여러 면이 접히는 상자형(정면·평면 양쪽에서 꺾임이 보임)이면 {"cmd":"sheetmetal_form","multi":true} 로 보내고 아직 안 된다고 알리기`;
  const hookG = () => { const g = window.LAB2D; if (g && typeof g.guide === 'string') { if (!g.guide.includes('sheetmetal_form')) g.guide += '\n\n' + GUIDE; return true; } return false; };
  if (!hookG()) { let n = 0; const t = setInterval(() => { if (hookG() || ++n > 40) clearInterval(t); }, 500); }

  /* 양식 창 */
  function openForm(T, given, ai) {
    const v = Object.assign({}, D, given || {}, ai ? ai.v : {});
    const marks = {};   // AI 가 채운 칸: {ok, el}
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
      if (ex) line(ex + ' (가공용 DXF 창으로 넘어감)'); if (ai.note) line('AI 메모: ' + ai.note); if (ai.holes) line(`도면에 구멍 ${ai.holes}개 — 전개도에는 아직 그려지지 않으니 그린 뒤 직접 넣으세요`, '#d9a300');
      box.prepend(head);
    }
    function refresh() {
      try { C = calc(v); err.textContent = C.warn.join('\n'); err.style.color = C.warn.length ? '#d9a300' : '';
        info.textContent = `전개 길이 ${f2(C.flat)} mm (변 합 ${f2(C.sumSegs)} − 공제 합 ${f2(C.sumSegs - C.flat)})\n` + C.bends.map(b => `${b.no}. ${b.dir < 0 ? '아래' : '위'} ${f2(b.ang)}° · 공제 ${r3(b.BD)}${b.src === '공제표' ? ' (공제표)' : ''} · 절곡선 ${r3(b.x)}`).join('\n');
        const left = Object.keys(marks).filter(k => !marks[k].ok); ok.textContent = left.length ? `확인할 칸 ${left.length}개 남음` : '전개도 그리기';
        ok.disabled = !(+v.w > 0) || left.length > 0; if (!(+v.w > 0)) { err.style.color = ''; err.textContent = '폭을 넣으세요'; }
      } catch (e) { C = null; info.textContent = ''; err.style.color = ''; err.textContent = ai && (!v.profile || !(+v.t > 0)) ? '빈 칸을 채우세요 (도면에서 읽지 못한 값)' : e.message || String(e); ok.disabled = true; if (ai) ok.textContent = '빈 칸을 채우세요'; }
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
    refresh(); setTimeout(() => { try { pf.focus(); } catch (_) { } });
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
  const css = document.createElement('style'); css.textContent = `.smMark{font:12px/1.35 inherit;text-align:left;padding:4px 7px;border-radius:5px;border:1px solid transparent;background:none;color:#5bd68a;overflow-wrap:anywhere}button.smMark{cursor:pointer;color:#ffd166;border-color:#d9a300;background:rgba(217,163,0,.12)}button.smMark.done{color:#5bd68a;border-color:transparent;background:none}.smAi{grid-column:1/-1;font-size:12px;line-height:1.55}.smAi p{margin:0 0 6px}.smAi img{max-width:100%;max-height:200px;background:#fff;border-radius:5px;cursor:zoom-in;margin:0 6px 6px 0}.smAi img.big{max-height:none;width:100%;cursor:zoom-out}`; document.head.appendChild(css);
  window.MUCCASM = { askAI, GUIDE, calc, parse, parseTable, fromEntities, plan, draw, open: g => { startTool('sm'); }, D };
})();
