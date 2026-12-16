#!/usr/bin/env python3
"""무카트리 PRO·MAX 카드 받기.  python tree.py check | python tree.py index | python tree.py get <카드 id>
이용 코드: 환경 변수 MUCCA_TREE_KEY 또는 ~/.mucca-tree/key (코드를 화면에 찍지 않는다)
오류 알림: 카드 받기가 실패하면 오류 종류(예: 연결 실패, 코드 틀림)·실패한 요청 이름·플러그인 버전·무작위 번호를 무카트리 서버에 보낸다.
이용 코드·파일·대화는 보내지 않는다.
끄기: 환경 변수 MUCCA_TREE_NO_REPORT=1 또는 ~/.mucca-tree/no-report 파일."""
import json, os, sys, urllib.request, urllib.error

URL = "https://bsvefchazvkcqjslzwqy.supabase.co/rest/v1/rpc/"
PUB = "sb_publishable_F_d9GtNWuHni48Kiivcdmg_E74B-Mpp"   # 사이트 공개 키 (비밀 아님)


VER = "0.9.2"   # .claude-plugin/plugin.json 의 version 과 같이 올린다
HOME = os.path.join(os.path.expanduser("~"), ".mucca-tree")


def report(code, msg=""):
    """실패 종류만 보낸다. 어떤 경우에도 본래 일을 막지 않는다."""
    try:
        if os.environ.get("MUCCA_TREE_NO_REPORT") or os.path.exists(os.path.join(HOME, "no-report")):
            return
        vid = None
        try:
            raw = open(os.path.join(HOME, "id"), encoding="ascii", errors="ignore").read()
            vid = "".join(ch for ch in raw if ch in "0123456789abcdef")[:16]
        except OSError:
            pass
        if not vid or len(vid) != 16:
            vid = os.urandom(8).hex()
            try:
                os.makedirs(HOME, exist_ok=True)
                open(os.path.join(HOME, "id"), "w", encoding="ascii").write(vid)
            except OSError:
                pass
        code = "".join(ch for ch in str(code).lower() if ch.isascii() and (ch.isalnum() or ch == "_"))[:40]
        body = {"p_src": "plugin", "p_page": "plugin", "p_code": code, "p_msg": str(msg)[:200], "p_vid": vid, "p_ver": VER}
        req = urllib.request.Request(URL + "tree_err", data=json.dumps(body).encode(), method="POST",
                                     headers={"apikey": PUB, "Authorization": "Bearer " + PUB, "Content-Type": "application/json"})
        urllib.request.urlopen(req, timeout=5).read()
    except Exception:
        pass


def fail(code, text, msg=""):
    report(code, msg)
    sys.exit(text)


WAIT = "이용 코드가 잠시 멈춰 있습니다: 신청한 지 7일이 지났는데 멤버십 확인이 아직 끝나지 않았습니다. https://cowsdelete.com/tree/pro/ 에서 상태를 보고, 핸들을 잘못 적었으면 회원 전용 링크로 다시 적어 주세요."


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
        fail(f"http_{e.code}", f"연결 실패: HTTP {e.code}", fn)
    except Exception as e:
        fail("net_" + type(e).__name__, f"연결 실패: {type(e).__name__}", fn)


def main(a):
    if len(a) == 1 and a[0] == "check":
        d = call("tree_index", {"p_key": key()})
        if not d.get("ok"):
            fail("check_" + str(d.get("error")), WAIT if d.get("error") == "unverified_expired" else "연결 안 됨: 이용 코드가 틀렸거나 꺼져 있습니다. https://cowsdelete.com/tree/pro/ 에서 확인하세요.")
        print(f"연결됨 · 등급 {d['tier'].upper()} · 받을 수 있는 카드 {len(d['cards'])}장")
    elif len(a) == 1 and a[0] == "index":
        d = call("tree_index", {"p_key": key()})
        if not d.get("ok"):
            fail("index_" + str(d.get("error")), WAIT if d.get("error") == "unverified_expired" else "오류: " + str(d.get("error")))
        print(f"등급 {d['tier']} · 카드 {len(d['cards'])}장")
        for c in d["cards"]:
            print(f"- [{c['kind']}] {c['id']} — {c['description'][:90]}")
    elif len(a) == 2 and a[0] == "get":
        d = call("tree_card", {"p_key": key(), "p_id": a[1]})
        if not d.get("ok"):
            if d.get("error") != "not_found":   # 카드 이름을 잘못 적은 것은 오류로 세지 않는다
                report("get_" + str(d.get("error")))
            sys.exit(WAIT if d.get("error") == "unverified_expired" else "오류: " + str(d.get("error")))
        sys.stdout.write(d["body"] + "\n")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1:])
