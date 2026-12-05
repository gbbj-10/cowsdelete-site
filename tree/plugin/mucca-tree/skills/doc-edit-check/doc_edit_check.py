"""지침·도구 수정 전후 검사기 (무카의 두뇌 doc-edit-check 카드)
사용: python3 doc_edit_check.py <수정 전 파일> <수정 후 파일> [같이 보는 파일 ...]
- 수정 전에 있던 [규칙]·가설·표·목록 줄이 수정 후(또는 같이 보는 파일 — 옮겨 간 문서·옛 방식 보관소)에 남아 있는지 본다.
- 남아 있지 않은 줄 = '사라진 줄' → 의도한 삭제인지 하나씩 판정한다.
- 변경 이력 줄이 늘었는지, 글자 수 변화도 보여 준다.
비교는 핵심 낱말(숫자·영문·한글 2자 이상)이 TH(기본 60%) 이상 겹치면 '남아 있음'으로 본다."""
import os, re, sys

TH = float(os.environ.get("TH", "0.6"))  # 낱말 겹침 기준. 말을 바꿔 옮긴 줄은 눈으로 확인


def units(text):
    out = []
    for ln in text.splitlines():
        s = ln.strip()
        if s and re.search(r'\[규칙\]|가설|^\||^- ', s) and len(s) > 15:
            out.append(s)
    return out


def toks(s):
    return set(re.findall(r'[0-9A-Za-z_.%-]{2,}|[가-힣]{2,}', s))


def kept(u, pool):
    t = toks(u)
    if not t:
        return True
    return any(len(t & p) / len(t) >= TH for p in pool)


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    before, after = read(argv[1]), read(argv[2])
    others = "".join(read(f) for f in argv[3:])
    pool = [toks(x) for x in units(after + "\n" + others)]
    lost = [u for u in units(before) if not kept(u, pool)]
    print(f"글자 수: {len(before)} → {len(after)} ({len(after) - len(before):+d})")
    print(f"수정 전 규칙·표·목록 줄 {len(units(before))}개 중 사라진 줄 {len(lost)}개")
    for u in lost:
        print("  ✗", u[:160])
    hist = lambda t: len(re.findall(r'^\| 20\d\d-\d\d-\d\d', t, re.M))
    print(f"변경 이력 줄: {hist(before)} → {hist(after)}", "(늘지 않음 ⚠)" if hist(after) <= hist(before) else "")
    return 1 if lost else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
