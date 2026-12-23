/* 무카 CAD — DWG 열기 변환 작업 공간 (acadrust 0.6.8 · MPL-2.0 · WebAssembly)
   DWG 바이트 → acadrust 로 읽기 → DXF 글자(파일과 같은 버전) → Blob 으로 넘김
   acad-ts(현재 본체)보다 큰 파일에서 약 4배 빠르고 메모리를 약 1/3 만 씀 (2026-11-03 시험) */
/* 2026-12-20 (v1.10.57 테스트 서버): op 'mdc' = 새 빌드(mucca_dwg-0.6.8-mdc.wasm, 속도 설정)로 DXF 글자 대신 '무카 압축 형식(MDC1)'을 바로 넘김.
   같은 코드·값 짝(시험 DWG 903만 짝 모두 같음)이라 화면 쪽 해석 결과는 그대로, 변환 약 2배·해석 약 7배 빠름 */
let W = null, WF = null;
async function load(fast) {
  if (fast ? WF : W) return fast ? WF : W;
  const url = new URL(fast ? '../cad/vendor/mucca_dwg-0.6.8-mdc.wasm?v=1' : 'vendor/mucca_dwg-0.6.8.wasm?v=2', self.location.href).href;
  let r;
  try { r = await WebAssembly.instantiateStreaming(fetch(url), {}); }
  catch (_) { const b = await (await fetch(url)).arrayBuffer(); r = await WebAssembly.instantiate(b, {}); }
  if (fast) { WF = r.instance.exports; return WF; }
  W = r.instance.exports; return W;
}
let X = null;   /* 지금 쓰는 변환기 */
/* v1.10.61 (12-22 18시 요청): wasm 메모리가 2GB 를 넘으면 포인터가 음수(i32)로 와서 'Start offset -… is outside the bounds' 로 실패하던 것 → 부호 없는 값으로 (>>>0) */
const U = v => v >>> 0;
const text = (p, n) => new TextDecoder().decode(new Uint8Array(X.memory.buffer, U(p), U(n)).slice());
self.onmessage = async e => {
  const { op, data } = e.data;
  try {
    if (op !== 'read' && op !== 'mdc') throw new Error('지원하지 않는 작업');
    self.postMessage({ progress: 1, st: 'load', k: 0, n: 1 });
    const fast = op === 'mdc'; const W = X = await load(fast);
    if (fast && !W.mdwg_to_mdc) throw new Error('새 변환기에 압축 형식이 없습니다');
    const src = new Uint8Array(data);
    const ver = String.fromCharCode(...src.subarray(0, 6));
    self.postMessage({ progress: 1, st: 'conv', k: 0, n: 1 });
    const p = U(W.mdwg_alloc(src.length));
    new Uint8Array(W.memory.buffer, p, src.length).set(src);
    const rc = fast ? W.mdwg_to_mdc(p, src.length, 1) : W.mdwg_to_dxf(p, src.length, 1);
    W.mdwg_free(p, src.length);
    if (rc) { const msg = text(W.mdwg_err_ptr(), W.mdwg_err_len()); W.mdwg_clear(); throw new Error(msg || '변환 실패'); }
    /* 깨진 파일은 failsafe 로 읽으면 '빈 도면'이 됨 → 실패로 보고 기존 변환기(acad-ts)에 넘김 */
    const cnt = W.mdwg_count ? W.mdwg_count() : -1;
    if (cnt === 0) { W.mdwg_clear(); throw new Error('읽을 수 있는 도형이 없습니다 (파일이 깨졌을 수 있음)'); }
    if (fast) {   /* 압축 형식: 한 덩어리로 복사해 그대로 넘김(복사 없이 전달) */
      const n = U(W.mdwg_out_len()), ab = new Uint8Array(W.memory.buffer, U(W.mdwg_out_ptr()), n).slice().buffer; W.mdwg_clear();
      self.postMessage({ ok: true, mdc: ab, ver, bytes: n, count: cnt }, [ab]); return;
    }
    /* 결과를 1MB 조각으로 복사해 Blob 으로 (wasm 메모리를 그대로 넘기지 않음) */
    const op0 = U(W.mdwg_out_ptr()), n = U(W.mdwg_out_len()), parts = [];
    for (let i = 0; i < n; i += 1048576) parts.push(new Uint8Array(W.memory.buffer, op0 + i, Math.min(1048576, n - i)).slice());
    W.mdwg_clear();
    const blob = new Blob(parts, { type: 'text/plain' }); parts.length = 0;
    self.postMessage({ ok: true, dxf: blob, ver, bytes: n, count: cnt });
  } catch (x) { self.postMessage({ ok: false, error: String(x && x.message || x) }); }
};
