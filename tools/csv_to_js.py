# ==========================================================
# 문제 CSV → JS 변환기
#   data/quiz-이름.csv  →  js/quiz-data-이름.js
# 사용법: 과학 폴더의 "문제반영.bat" 을 더블클릭하거나
#         python tools/csv_to_js.py
#
# CSV 열: 묶음, 묶음제목, 문제, 보기1, 보기2, 보기3, 보기4, 정답, 해설, 오답풀이
#   - 정답은 1~4 (보기 번호)
#   - 오답풀이(선택): 다른 보기가 왜 틀렸는지. 비워 두면 해설만 보여요.
#   - 엑셀에서 저장할 때는 "CSV UTF-8(쉼표로 분리)" 형식으로 저장해요.
# ==========================================================
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "js"
COLS = ["묶음", "묶음제목", "문제", "보기1", "보기2", "보기3", "보기4", "정답", "해설"]


def read_csv(path):
    """엑셀이 UTF-8 이나 ANSI(CP949) 중 무엇으로 저장했든 읽어요."""
    for enc in ("utf-8-sig", "cp949"):
        try:
            with open(path, encoding=enc, newline="") as f:
                return list(csv.DictReader(f))
        except UnicodeDecodeError:
            continue
    raise ValueError("글자 인코딩을 읽을 수 없어요. 'CSV UTF-8' 형식으로 저장해 주세요.")


def convert(path):
    rows = read_csv(path)
    errors = []
    if rows:
        missing = [c for c in COLS if c not in rows[0]]
        if missing:
            return None, [f"열이 없어요: {', '.join(missing)}"]

    sets = {}
    for n, r in enumerate(rows, start=2):  # 1행은 제목줄
        r = {k: (v or "").strip() for k, v in r.items() if k}
        if not any(r.values()):
            continue  # 빈 줄은 건너뛰기
        where = f"{n}행"
        options = [r[f"보기{i}"] for i in range(1, 5)]
        if not r["묶음"]:
            errors.append(f"{where}: 묶음이 비어 있어요.")
        if not r["문제"]:
            errors.append(f"{where}: 문제가 비어 있어요.")
        if any(not o for o in options):
            errors.append(f"{where}: 보기 4개를 모두 채워 주세요.")
        if r["정답"] not in ("1", "2", "3", "4"):
            errors.append(f"{where}: 정답은 1~4 중 하나여야 해요. (지금: '{r['정답']}')")
            continue
        s = sets.setdefault(r["묶음"], {"title": r["묶음제목"] or "🧩 문제", "items": []})
        s["items"].append({
            "q": r["문제"],
            "options": options,
            "answer": int(r["정답"]) - 1,
            "explain": r["해설"],
            "wrong": r.get("오답풀이", ""),
        })
    return sets, errors


def main():
    csv_files = sorted(DATA.glob("quiz-*.csv"))
    if not csv_files:
        print("data 폴더에 quiz-이름.csv 파일이 없어요.")
        return 1

    failed = False
    for path in csv_files:
        name = path.stem[len("quiz-"):]
        sets, errors = convert(path)
        if errors:
            failed = True
            print(f"✗ {path.name} — 고칠 곳이 있어 반영하지 않았어요.")
            for e in errors:
                print(f"    - {e}")
            continue

        out = OUT / f"quiz-data-{name}.js"
        body = json.dumps(sets, ensure_ascii=False, indent=2)
        out.write_text(
            "// ⚠ 자동으로 만들어진 파일이에요. 직접 고치지 말고\n"
            f"//   data/{path.name} 를 고친 뒤 문제반영.bat 을 실행하세요.\n"
            f"const QUIZ_SETS = {body};\n",
            encoding="utf-8",
        )
        summary = ", ".join(f"{k} {len(v['items'])}개" for k, v in sets.items())
        print(f"✓ {path.name} → js/{out.name}  ({summary})")

    return 1 if failed else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
