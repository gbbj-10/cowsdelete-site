---
name: tool-setup
description: 준비물 설치 길잡이 — 일을 하다가 Python·pip 꾸러미·git 같은 준비물이 없으면 사용자에게 설치하라고 돌려보내지 않고 바로 설치하고 확인하는 법(Windows·Mac·Linux 명령, 설치 뒤 확인, 막혔을 때 알리는 말). "python 을 찾을 수 없습니다", "No module named", "command not found" 가 나올 때 읽는다.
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

## 5. 하지 않는 것
- 이미 있는 Python 을 지우거나 다른 판으로 바꾸지 않는다. 있는 것을 쓴다.
- 시스템 설정(실행 정책, PATH 를 영구히 바꾸기, 레지스트리)을 고치지 않는다. 이번 명령 한 번에만 전체 경로를 쓰는 것은 괜찮다.
- 비밀번호·관리자 암호를 대신 넣지 않는다.
- 설치 허용 창을 건너뛰려고 Claude Code 의 권한 모드나 설정 파일을 바꾸지 않는다.

## 변경 이력
| 날짜 | 변경 |
|---|---|
| 2026-12-08 | 신설 — 사용자 지시 "준비물도 자동으로 설치되게 해 주는 초보 길라잡이 역할이 BASIC 나무" |
