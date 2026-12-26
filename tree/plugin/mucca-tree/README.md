# 무카트리 BASIC (Claude Code 플러그인)

제도·설계 일을 AI 와 할 때 쓰는 기본 지침 카드 묶음입니다. 카드 = 스킬. 평소에는 이름·설명 한 줄만 읽히고, 그 일을 할 때만 본문을 펼칩니다.

```
/plugin marketplace add gbbj-10/cowsdelete-site
/plugin install mucca-tree@cowsdelete
```

위 두 줄은 Claude Code 입력칸(Claude 데스크톱 앱은 `</>` 코드 탭)에 넣습니다. 새 카드를 저절로 받으려면 Claude 에게 "무카트리 자동 업데이트 켜 줘"라고 한 번 말합니다. (0.9.3 에서 켠 분은 0.9.4 를 받은 뒤 한 번 더 말해 주세요. 데스크톱 앱에서 필요할 수 있는 값이 빠져 있었습니다)

카드: agent-eval, browser-access, doc-edit-check, dwg-read-acadsharp, instruction-design, number-check, pdf-to-cad-import-limits, pro-cards, report-map, role-card, tool-setup, usage-limit, work-basics

소개·나무 화면: https://cowsdelete.com/tree/

## 서버에 보내는 것 (0.9.0 부터)
- 설치 신호: 플러그인을 넣고 Claude 를 처음 켤 때, 이 컴퓨터에서 만든 무작위 번호 하나를 보냅니다(몇 명이 쓰는지 세는 용도). 한 번 보내지면 다시 보내지 않습니다.
- 새 카드 확인(0.9.3 부터): 하루 한 번 cowsdelete.com 에서 최신 버전 번호만 받아 옵니다. 보내는 값은 없습니다. 새 카드가 있으면 Claude 가 한 줄로 알리고, 스스로 설치하지는 않습니다. (Windows 는 Git for Windows 의 Git Bash 가 있을 때 돕니다)
- 오류 알림: PRO·MAX 카드 받기(tree.py)가 실패하면 오류 종류, 실패한 요청 이름, 플러그인 버전, 같은 무작위 번호를 보냅니다.
- 이름·파일·대화 내용·이용 코드는 보내지 않습니다. 인터넷 통신이라 접속 주소(IP)와 프로그램 종류는 서버 쪽에 보이지만, 설치 신호·오류 알림에서는 이를 적어 두지 않습니다. PRO·MAX 카드 받기에서는 이용 코드를 여럿이 나눠 쓰는지 보려고 접속 주소를 알아볼 수 없게 바꾼 값을 기록합니다.
- 끄기: Windows PowerShell 에서 `setx MUCCA_TREE_NO_REPORT 1` 을 치고 Claude 를 다시 켭니다. Mac·Linux 는 `mkdir -p ~/.mucca-tree && touch ~/.mucca-tree/no-report`. 이렇게 끄면 설치 신호·오류 알림·새 카드 확인이 모두 꺼지고, 다른 기능은 그대로입니다. 새 카드 확인만 끄려면 `MUCCA_TREE_NO_UPDATE` 를 1 로 하거나 `~/.mucca-tree/no-update` 파일을 만듭니다.

라이선스: MIT (자유 이용) — https://github.com/gbbj-10/cowsdelete-site/blob/main/LICENSE
