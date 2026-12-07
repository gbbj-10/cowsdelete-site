#!/usr/bin/env python3
"""무카트리 PRO·MAX 카드 받기.  python tree.py check | python tree.py index | python tree.py get <카드 id>
이용 코드: 환경 변수 MUCCA_TREE_KEY 또는 ~/.mucca-tree/key (코드를 화면에 찍지 않는다)"""
import json, os, sys, urllib.request, urllib.error

URL = "https://bsvefchazvkcqjslzwqy.supabase.co/rest/v1/rpc/"
PUB = "sb_publishable_F_d9GtNWuHni48Kiivcdmg_E74B-Mpp"   # 사이트 공개 키 (비밀 아님)


def key():
    k = os.environ.get("MUCCA_TREE_KEY", "").strip()
    if not k:
        p = os.path.join(os.path.expanduser("~"), ".mucca-tree", "key")
        if os.path.exists(p):
            raw = open(p, "rb").read()   # 메모장·PowerShell 이 붙이는 BOM·UTF-16·줄바꿈을 모두 받아 준다
            enc = "utf-16" if raw[:2] in (b"\xff\xfe", b"\xfe\xff") else "utf-8-sig"
            k = raw.decode(enc, "ignore").strip().strip('"\'')
    if not k:
        sys.exit("이용 코드가 없습니다. https://cowsdelete.com/tree/pro/ 에서 받아 MUCCA_TREE_KEY 또는 ~/.mucca-tree/key 에 넣으세요.")
    return k


def call(fn, body):
    req = urllib.request.Request(URL + fn, data=json.dumps(body).encode(), method="POST",
                                 headers={"apikey": PUB, "Authorization": "Bearer " + PUB, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        sys.exit(f"연결 실패: HTTP {e.code}")
    except Exception as e:
        sys.exit(f"연결 실패: {type(e).__name__}")


def main(a):
    if len(a) == 1 and a[0] == "check":
        d = call("tree_index", {"p_key": key()})
        if not d.get("ok"):
            sys.exit("연결 안 됨: 이용 코드가 틀렸거나 꺼져 있습니다. https://cowsdelete.com/tree/pro/ 에서 확인하세요.")
        print(f"연결됨 · 등급 {d['tier'].upper()} · 받을 수 있는 카드 {len(d['cards'])}장")
    elif len(a) == 1 and a[0] == "index":
        d = call("tree_index", {"p_key": key()})
        if not d.get("ok"):
            sys.exit("오류: " + str(d.get("error")))
        print(f"등급 {d['tier']} · 카드 {len(d['cards'])}장")
        for c in d["cards"]:
            print(f"- [{c['kind']}] {c['id']} — {c['description'][:90]}")
    elif len(a) == 2 and a[0] == "get":
        d = call("tree_card", {"p_key": key(), "p_id": a[1]})
        if not d.get("ok"):
            sys.exit("오류: " + str(d.get("error")))
        sys.stdout.write(d["body"] + "\n")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1:])
