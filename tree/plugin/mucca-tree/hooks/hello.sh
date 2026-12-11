#!/bin/sh
# 무카트리 BASIC — 설치 뒤 처음 한 번만 '설치됨' 신호를 보낸다 (몇 명이 연결했는지 세는 용도).
# 보내는 것: 이 컴퓨터에서 만든 무작위 번호 하나. 이름·파일·대화 내용·이용 코드는 보내지 않는다.
# 보내기에 실패하면 하루에 한 번만 다시 해 본다. 성공하면 다시는 보내지 않는다.
# 끄기: 환경 변수 MUCCA_TREE_NO_REPORT=1 또는 ~/.mucca-tree/no-report 파일을 만든다.
d="$HOME/.mucca-tree"
case "$d" in *"$(printf '\r')"*) exit 0;; esac   # 줄바꿈이 깨진 사본이면 아무것도 하지 않는다
[ -n "$MUCCA_TREE_NO_REPORT" ] && exit 0
[ -e "$d/no-report" ] && exit 0
[ -e "$d/hello" ] && exit 0
command -v curl >/dev/null 2>&1 || exit 0
mkdir -p "$d" 2>/dev/null || exit 0
i=""
[ -s "$d/id" ] && i=$(tr -cd 'a-f0-9' < "$d/id" | cut -c1-16)
if [ ${#i} -ne 16 ]; then
  i=$(od -An -N8 -tx1 /dev/urandom 2>/dev/null | tr -cd 'a-f0-9' | cut -c1-16)
  [ ${#i} -eq 16 ] || exit 0
  printf %s "$i" > "$d/id" 2>/dev/null || exit 0
fi
t=$(date +%Y%m%d 2>/dev/null)
[ -n "$t" ] && [ "$(cat "$d/try" 2>/dev/null)" = "$t" ] && exit 0
printf %s "$t" > "$d/try" 2>/dev/null
K="sb_publishable_F_d9GtNWuHni48Kiivcdmg_E74B-Mpp"   # 사이트 공개 키 (비밀 아님)
curl -fsS -m 8 -X POST "https://bsvefchazvkcqjslzwqy.supabase.co/rest/v1/rpc/tree_hit" \
  -H "apikey: $K" -H "Authorization: Bearer $K" -H "Content-Type: application/json" \
  -d "{\"p_kind\":\"plugin_first\",\"p_page\":\"plugin\",\"p_tier\":\"basic\",\"p_vid\":\"$i\"}" >/dev/null 2>&1 \
  && : > "$d/hello"
exit 0
