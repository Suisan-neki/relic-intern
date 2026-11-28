"""全スクショをレビューし、正解データと照合して検出率・誤検出・費用・時間を出す。
例: python3 run_eval.py --model gpt-5.4-mini --prompt v1 --tag v1-mini
"""
import argparse, json, pathlib, concurrent.futures as cf
from review import review

ROOT = pathlib.Path(__file__).parent
GT = json.loads((ROOT / "ground_truth.json").read_text())
PRICE = {  # USD / 1M tokens (input, output) 2026-11-26 公式料金表で確認
    "gpt-5.5": (5.00, 30.00), "gpt-5.4": (2.50, 15.00), "gpt-5.4-mini": (0.75, 4.50),
    "gpt-5.4-nano": (0.20, 1.25), "gpt-5-mini": (0.25, 2.00), "gpt-4.1-mini": (0.40, 1.60),
    "gpt-6.1-terra": (1.00, 5.00), "gpt-6.2-sol": (2.00, 10.00), "gpt-6.2-astra": (8.00, 40.00), "gpt-6-luna": (0.10, 0.50),
}
USD_JPY = 155

def hit(f, g, strict):
    text = " ".join([f["quote"], f["location"], f["problem"]])
    if not any(m in text for m in g["match"]):
        return False
    return (f["rule_id"] in g["rules"]) if strict else True

def score(name, result):
    gts, fs = GT[name], result["findings"]
    req = [g for g in gts if not g.get("optional")]
    found_loose = [g["id"] for g in req if any(hit(f, g, False) for f in fs)]
    found_strict = [g["id"] for g in req if any(hit(f, g, True) for f in fs)]
    unmatched = [f for f in fs if not any(hit(f, g, False) for g in gts)]
    bad = [f for f in fs if any(m in f["quote"] for m in GT.get("_must_not", {}).get(name, []))]
    return {"required": len(req), "found_loose": len(found_loose), "found_strict": len(found_strict),
            "missed": [g["id"] for g in req if g["id"] not in found_loose],
            "findings": len(fs), "unmatched": len(unmatched),
            "must_not_hits": len(bad),
            "unmatched_high": sum(1 for f in unmatched if f["severity"] == "high"),
            "unmatched_items": [f"[{f['rule_id']}/{f['severity']}] {f['quote'] or f['location']} :: {f['problem']}" for f in unmatched]}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True); ap.add_argument("--prompt", default="v1")
    ap.add_argument("--tag", required=True); ap.add_argument("--effort", default="low")
    ap.add_argument("--detail", default="high"); ap.add_argument("--texts", action="store_true")
    ap.add_argument("--no-examples", action="store_true"); ap.add_argument("--project", default=None)
    ap.add_argument("--only", default=None)
    ap.add_argument("--set", default="all", choices=["all", "dev", "holdout"])
    ap.add_argument("--shots", default="shots", help="画像フォルダ（shots=PNG, shots_jpeg=縮小JPEG）")
    a = ap.parse_args()
    pr = json.loads(pathlib.Path(a.project).read_text()) if a.project else None
    out = ROOT / "runs" / a.tag; out.mkdir(parents=True, exist_ok=True)
    names = [n for n in GT if not n.startswith("_") and (not a.only or n in a.only.split(","))
             and (a.set == "all" or (a.set == "dev") == (int(n[:2]) <= 5))]
    def job(n):
        try:
            img = next((ROOT / a.shots).glob(f"{n}.*"))
            res, usage, sec = review(img, a.model, a.prompt, pr, a.effort, a.detail,
                                     a.texts, not a.no_examples)
            return n, res, usage, sec, None
        except Exception as e:
            return n, None, None, None, repr(e)
    with cf.ThreadPoolExecutor(5) as ex:
        results = list(ex.map(job, names))
    summary = {"model": a.model, "prompt": a.prompt, "effort": a.effort, "detail": a.detail, "texts": a.texts, "screens": {}}
    pin, pout = PRICE.get(a.model, (0, 0))
    tot_req = tot_l = tot_s = tot_bad = tot_un = 0; cost = 0; secs = []
    for n, res, usage, sec, err in results:
        if err:
            summary["screens"][n] = {"error": err}; print(n, "ERROR", err); continue
        (out / f"{n}.json").write_text(json.dumps(res, ensure_ascii=False, indent=2))
        s = score(n, res); s["usage"] = usage; s["sec"] = round(sec, 1)
        c = (usage["input"] * pin + usage["output"] * pout) / 1e6 * USD_JPY; s["yen"] = round(c, 2)
        summary["screens"][n] = s
        tot_req += s["required"]; tot_l += s["found_loose"]; tot_s += s["found_strict"]; tot_bad += s["must_not_hits"]; tot_un += s["unmatched"]; cost += c; secs.append(sec)
    summary["total"] = {"recall_loose": f"{tot_l}/{tot_req}", "recall_strict": f"{tot_s}/{tot_req}", "must_not_hits": tot_bad, "unmatched": tot_un,
                        "yen": round(cost, 1), "avg_sec": round(sum(secs) / max(len(secs), 1), 1),
                        "max_sec": round(max(secs or [0]), 1)}
    (out / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2))
    print(f"== {a.tag} ({a.model}, {a.prompt}, effort={a.effort})")
    for n, s in summary["screens"].items():
        if "error" in s: continue
        print(f"{n}: loose {s['found_loose']}/{s['required']} strict {s['found_strict']}/{s['required']} "
              f"findings={s['findings']} NG={s['must_not_hits']} unmatched={s['unmatched']}(high {s['unmatched_high']}) "
              f"missed={s['missed']} {s['sec']}s ¥{s['yen']}")
    print("TOTAL", summary["total"])

if __name__ == "__main__":
    main()
