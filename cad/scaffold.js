/* 무카 CAD — 강관비계 자동 작도 (2026-12-11, 요청 게시판 「강관비계(Ø48.6) … AI 생성 카테고리 요청」 · 조미료님 "본서버에 올리고 버그를 찾아나가자")
   입력: 전체 연장 L · 비계 높이 H · 기둥 간격(띠장 방향) · 띠장 간격(높이 방향) · 쌍줄/단줄 · 비계 폭(장선 방향) · 벽 이격 · 발판 단 · 안전난간
   그림: 입면도(정면) · 평면도 · 측면도(단면) · 자재 물량표 — 도면층 '비계-…' 로 나눔
   기준(참고): 산업안전보건기준에 관한 규칙 제60조(강관비계 구조 — 기둥 간격 띠장 방향 1.85m·장선 방향 1.5m 이하, 띠장 간격 2.0m 이하,
              맨 위에서 31m 아래 부분 기둥은 2본) · 제59조(벽이음 수직·수평 5m 이하) · 제56조(작업발판 폭 40cm 이상) · 제13조(안전난간 상부 90cm 이상)
   물량은 초안(이음 겹침·할증·현장 조건 반영 전). 가새 간격 10m 는 예시.
   명령: 비계 · 강관비계 · SCAFFOLD   · AI: {"cmd":"part_form","id":"scaffold","values":{"L":30000,"H":10000}}
   기록: SCAF_OPEN · SCAF_DRAW · SCAF_FAIL_<원인> (입력 한도는 SCAF_FAIL_RANGE_<L|H|SPAN|LIFT|W|GAP>_<MIN|MAX|NAN>, 12-14) */
(function () {
  'use strict';
  if (!window.PARTFORMS || typeof runBatch !== 'function') return;
  const evt = c => { try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: String(c).slice(0, 40) }); } catch (_) { } };
  const r1 = x => Math.round(x * 10) / 10;
  const mm = x => Math.round(x).toLocaleString('ko-KR');
  const m1 = x => (Math.round(x / 100) / 10).toLocaleString('ko-KR');   // mm → m (소수 1자리)
  const OD = 48.6, PIPE = 6000;
  const LY = {
    post: ['비계-기둥', 7], ledger: ['비계-띠장', 3], transom: ['비계-장선', 4], brace: ['비계-가새', 6],
    plank: ['비계-발판', 2], rail: ['비계-난간', 1], tie: ['비계-벽이음', 5], wall: ['비계-벽체', 8]
  };

  /* ---------- 계산 (그림·물량표·AI 답이 모두 이것 하나를 씀) ---------- */
  function calc(v) {
    const L = +v.L, H = +v.H, dbl = v.type !== 'single', W = dbl ? +v.W : 0, gap = +v.gap, rail = !!v.rail;
    const nb = Math.max(1, Math.ceil(L / +v.span - 1e-9)), bay = L / nb;
    const nl = Math.max(1, Math.ceil(H / +v.lift - 1e-9)), lh = H / nl;
    const rows = dbl ? 2 : 1, xs = Array.from({ length: nb + 1 }, (_, i) => i * bay), ys = Array.from({ length: nl }, (_, k) => (k + 1) * lh);
    const Hp = H + (rail ? 1000 : 0);
    const plat = v.deck === 'top' ? [nl - 1] : ys.map((_, k) => k);
    /* 벽이음: 수평·수직 5m 이하 — 기둥·띠장 교점 중에서 고름 */
    const sx = Math.max(1, Math.floor(5000 / bay + 1e-9)), sz = Math.max(1, Math.floor(5000 / lh + 1e-9));
    const tx = []; for (let i = 0; i <= nb; i += sx) tx.push(i); if (tx[tx.length - 1] !== nb) tx.push(nb);
    const tz = []; for (let k = sz - 1; k < nl; k += sz) tz.push(k); if (!tz.length || tz[tz.length - 1] !== nl - 1) tz.push(nl - 1);
    /* 가새: 10m 마다 기둥에서 시작해 45° 로 올라감(위·끝에서 자름) */
    const sb = Math.max(1, Math.round(10000 / bay)), braces = [];
    for (let i = 0; i < nb; i += sb) { const x0 = xs[i], run = Math.min(H, L - x0); if (run > bay * 0.5) braces.push({ x0, x1: x0 + run, y1: run }); }
    /* 물량 */
    const nPost = (nb + 1) * rows, joins = len => Math.max(0, Math.ceil(len / PIPE - 1e-9) - 1);
    const lenPost = nPost * Hp, lenLedger = L * rows * nl;
    const nTr = (nb + 1) * nl, trLen = dbl ? W + 300 : gap + 300, lenTr = nTr * trLen;
    const lenBr = braces.reduce((s, b) => s + Math.hypot(b.x1 - b.x0, b.y1), 0);
    const lenRail = rail ? 2 * L : 0;
    const across = dbl ? Math.max(1, Math.floor(W / 400 + 1e-9)) : 1;
    const q = {
      nb, bay, nl, lh, rows, Hp, nPost, lenPost, lenLedger, nTr, trLen, lenTr, lenBr, nBr: braces.length, lenRail,
      total: lenPost + lenLedger + lenTr + lenBr + lenRail,
      clampR: (nb + 1) * rows * nl + nTr * 2 + (rail ? (nb + 1) * 2 : 0),
      clampS: braces.reduce((s, b) => s + Math.floor((b.x1 - b.x0) / bay + 1e-9) + 1, 0),
      pins: nPost * joins(Hp) + rows * nl * joins(L) + (rail ? 2 * joins(L) : 0),
      base: nPost, planks: across * nb * plat.length, across, toe: rail ? L : 0, ties: tx.length * tz.length
    };
    q.pipes6 = Math.ceil(q.total / PIPE);
    const warn = [];
    if (H > 31000) warn.push(`높이 ${m1(H)}m — 맨 위에서 31m 아래 부분(지상 ${m1(H - 31000)}m 까지) 기둥은 강관 2본으로 묶어야 합니다(이 초안은 1본으로 그림)`);
    if (dbl && W < 600) warn.push('비계 폭이 좁습니다(발판 400 1장도 빠듯)');
    if (!dbl && gap < 450) warn.push('단줄은 기둥과 벽 사이에 발판을 놓으므로 벽 이격을 450 이상으로 하세요(작업발판 폭 40cm 이상)');
    return { L, H, dbl, W, gap, rail, xs, ys, plat, tx, tz, braces, q, warn };
  }

  /* ---------- 그리기 ---------- */
  function draw(v, at) {
    const C = calc(v), { L, H, dbl, W, gap, rail, xs, ys, plat, tx, tz, braces, q } = C, [ox, oy] = at, c = [];
    const P = (x, y) => [r1(ox + x), r1(oy + y)];
    const ln = (a, b, ly) => c.push({ cmd: 'line', from: a, to: b, layer: ly });
    const rect = (a, b, ly) => c.push({ cmd: 'rect', from: a, to: b, layer: ly });
    const circ = (p, r, ly) => c.push({ cmd: 'circle', center: p, r, layer: ly });
    const text = (p, s, h, ly) => c.push({ cmd: 'text', at: p, text: s, h, layer: ly || '문자' });
    const dim = (p1, p2, a, dir, t) => { const d = { cmd: 'dim_linear', p1, p2, at: a, dir }; if (t) d.text = t; c.push(d); };
    for (const k in LY) c.push({ cmd: 'layer', name: LY[k][0], color: LY[k][1] });
    const L_ = k => LY[k][0], TH = 250, big = 350;
    if (v.dimscale && (doc.dimScale || 1) < 20) c.push({ cmd: 'dim_scale', value: 50 });

    /* 1) 입면도 (정면, 띠장 방향) — 원점 = 왼쪽 아래 기둥 밑 */
    ln(P(-600, 0), P(L + 600, 0), '외형선');
    for (const x of xs) { ln(P(x, 0), P(x, q.Hp), L_('post')); rect(P(x - 75, -40), P(x + 75, 0), L_('post')); }
    for (const y of ys) ln(P(0, y), P(L, y), L_('ledger'));
    for (const k of plat) rect(P(0, ys[k]), P(L, ys[k] + 50), L_('plank'));
    if (rail) { const yt = ys[ys.length - 1]; ln(P(0, yt + 450), P(L, yt + 450), L_('rail')); ln(P(0, yt + 900), P(L, yt + 900), L_('rail')); rect(P(0, yt + 50), P(L, yt + 150), L_('rail')); }
    for (const b of braces) ln(P(b.x0, 0), P(b.x1, b.y1), L_('brace'));
    for (const i of tx) for (const k of tz) circ(P(xs[i], ys[k]), 90, L_('tie'));
    dim(P(0, 0), P(L, 0), P(L / 2, -1100), 'h');
    dim(P(0, 0), P(xs[1], 0), P(xs[1] / 2, -550), 'h');
    dim(P(0, 0), P(0, H), P(-900, H / 2), 'v');
    dim(P(L, 0), P(L, ys[0]), P(L + 650, ys[0] / 2), 'v');
    if (rail) dim(P(L, ys[ys.length - 1]), P(L, ys[ys.length - 1] + 900), P(L + 650, ys[ys.length - 1] + 450), 'v');
    text(P(0, q.Hp + 700), '강관비계 입면도 (정면)', big);
    text(P(0, q.Hp + 300), `${dbl ? '쌍줄' : '단줄'} · 연장 ${mm(L)} × 높이 ${mm(H)} · 기둥 간격 ${mm(q.bay)} (${q.nb}칸) · 띠장 간격 ${mm(q.lh)} (${q.nl}단)`, TH * 0.8);

    /* 2) 평면도 — 입면도 아래 */
    const Yp = -(2600 + (dbl ? W : 0) + gap + 600), rowY = dbl ? [0, W] : [0], wallY = (dbl ? W : 0) + gap;
    for (const ry of rowY) ln(P(0, Yp + ry), P(L, Yp + ry), L_('ledger'));
    for (const x of xs) for (const ry of rowY) { circ(P(x, Yp + ry), OD / 2, L_('post')); rect(P(x - 75, Yp + ry - 75), P(x + 75, Yp + ry + 75), L_('post')); }
    for (const x of xs) ln(P(x, Yp - 150), P(x, dbl ? Yp + W + 150 : Yp + wallY), L_('transom'));
    if (dbl) { const pw = 400, y0 = (W - q.across * pw) / 2; for (let j = 0; j < q.across; j++) rect(P(0, Yp + y0 + j * pw), P(L, Yp + y0 + (j + 1) * pw), L_('plank')); }
    else if (gap > 100) rect(P(0, Yp + 50), P(L, Yp + Math.min(gap - 50, 450)), L_('plank'));
    ln(P(-600, Yp + wallY), P(L + 600, Yp + wallY), L_('wall')); ln(P(-600, Yp + wallY + 200), P(L + 600, Yp + wallY + 200), L_('wall'));
    text(P(L + 700, Yp + wallY + 30), '벽체', TH * 0.8);
    for (const i of tx) ln(P(xs[i], Yp + (dbl ? W : 0)), P(xs[i], Yp + wallY), L_('tie'));
    dim(P(0, Yp), P(L, Yp), P(L / 2, Yp - 900), 'h');
    if (dbl) dim(P(L, Yp), P(L, Yp + W), P(L + 650, Yp + W / 2), 'v');
    dim(P(L, Yp + (dbl ? W : 0)), P(L, Yp + wallY), P(L + 1300, Yp + (dbl ? W : 0) + gap / 2), 'v');
    text(P(0, Yp + wallY + 700), '강관비계 평면도', big);

    /* 3) 측면도 (단면, 장선 방향) — 입면도 오른쪽 */
    const Xs = L + 3200, posts = dbl ? [0, W] : [0], wx = (dbl ? W : 0) + gap;
    ln(P(Xs - 600, 0), P(Xs + wx + 800, 0), '외형선');
    for (const px of posts) { ln(P(Xs + px, 0), P(Xs + px, q.Hp - (px > 0 ? (rail ? 1000 : 0) : 0)), L_('post')); rect(P(Xs + px - 75, -40), P(Xs + px + 75, 0), L_('post')); }
    ln(P(Xs + wx, 0), P(Xs + wx, q.Hp + 400), L_('wall')); ln(P(Xs + wx + 200, 0), P(Xs + wx + 200, q.Hp + 400), L_('wall'));
    ys.forEach((y, k) => {
      ln(P(Xs - 150, y), P(Xs + (dbl ? W + 150 : wx), y), L_('transom'));
      for (const px of posts) circ(P(Xs + px, y + OD / 2), OD / 2, L_('ledger'));
      if (plat.includes(k)) rect(P(Xs, y + OD), P(Xs + (dbl ? W : Math.max(100, gap - 50)), y + OD + 50), L_('plank'));
    });
    for (const k of tz) ln(P(Xs + (dbl ? W : 0), ys[k] - 120), P(Xs + wx, ys[k] - 120), L_('tie'));
    if (rail) { const yt = ys[ys.length - 1]; circ(P(Xs - OD / 2, yt + 450), OD / 2, L_('rail')); circ(P(Xs - OD / 2, yt + 900), OD / 2, L_('rail')); rect(P(Xs - 25, yt + OD + 50), P(Xs, yt + OD + 150), L_('rail')); }
    if (dbl) dim(P(Xs, 0), P(Xs + W, 0), P(Xs + W / 2, -550), 'h');
    dim(P(Xs + (dbl ? W : 0), 0), P(Xs + wx, 0), P(Xs + (dbl ? W : 0) + gap / 2, -1100), 'h');
    dim(P(Xs + wx + 200, 0), P(Xs + wx + 200, H), P(Xs + wx + 1000, H / 2), 'v');
    text(P(Xs - 600, q.Hp + 700), '강관비계 측면도 (단면)', big);

    /* 4) 자재 물량표 — 평면도 오른쪽 */
    const rows = [
      ['강관비계 자재 물량 (초안)', null, null, null],
      ['품명', '규격', '수량', '비고'],
      ['비계기둥', `강관 Ø48.6×2.3`, `${q.nPost}본 · ${m1(q.lenPost)}m`, `1본 ${mm(q.Hp)}${rail ? ' (난간 1,000 포함)' : ''}`],
      ['띠장', `강관 Ø48.6×2.3`, `${m1(q.lenLedger)}m`, `${q.nl}단 × ${q.rows}줄 × ${mm(L)}`],
      [dbl ? '장선' : '장선(벽쪽)', `강관 Ø48.6×2.3`, `${q.nTr}개 · ${m1(q.lenTr)}m`, `1개 ${mm(q.trLen)}`],
      ['가새', `강관 Ø48.6×2.3`, `${q.nBr}개소 · ${m1(q.lenBr)}m`, '45° · 10m 마다(예시)'],
      ['안전난간대', `강관 Ø48.6×2.3`, rail ? `${m1(q.lenRail)}m` : '-', rail ? '상부 900 · 중간 450' : '난간 안 그림'],
      ['강관 합계', '', `${m1(q.total)}m`, `6m 환산 약 ${q.pipes6}본`],
      ['직교 클램프', '고정형', `${q.clampR}개`, '기둥×띠장·장선·난간'],
      ['자재 클램프', '회전형', `${q.clampS}개`, '가새'],
      ['연결핀', '', `${q.pins}개`, '6m 넘는 이음'],
      ['받침철물', '잭베이스', `${q.base}개`, '기둥마다'],
      ['작업발판', '폭 400', `${q.planks}장`, `${q.across}장 × ${q.nb}칸 × ${plat.length}단`],
      ['발끝막이판', '높이 100', rail ? `${m1(q.toe)}m` : '-', '맨 위 발판'],
      ['벽이음', '', `${q.ties}개소`, '수평·수직 5m 이하']
    ];
    const tbX = Xs, tbY = Yp + wallY + 200;
    c.push({ cmd: 'table', at: P(tbX, tbY), cols: [2300, 2300, 2300, 3400], rows, h: 200, layer: '문자' });
    text(P(tbX, tbY - rows.length * 520 - 450), '※ 초안 물량 — 이음 겹침·할증·현장 조건 반영 전. 부속 치수는 예시, 제품 카탈로그 확인', 160);
    text(P(tbX, tbY - rows.length * 520 - 750), '기준(참고): 산업안전보건기준에 관한 규칙 제56·59·60·13조 — 기둥 1.85m·장선 방향 1.5m·띠장 2.0m 이하, 벽이음 5m 이하', 160);
    C.warn.forEach((w, i) => text(P(tbX, tbY - rows.length * 520 - 1100 - i * 320), '⚠ ' + w, 180));
    return c;
  }

  const num = (key, label, def, min, max, extra) => Object.assign({ key, label, type: 'number', default: def, min, max }, extra || {});
  PARTFORMS.add({
    id: 'scaffold', name: '강관비계 (입면·평면·측면 + 물량)', keywords: ['강관비계', '비계', '아시바', 'SCAFFOLD', '가설비계'],
    fields: [
      num('L', '전체 연장 (mm)', 9000, 1000, 300000),
      num('H', '비계 높이 (mm, 맨 위 띠장)', 7200, 1500, 60000),
      num('span', '기둥 간격 · 띠장 방향 (mm, 1,850 이하)', 1800, 600, 1850),
      num('lift', '띠장 간격 · 높이 방향 (mm, 2,000 이하)', 1800, 600, 2000),
      { key: 'type', label: '형식', type: 'select', options: [['double', '쌍줄 비계'], ['single', '단줄 비계']], default: 'double' },
      num('W', '비계 폭 · 장선 방향 (mm, 1,500 이하)', 900, 400, 1500, { showIf: { type: 'double' } }),
      num('gap', '벽과 이격 (mm)', 300, 0, 1500),
      { key: 'deck', label: '작업발판', type: 'select', options: [['all', '모든 단'], ['top', '맨 위 단만']], default: 'all' },
      { key: 'rail', label: '안전난간·발끝막이판', type: 'check', default: true },
      { key: 'dimscale', label: '치수 글자 1:50 크기로', type: 'check', default: true }
    ],
    spec: v => `강관비계 ${v.type === 'single' ? '단줄' : '쌍줄'} ${mm(v.L)}×${mm(v.H)}`,
    info: v => { try { const C = calc(v), q = C.q;
      return `${q.nb}칸 × 기둥 간격 ${mm(q.bay)} · ${q.nl}단 × 띠장 간격 ${mm(q.lh)} · 기둥 ${q.nPost}본 · 강관 합계 약 ${m1(q.total)}m (6m 약 ${q.pipes6}본) · 발판 ${q.planks}장 · 벽이음 ${q.ties}개소` + (C.warn.length ? ' · ⚠ ' + C.warn.join(' / ') : ''); } catch (e) { return ''; } },
    draw
  });

  /* 명령줄 · 짧은 말('비계 연장 30m 높이 10m') → 숫자 채워서 창 열기 */
  const toMM = (n, u) => { n = parseFloat(n); return /^m$|미터/i.test(u || '') ? n * 1000 : (u && /mm/i.test(u) ? n : (n <= 100 ? n * 1000 : n)); };
  function preset(t) {
    const v = {}, g = (re, k) => { const m = re.exec(t); if (m) v[k] = Math.round(toMM(m[1], m[2])); };
    g(/(?:연장|길이|가로|폭\s*방향\s*길이)\s*[:=]?\s*([\d.]+)\s*(mm|m|미터)?/i, 'L');
    g(/(?:높이|세로)\s*[:=]?\s*([\d.]+)\s*(mm|m|미터)?/i, 'H');
    g(/기둥\s*간격\s*[:=]?\s*([\d.]+)\s*(mm|m|미터)?/i, 'span');
    g(/띠장\s*간격\s*[:=]?\s*([\d.]+)\s*(mm|m|미터)?/i, 'lift');
    if (/단줄/.test(t)) v.type = 'single'; if (/쌍줄/.test(t)) v.type = 'double';
    return v;
  }
  function openScaf(given) { evt('SCAF_OPEN'); return PARTFORMS.open('scaffold', given); }
  try {
    const _pre = preCommand;
    preCommand = function (orig) { const t = String(orig || '').trim();
      if (/(강관\s*)?비계|아시바|scaffold/i.test(t) && t.length <= 40 && !/시스템\s*비계|블록|해\s*줘|해\s*주세요|고쳐|수정|지워|바꿔|추가|옮겨/.test(t)) { /* 이미 그린 비계를 고치라는 말은 AI 로 보냄 */ const v = preset(t); log('입력: ' + t, 'me'); openScaf(v);
        log(`'${t}' → 강관비계 작도 창${Object.keys(v).length ? ' (채움: ' + Object.entries(v).map(([k, x]) => k + '=' + x).join(', ') + ')' : ''}`, 'ok'); return true; }
      return _pre(orig); };
  } catch (e) { console.warn('scaffold preCommand', e); }
  TOOLS.scaffold = () => { setTimeout(() => openScaf()); return null; };
  Object.assign(ALIAS, { SCAFFOLD: 'scaffold', SCAF: 'scaffold' });
  Object.assign(CMD_KO, { scaffold: '강관비계 작도' });
  Object.assign(KO_CMD, { 비계: 'scaffold', 강관비계: 'scaffold', 비계작도: 'scaffold', 비계도면: 'scaffold', 아시바: 'scaffold' });

  /* 그리기 성공·실패 기록 (PARTFORMS.draw 를 감쌈) */
  const _draw = PARTFORMS.draw;
  PARTFORMS.draw = function (id, v, at) { if (id !== 'scaffold') return _draw.apply(this, arguments);
    try { const r = _draw.apply(this, arguments); evt('SCAF_DRAW'); return r; } catch (e) { evt(scafWhy(e)); throw e; } };
  /* 12-14 (운영보고 요청서 문의59·비계): 입력 한도 실패가 'SCAF_FAIL_MM' 로만 남던 것 → 어느 칸이 한도를 넘었는지 (예: SCAF_FAIL_RANGE_SPAN_MAX) */
  function scafWhy(e) {
    const msg = String(e && e.message || e || '');
    const FL = [['L', '전체 연장'], ['H', '비계 높이'], ['span', '기둥 간격'], ['lift', '띠장 간격'], ['W', '비계 폭'], ['gap', '벽과 이격']];
    const hit = FL.find(([, l]) => msg.startsWith(l));
    if (hit) return 'SCAF_FAIL_RANGE_' + hit[0].toUpperCase() + (/이상/.test(msg) ? '_MIN' : /이하/.test(msg) ? '_MAX' : /숫자/.test(msg) ? '_NAN' : '');
    return 'SCAF_FAIL_' + (msg.replace(/[^A-Za-z]+/g, '').slice(0, 12).toUpperCase() || 'OTHER');
  }
  window.MUCCA_SCAFFOLD = { calc };

  const G = `강관비계 자동 작도 (입면·평면·측면 + 자재 물량표)
 · {"cmd":"part_form","id":"scaffold","values":{"L":30000,"H":10000,"span":1800,"lift":1800,"type":"double","W":900,"gap":300,"deck":"all","rail":true},"at":[x,y]}
   L 연장·H 높이(맨 위 띠장)·span 기둥 간격(≤1850)·lift 띠장 간격(≤2000)·W 비계 폭(쌍줄, ≤1500) 모두 mm · type "double"(쌍줄)|"single"(단줄)`;
  const hook = () => { const g = window.LAB2D; if (g && typeof g.guide === 'string') { if (!g.guide.includes('"scaffold"')) g.guide += '\n\n' + G; return true; } return false; };
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 500); }
})();
