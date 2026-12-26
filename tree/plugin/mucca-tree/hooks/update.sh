#!/bin/sh
# 무카트리 BASIC — 새 카드(새 버전)가 나왔는지 하루 한 번 보고, 나왔으면 Claude 에게 한 줄 알린다. 스스로 설치하지는 않는다.
#   update.sh fetch : 뒤에서 돈다. 사이트의 버전 번호 파일(latest.txt)만 받아 ~/.mucca-tree/latest 에 적는다. 보내는 값은 없다.
#   update.sh say   : 적어 둔 번호가 지금 버전보다 높으면 알림을 낸다(하루 한 번). 인터넷을 쓰지 않아 켜는 속도에 영향이 없다.
# 끄기: 환경 변수 MUCCA_TREE_NO_UPDATE=1 또는 ~/.mucca-tree/no-update 파일. 설치 신호 끄기(no-report)를 해 두었으면 이것도 돌지 않는다.
d="$HOME/.mucca-tree"
case "$d" in *"$(printf '\r')"*) exit 0;; esac
[ -n "$MUCCA_TREE_NO_UPDATE$MUCCA_TREE_NO_REPORT" ] && exit 0
[ -e "$d/no-update" ] && exit 0
[ -e "$d/no-report" ] && exit 0
mkdir -p "$d" 2>/dev/null || exit 0
t=$(date +%Y%m%d 2>/dev/null); [ -n "$t" ] || exit 0
ver() { tr -d '\r' | head -n 1 | grep -E '^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$'; }   # 숫자.숫자.숫자 가 아니면 버린다

if [ "$1" = fetch ]; then
  [ "$(cat "$d/latest-day" 2>/dev/null)" = "$t" ] && exit 0
  command -v curl >/dev/null 2>&1 || exit 0
  printf %s "$t" > "$d/latest-day" 2>/dev/null || exit 0
  v=$(curl -fsS -m 8 --max-filesize 200 "https://cowsdelete.com/tree/plugin/latest.txt" 2>/dev/null | ver)
  [ -n "$v" ] && printf '%s\n' "$v" > "$d/latest"
  exit 0
fi

[ -s "$d/latest" ] || exit 0
[ "$(cat "$d/told-day" 2>/dev/null)" = "$t" ] && exit 0
new=$(ver < "$d/latest")
cur=$(sed -n 's/.*"version": *"\([0-9.]*\)".*/\1/p' "$CLAUDE_PLUGIN_ROOT/.claude-plugin/plugin.json" 2>/dev/null | ver)
[ -n "$new" ] && [ -n "$cur" ] || exit 0
printf '%s %s\n' "$cur" "$new" | awk '{split($1,a,".");split($2,b,".");for(i=1;i<=3;i++){if(b[i]+0>a[i]+0)exit 0;if(b[i]+0<a[i]+0)exit 1}exit 1}' || exit 0
printf %s "$t" > "$d/told-day" 2>/dev/null
printf '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"무카트리 BASIC 새 카드가 나왔다(지금 %s, 새 버전 %s). 사용자가 시킨 일을 먼저 하고, 첫 답의 맨 끝에 한 줄만 덧붙여 알린다: 무카트리 새 카드가 나왔습니다. \\"무카트리 업데이트해 줘\\" 라고 하시면 받아 드립니다. 사용자가 그렇게 말하기 전에는 업데이트하지 않는다. 방법은 mucca-tree:tool-setup 카드의 4-2절."}}\n' "$cur" "$new"
exit 0
