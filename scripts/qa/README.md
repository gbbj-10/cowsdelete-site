# 무카 CAD 시험 스크립트 (개발팀 · 2026-11-29)

로컬 서버를 켠 뒤 실행한다 (저장소 맨 위에서):
```
python3 -m http.server 8765        # run_in_background, 시간 넉넉히
node scripts/qa/reg.mjs http://localhost:8765/cad/?dev=1
```
Playwright 는 컨테이너에 깔린 것을 쓴다 (`/opt/node-tools/node_modules/playwright/index.mjs`). Supabase 요청은 막고 시험한다.

| 파일 | 무엇을 | 합격 |
|---|---|---|
| `reg.mjs <주소>` | 기본 회귀: 명령줄 L·C·REC·DLI, 한글 명령(단선도), DXF 저장→다시 열기, 3D 줄, 페이지 오류 | `errors: []`, `rt.d0 == rt.d1` |
| `dim-roundtrip.mjs [주소]` | 치수 9종 + 블록 안 치수 → exportDXF → importDXF, 값 비교 | `DIMENSION: 9`, 치수 8개 + 블록 안 1개 되살아남 |
| `community-search.mjs [주소]` | 커뮤니티 검색 '준비 중' 안내(LM 가이드·수목·장애인 등) | 각 검색어에 안내 문구 |
| `ai-fail-mock.mjs <경우> [스크린샷.png]` | 연결 프로그램 흉내(127.0.0.1:17337)로 AI 실패 안내 확인. 경우: garbled · nf_gpt · login · ok · gemkey | garbled·nf_gpt 만 설치 안내 + `AI_FAIL_…_NOTFOUND`, gemkey 는 Gemini 키 안내(aiPlanHelp) + `AI_FAIL_GEMINI_APIKEY` |
| `dxfdim0101.mjs <주소>` | DXF 점 화살촉(한 바퀴 호→원)·치수 앞뒤 글자(그룹 3 맨 뒤) — AutoCAD 에서 사라지던 것 | 7/7 |
| `needs0101.mjs [주소] [그림 폴더]` | COP·CIR 별칭, AI별 연결 대기 안내와 되풀이 실패 안내, 시험 기록 분리, 커뮤니티 검색(표재란·횡단면도·신재생 등) | 39/39 |
| `smold0102.mjs`·`smhand0102.mjs <주소>` | 판금 AI 채우기: 예전 연결 프로그램 먼저 알림 · 손글씨는 모두 확인 칸·빈 구멍 줄 | 11/11 · 8/8 |
| `dimcolor0102.mjs [주소] [저장 폴더]` | DXF·DWG 치수 그림에 스타일 색(치수선·보조선·글자), 사선 크기 | 전부 PASS |

- 본체(`/cad/`)와 테스트 서버(`/cad-lab/`) 둘 다 돌려 본다.
- 이 폴더는 사이트 화면과 상관없는 시험 도구다 (사이트에서 불러 쓰지 않음).
