mucca_dwg 0.2.0 (MPL-2.0) — 무카 CAD 테스트 서버 DWG 열기 변환기 (cad-lab/vendor/mucca_dwg-0.6.8-mdc.wasm)

- acadrust 0.6.8 (MPL-2.0, https://github.com/hakanaktt/acadrust) 을 WebAssembly 로 빌드
- acadrust 수정: src/io/dxf/writer/mod.rs 에 공개 함수 write_with_stream 한 개 추가 (acadrust-0.6.8-dxf-writer.patch)
- lib.rs: mdwg_to_mdc — DWG 를 읽어 DXF 글자 대신 같은 코드·값 짝을 '무카 압축 형식(MDC1)'으로 내보냄
- 빌드: cargo build --release --target wasm32-unknown-unknown (rust 1.97, opt-level 3)
  Cargo.toml 의 acadrust 경로(../src)에 acadrust 0.6.8 원본 + 위 패치, web-time 은 web-time-shim.rs 로 대체
