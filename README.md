# cowsdelete 사이트 (카우스 소거법 · 무카 CAD 베타)

정적 사이트 — GitHub Pages로 그대로 배포 (빌드 없음)

| 경로 | 내용 |
|---|---|
| `/` | 카우스 소거법 홈 · 무카 CAD 입구 · 업무 제보 |
| `/cad/` | 무카 CAD v1.8.1 웹 베타 (카카오 로그인 · 닉네임 · 클라우드 저장 · 의견 보내기) |
| `/privacy/` | 개인정보처리방침 |
| `/beta/` | 베타 이용 안내 |
| `assets/config.js` | Supabase 주소·공개 키 (공개돼도 되는 값, 데이터는 RLS로 보호) |
| `cad/vendor/supabase.js` | @supabase/supabase-js 2.117.3 (MIT) |
| `CNAME` | 연결할 도메인 |

데이터베이스: Supabase 프로젝트 `mucca-cad` (서울) — profiles · drawings · user_settings · events (모두 RLS)

## 라이선스

코드와 무카트리 지침 글은 **MIT 라이선스**로 자유롭게 쓰고·고치고·배포할 수 있습니다 (2026-12-10~). 전문은 [`LICENSE`](LICENSE), 예외는 [`NOTICE.md`](NOTICE.md).
- 제3자 파일(vendor 폴더의 acad-ts·acadrust·cadmpeg·pdfme·supabase-js·글꼴 등)은 각자의 라이선스 — 목록: https://cowsdelete.com/oss/
- 로고·캐릭터·썸네일 등 그림과 '카우스 소거법'·'무카 CAD'·'무카트리' 이름은 제외

AI 와 캐드를 잇는 부분: `cad/` (무카 CAD 본체) · `scripts/mucca-mcp-1.0.7.js` (Claude·GPT·Gemini 연결 프로그램, MCP) · `tree/plugin/mucca-tree` (무카트리 플러그인)
