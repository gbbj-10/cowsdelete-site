/* 무카 CAD [테스트 서버] 가공용 DXF (명령 CUTDXF · 가공DXF · 렌텍) — 2026-12-24, 5화 판금 자동화 2단계
   전개도를 고르면 → 치수·글자·해치·중심선은 빼고, 자르는 선은 닫힌 윤곽으로 이어 CUT, 접는 선은 BEND 도면층에 넣어 DXF(R12) 로 저장
   - 접는 선: 도면층 이름이 BEND·절곡·벤딩·굽힘 이거나 선종류가 파선(hidden·dashed)인 직선
   - 빼는 것: 문자·치수·해치·점, 도면층 치수·문자·중심선·숨은선·도곽·표, 선종류 중심선·가상선
   - 부품이 여러 개면(서로 떨어진 바깥 윤곽) 부품마다 파일 하나 → ZIP
   - 열린 윤곽·갈라진 선이 있으면 저장하지 않고 그 자리를 알려 줌
   - 파일 이름: 부품명_재질_t두께_수량EA.dxf · 원점은 부품 왼쪽 아래 (0,0) · 단위 mm · 실물 크기
   사용: MUCCACUT.build(ents,{t,r}) → {parts,issues,skipped} · MUCCACUT.dxf(part) · MUCCACUT.fileName(o) */
(function () {
  'use strict';
  if (typeof TOOLS !== 'object' || typeof flatEnts !== 'function') return;
  const TOL = 0.05, EPS = 1e-6, D2R = Math.PI / 180;
  const BEND_L = /bend|절곡|벤딩|굽힘|접는/i, SKIP_L = /^(치수|문자|글자|중심선|숨은선|도곽|표$|표제|defpoints|dim|text|center|hidden)/i;
  const f2 = x => String(Math.round(x * 100) / 100), hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ltOf = e => { const v = e.lt || (layerOf(e.layer) || {}).lt || 'continuous'; return String(v).toLowerCase(); };
  const xy = p => ({ x: p.x, y: p.y });

  /* 조각 = {p:[점…], b:[불룩값…]} (b.length = p.length-1) */
  const arcPiece = e => { let sw = ((e.a1 - e.a0) % 360 + 360) % 360; if (sw < 1e-9) sw = 360; const n = sw > 179 ? 2 : 1, p = [], b = [];
    for (let i = 0; i <= n; i++) { const a = (e.a0 + sw * i / n) * D2R; p.push({ x: e.c.x + e.r * Math.cos(a), y: e.c.y + e.r * Math.sin(a) }); if (i) b.push(Math.tan(sw / n * D2R / 4)); } return { p, b }; };
  const rev = s => ({ p: s.p.slice().reverse(), b: s.b.slice().reverse().map(v => -v) });
  /* 불룩값 호를 잘게 나눈 점 (넓이·안팎 판정·미리보기) */
  function sample(p, b, closed) {
    const o = [], n = p.length, m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const A = p[i], B = p[(i + 1) % n], k = b[i] || 0; o.push(A); if (Math.abs(k) < 1e-9) continue;
      const th = 4 * Math.atan(k), dx = B.x - A.x, dy = B.y - A.y, h = (1 - k * k) / (4 * k), cx = (A.x + B.x) / 2 - dy * h, cy = (A.y + B.y) / 2 + dx * h, r = Math.hypot(A.x - cx, A.y - cy), a0 = Math.atan2(A.y - cy, A.x - cx), N = Math.max(4, Math.ceil(Math.abs(th) / (Math.PI / 24)));
      for (let j = 1; j < N; j++) o.push({ x: cx + r * Math.cos(a0 + th * j / N), y: cy + r * Math.sin(a0 + th * j / N) });
    }
    if (!closed) o.push(p[n - 1]); return o;
  }
  const area = q => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };
  const inside = (pt, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i].y > pt.y) !== (q[j].y > pt.y) && pt.x < (q[j].x - q[i].x) * (pt.y - q[i].y) / (q[j].y - q[i].y) + q[i].x) c = !c; return c; };
  const segD = (p, a, b) => { const vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy; let t = L ? ((p.x - a.x) * vx + (p.y - a.y) * vy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(a.x + t * vx - p.x, a.y + t * vy - p.y); };
  const polyD = (p, q) => { let m = Infinity; for (let i = 0; i < q.length; i++) m = Math.min(m, segD(p, q[i], q[(i + 1) % q.length])); return m; };
  const boxP = q => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of q) { b[0] = Math.min(b[0], p.x); b[1] = Math.min(b[1], p.y); b[2] = Math.max(b[2], p.x); b[3] = Math.max(b[3], p.y); } return b; };

  function build(list, opt) {
    opt = opt || {}; const t = +opt.t > 0 ? +opt.t : 0, R = +opt.r >= 0 ? +opt.r : 0;
    const issues = [], skipped = { dim: 0, text: 0, hatch: 0, center: 0, other: 0 }; let bends = [], loops = [], pcs = [], dup = 0, fixed = 0;
    const bad = (msg, p) => issues.push({ level: 'err', msg, x: p && p.x, y: p && p.y }), warn = (msg, p) => issues.push({ level: 'warn', msg, x: p && p.x, y: p && p.y });
    const ck = [];
    for (const e of flatEnts(list || [])) {
      if (e.type === 'dim') { skipped.dim++; continue; } if (/text|attdef|leader/.test(e.type)) { skipped.text++; continue; } if (e.type === 'hatch') { skipped.hatch++; continue; }
      const L = String(e.layer || ''), lt = ltOf(e);
      if (BEND_L.test(L) || (e.type === 'line' && /^(hidden|dashed)/.test(lt) && !SKIP_L.test(L))) {
        if (e.type === 'line') bends.push({ a: xy(e.a), b: xy(e.b) }); else if (e.type === 'polyline') for (let i = 0; i + 1 < e.pts.length; i++) bends.push({ a: xy(e.pts[i]), b: xy(e.pts[i + 1]) }); else skipped.other++;
        continue;
      }
      if (SKIP_L.test(L) || /^(center|phantom)/.test(lt)) { skipped.center++; continue; }
      if (e.type === 'circle') { if (ck.some(c => hyp(c.c, e.c) < TOL && Math.abs(c.r - e.r) < TOL)) dup++; else ck.push({ c: xy(e.c), r: e.r }); continue; }
      if (e.type === 'line') pcs.push({ p: [xy(e.a), xy(e.b)], b: [0] });
      else if (e.type === 'arc') pcs.push(arcPiece(e));
      else if (e.type === 'polyline' && e.pts && e.pts.length > 1) { const p = e.pts.map(xy), B = e.b || []; if (e.closed) p.push(xy(e.pts[0])); pcs.push({ p, b: p.slice(1).map((_, i) => +B[i] || 0) }); }
      else if (e.type === 'ellipse' || e.type === 'spline') { const q = prims(e).filter(s => s.a && s.b); if (q.length) pcs.push({ p: [xy(q[0].a), ...q.map(s => xy(s.b))], b: q.map(() => 0) }); else skipped.other++; }
      else skipped.other++;
    }
    /* 길이 0 조각·같은 조각 빼기 */
    pcs = pcs.map(s => { const p = [s.p[0]], b = []; for (let i = 1; i < s.p.length; i++) if (hyp(p[p.length - 1], s.p[i]) > EPS) { p.push(s.p[i]); b.push(s.b[i - 1]); } return { p, b }; }).filter(s => s.p.length > 1);
    const key = s => { const k = q => q.p.map(v => Math.round(v.x / TOL) + ',' + Math.round(v.y / TOL)).join(';') + '|' + q.b.map(v => Math.round(v * 1e3) || 0).join(), a = k(s), c = k(rev(s)); return a < c ? a : c; }, seen = new Set();
    pcs = pcs.filter(s => { const k = key(s); if (seen.has(k)) { dup++; return false; } seen.add(k); return true; });
    const shut = s => { const g = hyp(s.p[0], s.p[s.p.length - 1]); if (s.p.length > 2 && g <= TOL) { if (g > EPS) fixed++; s.p.pop(); loops.push({ p: s.p, b: s.b }); return true; } return false; };
    pcs = pcs.filter(s => !shut(s));
    /* 끝점끼리 잇기 */
    const E = s => [s.p[0], s.p[s.p.length - 1]];
    while (pcs.length) {
      let cur = pcs.pop(), stop = false;
      while (!stop) {
        const end = cur.p[cur.p.length - 1], hit = []; pcs.forEach((s, i) => { const [a, z] = E(s); if (hyp(a, end) <= TOL) hit.push([i, 0]); else if (hyp(z, end) <= TOL) hit.push([i, 1]); });
        if (hit.length > 1) { bad('선이 갈라지는 곳이 있습니다', end); }
        if (!hit.length) { if (shut(cur)) { cur = null; break; } if (cur.flip) { stop = true; break; } const f = cur; cur = rev(cur); cur.flip = true; cur.was = f; continue; }
        const s = pcs.splice(hit[0][0], 1)[0], q = hit[0][1] ? rev(s) : s; if (hyp(q.p[0], end) > EPS) fixed++;
        const fl = cur.flip; cur = { p: cur.p.concat(q.p.slice(1)), b: cur.b.concat(q.b) }; cur.flip = fl; if (shut(cur)) { cur = null; break; }
      }
      if (cur) for (const p of E(cur)) bad('윤곽이 이어지지 않은 끝', p);
    }
    loops = loops.map(l => ({ p: l.p, b: l.b, q: sample(l.p, l.b, true) })).concat(ck.map(c => ({ circle: c, q: Array.from({ length: 72 }, (_, i) => ({ x: c.c.x + c.r * Math.cos(i * 5 * D2R), y: c.c.y + c.r * Math.sin(i * 5 * D2R) })) })));
    loops.forEach(l => { l.A = l.circle ? Math.PI * l.circle.r ** 2 : Math.abs(area(l.q)); l.box = boxP(l.q); });
    loops = loops.filter(l => l.A > 1e-6).sort((a, b) => b.A - a.A);
    loops.forEach((l, i) => { l.up = null; l.d = 0; for (let j = i - 1; j >= 0; j--) if (inside(l.q[0], loops[j].q)) { l.up = loops[j]; l.d = loops[j].d + 1; break; } });
    const parts = loops.filter(l => l.d % 2 === 0).map(l => ({ outer: l, holes: loops.filter(h => h.up === l), bends: [], box: l.box, w: l.box[2] - l.box[0], h: l.box[3] - l.box[1] }));
    const bs = new Set(); let lost = 0;
    for (const b of bends) {
      if (hyp(b.a, b.b) < EPS) continue; const k = [b.a, b.b].map(p => Math.round(p.x / TOL) + ',' + Math.round(p.y / TOL)).sort().join('|'); if (bs.has(k)) { dup++; continue; } bs.add(k);
      const m = { x: (b.a.x + b.b.x) / 2, y: (b.a.y + b.b.y) / 2 }, P = parts.filter(p => inside(m, p.outer.q)).pop(); if (P) P.bends.push(b); else lost++;
    }
    if (lost) warn(`판 밖에 있는 접는 선 ${lost}개는 뺐습니다`);
    parts.forEach(p => { p.area = p.outer.A - p.holes.reduce((s, h) => s + h.A, 0); });
    if (t) for (const p of parts) {
      for (const h of p.holes) {
        const c = { x: (h.box[0] + h.box[2]) / 2, y: (h.box[1] + h.box[3]) / 2 }, wd = Math.min(h.box[2] - h.box[0], h.box[3] - h.box[1]), nm = h.circle ? `Ø${f2(h.circle.r * 2)} 구멍` : '구멍';
        if (wd < t - 1e-6) warn(`${nm}이 판 두께(${f2(t)})보다 작습니다`, c);
        const e = Math.min(...h.q.map(v => polyD(v, p.outer.q))); if (e < t - 1e-6) warn(`${nm}과 바깥 윤곽 사이가 ${f2(e)} — 판 두께보다 얇습니다`, c);
        for (const b of p.bends) { const d = Math.min(...h.q.map(v => segD(v, b.a, b.b))); if (d < 2 * t + R - 1e-3) { warn(`${nm}이 접는 선에 가깝습니다 (${f2(d)} < 2t+R ${f2(2 * t + R)}) — 접을 때 늘어날 수 있음`, c); break; } }
      }
    }
    if (!parts.length && !issues.some(i => i.level === 'err')) bad('닫힌 윤곽이 없습니다 — 전개도의 바깥 선을 함께 고르세요');
    return { parts, issues, skipped, dup, fixed, ok: parts.length > 0 && !issues.some(i => i.level === 'err') };
  }

  /* DXF R12: 도면층 CUT(7) · BEND(4, 파선), 원은 CIRCLE, 윤곽은 닫힌 POLYLINE(불룩값) */
  function dxf(part, opt) {
    const o = [], n = v => String(+v.toFixed(6)), w = (c, v) => o.push(String(c), typeof v === 'number' ? (Number.isInteger(v) ? String(v) : n(v)) : v), [x0, y0] = part.box, bend = !(opt && opt.bend === false);
    const pt = (p, a = 10) => { w(a, p.x - x0); w(a + 10, p.y - y0); w(a + 20, 0); };
    w(0, 'SECTION'); w(2, 'HEADER'); w(9, '$ACADVER'); w(1, 'AC1009'); w(9, '$INSUNITS'); w(70, 4); w(9, '$EXTMIN'); w(10, 0); w(20, 0); w(30, 0); w(9, '$EXTMAX'); w(10, part.w); w(20, part.h); w(30, 0); w(0, 'ENDSEC');
    w(0, 'SECTION'); w(2, 'TABLES'); w(0, 'TABLE'); w(2, 'LTYPE'); w(70, 2);
    w(0, 'LTYPE'); w(2, 'CONTINUOUS'); w(70, 0); w(3, 'Solid'); w(72, 65); w(73, 0); w(40, 0);
    w(0, 'LTYPE'); w(2, 'DASHED'); w(70, 0); w(3, '__ __ __'); w(72, 65); w(73, 2); w(40, 9); w(49, 6); w(49, -3); w(0, 'ENDTAB');
    w(0, 'TABLE'); w(2, 'LAYER'); w(70, 3); for (const [l, c, t] of [['0', 7, 'CONTINUOUS'], ['CUT', 7, 'CONTINUOUS'], ['BEND', 4, 'DASHED']]) { w(0, 'LAYER'); w(2, l); w(70, 0); w(62, c); w(6, t); } w(0, 'ENDTAB'); w(0, 'ENDSEC');
    w(0, 'SECTION'); w(2, 'ENTITIES');
    for (const l of [...part.holes, part.outer]) {
      if (l.circle) { w(0, 'CIRCLE'); w(8, 'CUT'); pt(l.circle.c); w(40, l.circle.r); continue; }
      w(0, 'POLYLINE'); w(8, 'CUT'); w(66, 1); w(10, 0); w(20, 0); w(30, 0); w(70, 1);
      l.p.forEach((p, i) => { w(0, 'VERTEX'); w(8, 'CUT'); pt(p); if (Math.abs(l.b[i] || 0) > 1e-9) w(42, l.b[i]); }); w(0, 'SEQEND'); w(8, 'CUT');
    }
    if (bend) for (const b of part.bends) { w(0, 'LINE'); w(8, 'BEND'); pt(b.a); pt(b.b, 11); }
    w(0, 'ENDSEC'); w(0, 'EOF'); return o.join('\r\n') + '\r\n';
  }
  const clean = s => String(s || '').trim().replace(/[\\/:*?"<>|\s]+/g, '-');
  const fileName = (o, i, n) => [clean(o.name || '부품') + (n > 1 ? '-' + (i + 1) : ''), clean(o.mat), +o.t > 0 ? 't' + f2(+o.t) : '', (Math.max(1, Math.round(+o.qty) || 1)) + 'EA'].filter(Boolean).join('_') + '.dxf';
  function zip(files) {
    const te = new TextEncoder(), P = [], C = []; let off = 0, cs = 0;
    for (const f of files) {
      const nb = te.encode(f.name), d = te.encode(f.data), c = crc32(d), l = new DataView(new ArrayBuffer(30)), h = new DataView(new ArrayBuffer(46));
      l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x800, true); l.setUint16(12, 0x5b98, true); l.setUint32(14, c, true); l.setUint32(18, d.length, true); l.setUint32(22, d.length, true); l.setUint16(26, nb.length, true);
      h.setUint32(0, 0x02014b50, true); h.setUint16(4, 20, true); h.setUint16(6, 20, true); h.setUint16(8, 0x800, true); h.setUint16(14, 0x5b98, true); h.setUint32(16, c, true); h.setUint32(20, d.length, true); h.setUint32(24, d.length, true); h.setUint16(28, nb.length, true); h.setUint32(42, off, true);
      P.push(l, nb, d); C.push(h, nb); off += 30 + nb.length + d.length; cs += 46 + nb.length;
    }
    const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob([...P, ...C, e], { type: 'application/zip' });
  }

  const LS = 'muccacad.cutdxf', D = { name: '', mat: 'SPCC', t: 2, r: 2, qty: 1, bend: true };
  try { Object.assign(D, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (_) { }
  const svg = res => {
    const B = res.parts.map(p => p.box), b = B.length ? [Math.min(...B.map(v => v[0])), Math.min(...B.map(v => v[1])), Math.max(...B.map(v => v[2])), Math.max(...B.map(v => v[3]))] : [0, 0, 1, 1], W = b[2] - b[0], H = b[3] - b[1], m = Math.max(W, H) * 0.04, y = v => b[3] - v + m, x = v => v - b[0] + m, pa = l => 'M' + l.q.map(p => x(p.x).toFixed(2) + ' ' + y(p.y).toFixed(2)).join('L') + 'Z';
    return `<svg viewBox="0 0 ${W + 2 * m} ${H + 2 * m}" style="width:100%;max-height:220px;background:#0b0d11;border:1px solid var(--line,#2a303a);border-radius:6px" role="img" aria-label="가공 DXF 미리보기"><g fill="none" vector-effect="non-scaling-stroke">` + res.parts.map(p => [p.outer, ...p.holes].map(l => `<path d="${pa(l)}" stroke="#f2f4f7" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join('') + p.bends.map(q => `<path d="M${x(q.a.x)} ${y(q.a.y)}L${x(q.b.x)} ${y(q.b.y)}" stroke="#2fd3e6" stroke-width="1.5" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>`).join('')).join('') + '</g></svg>';
  };
  function open(ents) {
    const v = Object.assign({}, D, { name: D.name || (window.__muccaStem ? fileStem() : '부품') }), box = document.createElement('div'); box.style.cssText = 'display:grid;grid-template-columns:auto 1fr auto 1fr;gap:8px 10px;align-items:center;min-width:min(480px,82vw)';
    const add = (lb, k, num, wide) => { const l = document.createElement('label'), i = document.createElement('input'); l.textContent = lb; i.id = 'cd_' + k; l.htmlFor = i.id; i.value = v[k]; if (num) i.inputMode = 'decimal'; i.style.cssText = 'min-width:0;width:100%' + (wide ? ';grid-column:2/-1' : ''); i.oninput = () => { v[k] = num ? +i.value : i.value; go(); }; box.append(l, i); };
    add('부품명', 'name', 0, 1); add('재질', 'mat'); add('두께 t', 't', 1); add('안쪽 R', 'r', 1); add('수량', 'qty', 1);
    const full = document.createElement('div'); full.style.gridColumn = '1/-1'; const cb = document.createElement('label'); cb.style.cssText = 'grid-column:1/-1;display:flex;gap:8px;align-items:center'; cb.innerHTML = '<input type="checkbox" id="cd_bend"> 접는 선도 넣기 (BEND 도면층)'; const ci = cb.firstChild; ci.checked = v.bend; ci.onchange = () => { v.bend = ci.checked; go(); };
    box.append(cb, full); const ok = document.createElement('button'); ok.className = 'tbtn primary'; ok.id = 'cd_save'; let res;
    const line = (p, s, c) => { const d = document.createElement(p.x != null ? 'button' : 'div'); d.textContent = s; d.style.cssText = `display:block;text-align:left;background:none;border:0;padding:2px 0;font:12px/1.5 inherit;color:${c}`; if (p.x != null) { d.style.cursor = 'pointer'; d.title = '그 자리로 가기'; d.onclick = () => { const k = Math.max(8, (v.t || 2) * 6); zoomBox(p.x - k, p.y - k, p.x + k, p.y + k); }; } return d; };
    function go() {
      res = build(ents, v); full.innerHTML = svg(res); const n = res.parts.length, s = res.skipped, sk = [['치수', s.dim], ['글자', s.text], ['해치', s.hatch], ['중심선·도곽', s.center], ['기타', s.other], ['겹친 선', res.dup]].filter(q => q[1]).map(q => q[0] + ' ' + q[1]).join(' · ');
      res.parts.slice(0, 8).forEach((p, i) => full.append(line({}, `${fileName(v, i, n)} — ${f2(p.w)} × ${f2(p.h)} · 구멍 ${p.holes.length} · 접는 선 ${v.bend ? p.bends.length : 0}`, 'inherit')));
      if (n > 8) full.append(line({}, `… 외 ${n - 8}개`, 'inherit')); if (sk) full.append(line({}, '뺀 것: ' + sk, 'var(--ink-dim,#9aa4b5)')); if (res.fixed) full.append(line({}, `끝점이 ${TOL}mm 안에서 벌어진 ${res.fixed}곳을 이었습니다`, 'var(--ink-dim,#9aa4b5)'));
      const us = []; for (const q of res.issues) if (!us.some(u => u.msg === q.msg && u.x === q.x && u.y === q.y)) us.push(q); us.slice(0, 12).forEach(q => full.append(line(q, (q.level === 'err' ? '✕ ' : '! ') + q.msg, q.level === 'err' ? '#ff7b72' : '#e3b341')));
      ok.disabled = !res.ok; ok.textContent = n > 1 ? `부품 ${n}개 ZIP 저장` : 'DXF 저장';
    }
    const m = modal('가공용 DXF — 렌텍·레이저', [box], [ok]); go();
    ok.onclick = async () => {
      const n = res.parts.length, files = res.parts.map((p, i) => ({ name: fileName(v, i, n), data: dxf(p, v) })); Object.assign(D, v); try { localStorage.setItem(LS, JSON.stringify(Object.assign({}, D, { name: '' }))); } catch (_) { }
      const saved = n > 1 ? await offer(files[0].name.replace(/-1_/, '_').replace(/\.dxf$/, '.zip'), zip(files)) : await offer(files[0].name, files[0].data);
      if (saved !== false) { m.remove(); log(`가공용 DXF 저장: ${files.map(f => f.name).slice(0, 5).join(', ')} — 도면층 CUT(자르는 선)·BEND(접는 선), 실물 크기 mm. 접는 방향·각도는 도면이나 절곡표로 따로 보내세요.`, 'ok'); }
    };
    return m;
  }
  TOOLS.cutdxf = function () {
    const run = () => { const L = [...sel].map(byId).filter(Boolean); if (L.length) open(L); else log('고른 도형이 없습니다', 'err'); };
    if (sel.size) { run(); return null; }
    const T = { name: 'cutdxf', selecting: true, prompt: '가공용 DXF 로 저장할 전개도를 고른 뒤 Enter (치수·글자는 알아서 뺍니다):', afterSelect() { T.selecting = false; run(); endTool(); }, onEnter() { endTool(); } }; return T;
  };
  try {
    Object.assign(ALIAS, { CUTDXF: 'cutdxf', LANTEK: 'cutdxf', LASERDXF: 'cutdxf', SMDXF: 'cutdxf' }); CMD_KO.cutdxf = '가공용 DXF'; if (typeof CMD_WORD === 'object') CMD_WORD.cutdxf = ['CUTDXF', '가공DXF'];
    for (const k of ['가공', '가공용', '렌텍', '레이저', '가공저장', '렌텍저장', '레이저저장', '전개도저장', '가공도면']) KO_CMD[k] = 'cutdxf'; for (const k of ['가공', '가공용', '렌텍', '레이저']) { KO_CMD[k + 'DXF'] = 'cutdxf'; KO_CMD[k + 'dxf'] = 'cutdxf'; }
  } catch (e) { console.warn('cutdxf hook', e); }
  window.MUCCACUT = { build, dxf, fileName, zip, open, D };
})();
