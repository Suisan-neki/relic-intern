"""複数画面の書き起こし（texts）を受け取り、画面をまたぐ表記ゆれをテキストだけで点検する。"""
import json, sys, time, pathlib
from openai import OpenAI

INSTR = """あなたは、同じサービスの複数の画面を点検するレビュアーです。
各画面に表示されている文字列が渡されます。画面をまたいで、同じものを別の言葉で呼んでいる箇所（表記ゆれ）を見つけてください。
- 同じ対象・同じ操作を指しているのに言葉が違うものだけを指摘する。違うものを指している場合は指摘しない。
- 1つの画面の中だけで起きているゆれも、ほかの画面と合わせて1件にまとめてよい。
- variants には実際に画面に出ている言葉を、screens にはその言葉が出ている画面名を書く。
- recommended には統一先の言葉を1つ書き、reason に理由を1文で書く。
- 日本語で書く。"""
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["cross_findings"], "properties": {
    "cross_findings": {"type": "array", "items": {"type": "object", "additionalProperties": False,
        "required": ["concept", "variants", "recommended", "reason"],
        "properties": {
            "concept": {"type": "string"},
            "variants": {"type": "array", "items": {"type": "object", "additionalProperties": False,
                "required": ["text", "screens"], "properties": {"text": {"type": "string"}, "screens": {"type": "array", "items": {"type": "string"}}}}},
            "recommended": {"type": "string"}, "reason": {"type": "string"}}}}}}

def cross_check(screens, model="gpt-6.2-sol"):
    body = "\n\n".join(f"## 画面: {name}\n" + "\n".join(f"- {t}" for t in texts) for name, texts in screens)
    t0 = time.time()
    r = OpenAI().responses.create(model=model, instructions=INSTR, input=body, reasoning={"effort": "low"},
        text={"format": {"type": "json_schema", "name": "cross_review", "schema": SCHEMA, "strict": True}})
    return json.loads(r.output_text), {"input": r.usage.input_tokens, "output": r.usage.output_tokens}, time.time() - t0

if __name__ == "__main__":
    run = pathlib.Path(sys.argv[1]); names = sys.argv[2].split(",")
    screens = [(n, json.loads((run / f"{n}.json").read_text())["texts"]) for n in names]
    res, usage, sec = cross_check(screens)
    print(json.dumps(res, ensure_ascii=False, indent=1)); print(usage, round(sec, 1), "s")
