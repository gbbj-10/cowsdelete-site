---
name: tool-setup
description: 준비물 설치 길잡이 — 일을 하다가 Python·pip 꾸러미·git 같은 준비물이 없으면 사용자에게 설치하라고 돌려보내지 않고 바로 설치하고 확인하는 법(Windows·Mac·Linux 명령, 설치 뒤 확인, 막혔을 때 알리는 말). "python 을 찾을 수 없습니다", "No module named", "command not found" 가 나올 때 읽는다. 브라우저에서 3D 화면(무카트리 나무, 무카 CAD 3D 등)이 안 보인다고 할 때 그래픽 가속을 켜도 되는지 묻고 켜는 법도 여기 있다. "무카트리 업데이트해 줘", "무카트리 자동 업데이트 켜 줘"라고 할 때도 읽는다(4-2절).
---

# 준비물 설치 길잡이

> 지침 카드 v1.0 · 2026-12-08 · 분류: 공통 · 연결: work-basics, pro-cards, dwg-read-acadsharp, report-map

이 나무를 쓰는 사람은 설계·제도가 본업이고 개발 도구는 처음일 수 있다. 준비물이 없다고 일을 멈추거나 "설치한 뒤 다시 불러 주세요"라고 돌려보내지 않는다. **없으면 바로 설치하고, 됐는지 확인하고, 하던 일을 이어 간다.**

## 1. 순서
1. [규칙] 먼저 **있는지 확인**한다. 이름이 여러 개인 도구는 다 불러 본다.
   - Python: `python --version` → `python3 --version` → (Windows) `py -3 --version`. 하나라도 3.9 이상이면 그 이름으로 쓴다.
   - Windows 에서 `python` 이 아무 말 없이 끝나거나 Microsoft Store 가 열리면 **없는 것**이다(가짜 바로가기).
2. [규칙] 없으면 **묻지 않고 바로 설치**한다. 설치 전에 한 줄만 알린다: 무엇을, 왜, 무료인지. 예: "카드 받기에 Python 이 필요해 지금 설치합니다 (무료, python.org 배포판)."
   - 묻지 않는 범위는 **지금 하는 일에 필요한, 아래 2·3절 표에 있는 준비물**까지다. 표에 없는 것은 무엇이 왜 필요한지 말하고 묻는다.
   - 사용자·회사 지침이 "설치 전에 물어라"라고 정했으면 그쪽이 먼저다.
   - 사용자가 화면 앞에 없는 실행(예약 작업 등)에서는 설치하지 않고 무엇이 없는지만 보고한다.
3. [규칙] 설치가 끝나면 **바로 이어 간다**. 같은 창은 새 경로를 모를 수 있으니 이 순서로 찾는다: ① `py -3`(Windows) ② 설치된 전체 경로(예: `%LOCALAPPDATA%\Programs\Python\Python313\python.exe`) ③ 그래도 안 되면 그때 터미널·Claude Code 를 닫고 다시 열어 달라고 한다. 확인 결과를 한 줄로 알린다.
4. [규칙] 설치는 **사용자 몫까지만** 한다. 관리자 승인 창·암호는 사용자가 하게 두고, 회사 PC 정책·백신이 막으면 우회하지 않는다 → 4절대로 알린다.
5. 설치한 것은 마무리 보고에 한 줄로 남긴다(무엇을, 어느 명령으로).

## 2. Python
| PC | 설치 명령 | 설치 뒤 확인 |
|---|---|---|
| Windows 10·11 | `winget install -e --id Python.Python.3.13 --accept-source-agreements --accept-package-agreements` | `py -3 --version` 또는 `python --version` |
| Mac | Homebrew 가 이미 있으면 `brew install python` · 없으면 `xcode-select --install` (설치 창이 뜬다 → 4절) | `python3 --version` |
| Linux (Ubuntu·Debian) | `sudo apt-get update && sudo apt-get install -y python3 python3-pip python3-venv` (암호가 필요하다 → 4절) | `python3 --version` |

- `winget` 에 그 번호가 없다고 나오면 `winget search Python.Python` 으로 지금 있는 가장 높은 3.x 번호를 골라 다시 한다.
- `winget` 자체가 없으면(오래된 Windows) https://www.python.org/downloads/ 설치 파일을 받게 안내한다. 설치 화면의 "Add python.exe to PATH" 를 켜라고 꼭 말한다.
- Mac·Linux 는 `python` 이 없고 `python3` 만 있는 것이 보통이다. 카드에 `python …` 이라고 적혀 있어도 `python3 …` 로 바꿔 돌린다.
- 3.9 보다 낮은 판만 있으면 옛 판은 그대로 두고 새 판을 **나란히** 설치한다고 알린 뒤 설치한다. 옛 판을 지우거나 바꾸지 않는다.
- Homebrew 가 없는 Mac 에 Homebrew 를 깔지 않는다(받아서 바로 실행하는 설치 스크립트다 → 3절 규칙).

## 3. 그 밖의 준비물
| 준비물 | 언제 필요 | 설치 |
|---|---|---|
| pip 꾸러미 (`No module named X`) | 이 나무의 카드·스크립트가 그 꾸러미를 부를 때 | Windows `python -m pip install --user X` · Mac·Linux `python3 -m pip install --user X` (이름이 다른 것: PIL → `pillow`, cv2 → `opencv-python`, yaml → `pyyaml`, fitz → `pymupdf`) |
| git | 저장소를 받거나 변경을 남길 때 | Windows `winget install -e --id Git.Git --accept-source-agreements --accept-package-agreements` · Mac `xcode-select --install` · Linux `sudo apt-get install -y git` |
| 한글 글꼴 (그림에 □ 가 찍힐 때) | 지도·차트 그림을 만들 때 | Windows·Mac 은 기본 글꼴을 쓴다(맑은 고딕, 애플 SD 고딕). Linux `sudo apt-get install -y fonts-noto-cjk` |

- [규칙] 꾸러미는 **이번 일에 필요한 것만** 설치한다. 한꺼번에 여러 개를 미리 깔지 않는다.
- [규칙] 묻지 않고 설치하는 꾸러미는 **이 나무의 카드·스크립트가 이름을 적어 둔 것과 위 표의 이름 대응**까지다. 그 밖(사용자가 받아 온 스크립트 등)은 PyPI 에서 이름을 확인하고, 확실하지 않으면 묻는다. 이름을 짐작해서 설치하지 않는다.
- [규칙] pip 가 `externally-managed-environment` 로 거절하면 가상환경을 만들어 거기에 설치하고 그 python 으로 돌린다: `python3 -m venv ~/.mucca-tree/venv` → `~/.mucca-tree/venv/bin/python -m pip install X`. `--break-system-packages` 는 쓰지 않는다. 이미 가상환경·conda 안이면 `--user` 를 뺀다.
- [규칙] 공식 배포처만 쓴다(winget·이미 있는 Homebrew·apt·PyPI·제작사 사이트). 검색으로 나온 낯선 내려받기 주소의 설치 파일은 받지 않는다. 받아서 바로 실행하는 설치 스크립트(`curl … | sh`, `irm … | iex`)는 묻고 한다.
- 유료이거나 계정·결제가 필요한 것(CAD 프로그램, 클라우드 서비스), 그리고 .NET 처럼 위 표에 없는 큰 실행 환경은 설치하지 않고 사용자에게 묻는다.

## 4. 막혔을 때 알리는 말
막히면 **무엇이, 어느 명령에서, 어떤 글자로** 막혔는지와 사용자가 할 일 하나를 적는다. "설치가 안 됩니다"로 끝내지 않는다.

| 나온 것 | 뜻 | 사용자에게 |
|---|---|---|
| 관리자 권한·UAC 창 | 설치에 승인이 필요 | "화면에 뜬 창에서 '예'를 눌러 주세요. 누르시면 이어서 하겠습니다." |
| `sudo` 가 암호를 물음 | 내가 암호를 넣을 수 없다 | "터미널에 이 한 줄을 직접 붙여 넣고 암호를 입력해 주세요: `<명령>`. 끝나면 '다 됐어'라고 말씀해 주세요." |
| Mac 의 개발자 도구 설치 창 | 사용자가 눌러야 하고 몇 분~수십 분 걸린다 | "뜬 창에서 '설치'를 누르고, 끝나면 알려 주세요." (이미 깔려 있으면 오류가 나는데, 그건 있다는 뜻이다) |
| 정책으로 차단·액세스 거부 | 회사 PC 가 설치를 막음 | "회사 PC 정책으로 막혔습니다. 전산 담당에게 Python 설치를 요청하시거나 개인 PC 에서 해 주세요." |
| 네트워크 오류·시간 초과 | 인터넷·프록시 문제 | "인터넷 연결을 확인하고 '다시'라고 말씀해 주세요." |
| 설치는 됐는데 여전히 못 찾음 | 경로가 아직 안 잡힘 | 1절 3번 순서대로. 마지막에만 닫고 다시 열어 달라고 한다 |

## 4-1. 브라우저에서 3D 가 안 보일 때 (그래픽 가속)
사용자가 "3D 나무가 안 보여요", "3D 를 그릴 수 없다고 나와요", "화면이 검게 나와요"처럼 말하면, 웹 페이지의 3D 그림 기능(WebGL)이 꺼져 있는 경우가 많다. 고장이 아니라 브라우저 설정이다.

1. **먼저 묻는다.** 브라우저 설정을 바꾸는 일이라 알아서 바꾸지 않는다. 이렇게 묻는다: 「브라우저의 그래픽 가속(하드웨어 가속)이 꺼져 있는 것 같습니다. 켜면 3D 화면이 보입니다. 켜는 곳을 안내해 드릴까요?」
2. **"예"라고 하면 순서를 한 번에 알려 준다.** 스위치는 사용자가 직접 누른다(Claude 가 대신 누르지 않는다).
   - 크롬: 주소창에 `chrome://settings/system` 을 붙여 넣고 Enter → 「가능한 경우 그래픽 가속 사용」을 켠다 → 「다시 시작」을 누른다.
   - 엣지: 주소창에 `edge://settings/system` → 「사용 가능한 경우 그래픽 가속 사용」을 켠다 → 「다시 시작」.
   - 웨일·브레이브 등 크롬 계열: 설정에서 "가속"을 검색하면 같은 스위치가 나온다.
   - 사파리(맥·아이폰): 따로 켜는 스위치가 없다. 기기와 브라우저를 최신으로 올리거나 크롬으로 열어 보게 한다.
3. **켰는데도 안 보이면** 아래를 차례로 묻고 안내한다.
   - 카카오톡·네이버·유튜브 앱 안에서 열었는가 → 오른쪽 위 메뉴의 「다른 브라우저로 열기」로 크롬·사파리에서 연다.
   - 원격 접속(원격 데스크톱)·가상 PC 인가 → 그 환경에서는 3D 가 막히는 일이 많다. 자기 PC 나 휴대폰으로 연다.
   - 회사 PC 인가 → 회사 정책으로 잠겨 있으면 스위치가 회색이다. 바꾸지 말고 전산 담당자에게 묻게 한다.
   - 그래도 안 되면 주소창에 `chrome://gpu` 를 열어 맨 위 표의 **WebGL** 줄 글자를 그대로 알려 달라고 한다. "Hardware accelerated" 가 아니면 그래픽 드라이버 업데이트(Windows 업데이트)를 권한다.
4. 3D 가 안 보여도 일은 된다고 알려 준다. 무카트리는 그림으로 대신 보이고, 플러그인·카드 쓰기는 3D 와 상관없다.
5. 알릴 때는 4절의 말투를 쓴다(무엇이 안 됐는지 한 줄 → 할 일 한 가지 → 그동안 할 수 있는 일).

## 4-2. 무카트리 새 카드 받기 (업데이트)
### 가. "무카트리 업데이트해 줘"라고 할 때
1. 터미널 명령 두 줄을 차례로 돌린다: `claude plugin marketplace update cowsdelete` → `claude plugin update mucca-tree@cowsdelete`
2. `claude` 명령이 없으면(데스크톱 앱만 쓰는 PC) 이렇게 한다. 도구함만 새로 고치거나 설치 명령만 다시 넣어서는 새 버전이 되지 않는다.
   - 먼저 지금 받기: `</>` 코드 탭 입력칸에 세 줄을 차례로 넣어 달라고 한다. `/plugin uninstall mucca-tree@cowsdelete` → `/plugin marketplace update cowsdelete` → `/plugin install mucca-tree@cowsdelete`. 이용 코드는 다른 폴더(`~/.mucca-tree`)에 있어 지워지지 않는다.
   - 받은 뒤: 다음부터 저절로 받게 아래 '나'를 켤지 한 번 묻는다.
3. 받은 버전 번호를 한 줄로 알리고, **새 대화를 열면 새 카드가 보인다**고 말한다.

### 나. "무카트리 자동 업데이트 켜 줘"라고 할 때 (처음 한 번)
1. [규칙] 사용자가 켜 달라고 했을 때만 한다. 사용자 폴더의 Claude Code 설정 파일 `~/.claude/settings.json`(Windows `%USERPROFILE%\.claude\settings.json`)에서 **아래 두 값만** 더한다.
2. 파일을 읽어 `settings.json.bak_<날짜>` 로 사본을 남긴다.
3. 두 값을 더한다. 다른 값은 그대로 둔다. `source` 는 PC 마다 모양이 다를 수 있으니(`github`/`repo` 또는 `git`/`url`) 고치지 않는다. `env` 가 이미 있으면 그 안에 한 줄만 더한다.
   - `extraKnownMarketplaces` → `cowsdelete` 에 `"autoUpdate": true`
   - `env` 에 `"FORCE_AUTOUPDATE_PLUGINS": "1"` — 프로그램 자동 업데이트가 꺼진 곳(`DISABLE_AUTOUPDATER=1`, 데스크톱 앱에서 이런 경우가 있었다)에서는 이 값이 없으면 플러그인도 업데이트되지 않는다.
```json
"env": { "FORCE_AUTOUPDATE_PLUGINS": "1" },
"extraKnownMarketplaces": {
  "cowsdelete": {
    "source": { "source": "github", "repo": "gbbj-10/cowsdelete-site" },
    "autoUpdate": true
  }
}
```
4. JSON 으로 다시 읽어 깨지지 않았는지 확인한다. 깨졌으면 사본으로 되돌린다.
5. 이렇게 알린다: "켰습니다. 앞으로 새 카드가 나오면 Claude Code 를 쓰는 동안 저절로 받아 두고, 다음에 열 때부터 보입니다. Claude 를 한 번 껐다 켜 주세요." 사용자가 자동 업데이트를 켜 둔 다른 도구함이 있으면 "그 도구함의 플러그인도 함께 저절로 업데이트됩니다"를 덧붙인다.
- `cowsdelete` 항목이 없으면 도구함 등록이 먼저다: `/plugin marketplace add gbbj-10/cowsdelete-site`
- 끄려면 `autoUpdate` 를 `false` 로 바꾼다. `FORCE_AUTOUPDATE_PLUGINS` 는 자동 업데이트를 켠 다른 도구함이 없을 때만 뺀다.
- 0.9.3 에서 이미 켠 사람은 `FORCE_AUTOUPDATE_PLUGINS` 가 빠져 있을 수 있다. 다시 켜 달라고 하면 빠진 값만 더한다.

## 5. 하지 않는 것
- 이미 있는 Python 을 지우거나 다른 판으로 바꾸지 않는다. 있는 것을 쓴다.
- 시스템 설정(실행 정책, PATH 를 영구히 바꾸기, 레지스트리)을 고치지 않는다. 이번 명령 한 번에만 전체 경로를 쓰는 것은 괜찮다.
- 비밀번호·관리자 암호를 대신 넣지 않는다.
- 브라우저 설정(그래픽 가속 등)을 묻지 않고 바꾸지 않는다. 실행 옵션을 붙여 브라우저를 대신 띄워 보안 설정을 돌아가지도 않는다(4-1절).
- 설치 허용 창을 건너뛰려고 Claude Code 의 권한 모드나 설정 파일을 바꾸지 않는다. 설정 파일은 사용자가 자동 업데이트를 켜 달라고 했을 때 4-2절의 두 값만 고친다.

## 변경 이력
| 날짜 | 변경 |
|---|---|
| 2026-12-08 | 신설 — 사용자 지시 "준비물도 자동으로 설치되게 해 주는 초보 길라잡이 역할이 BASIC 나무" |
| 2026-12-13 | 4-1절 브라우저 3D(그래픽 가속) — 켜도 되는지 먼저 묻고 켜는 곳 안내 (사용자 지시 "그림 기능을 켜도 되는지 질문을 던지는 지침을 BASIC 에") |
| 2026-12-26 | 4-2절 무카트리 새 카드 받기 — 업데이트와 자동 업데이트 켜기 (사용자 결정 "가+나") |
| 2026-12-26 | 4-2절 데스크톱 앱에서 자동 업데이트가 건너뛰어지던 문제 — `FORCE_AUTOUPDATE_PLUGINS` 더함, 앱만 쓰는 PC 는 지금 받기를 먼저 |
