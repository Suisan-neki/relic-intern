"""スクショ1枚をレビューして JSON を返す。プロンプトとスキーマはここで組み立てる。"""
import base64, json, pathlib, time
from openai import OpenAI

ROOT = pathlib.Path(__file__).parent
RULES = json.loads((ROOT / "rules.json").read_text())
RULE_IDS = [r["id"] for r in RULES["rules"]]

def rules_text(include_examples=True):
    lines = []
    for r in RULES["rules"]:
        if r["id"] == "PJ-01":
            continue
        s = f"- {r['id']} {r['title']}: {r['detail']}"
        if include_examples and r["examples"]:
            s += " 例: " + " / ".join(f"「{e}」" for e in r["examples"])
        lines.append(s)
    return "\n".join(lines)

def project_rules_text(pr, terms_in_prompt=True):
    if not pr:
        return "なし"
    out = []
    if not terms_in_prompt:
        pr = {"notes": pr.get("notes", [])}
        if not pr["notes"]:
            return "なし"
    for t in pr.get("banned_terms", []):
        out.append(f"- 「{t['term']}」は使わない。" + (f"理由: {t['reason']}" if t.get("reason") else ""))
    for t in pr.get("preferred_terms", []):
        out.append(f"- 「{'」「'.join(t['avoid'])}」ではなく「{t['use']}」に統一する。")
    for n in pr.get("notes", []):
        out.append(f"- {n}")
    out.append("これらに反する箇所は rule_id を PJ-01 として指摘する。")
    return "\n".join(out)

def schema(with_texts=False):
    finding = {
        "type": "object", "additionalProperties": False,
        "required": ["rule_id", "severity", "needs_confirmation", "quote", "location", "problem", "suggestion", "suggested_text"],
        "properties": {
            "rule_id": {"type": "string", "enum": RULE_IDS},
            "severity": {"type": "string", "enum": ["high", "medium", "low"]},
            "needs_confirmation": {"type": "boolean"},
            "quote": {"type": "string"},
            "location": {"type": "string"},
            "problem": {"type": "string"},
            "suggestion": {"type": "string"},
            "suggested_text": {"type": ["string", "null"]},
        },
    }
    props = {
        "screen_purpose": {"type": "string", "description": "この画面で利用者が何をするかの推定（1文）"},
        "findings": {"type": "array", "items": finding},
    }
    if with_texts:
        props["texts"] = {"type": "array", "items": {"type": "string"},
                          "description": "画面に写っている文字列を上から順に書き写したもの"}
    return {"type": "object", "additionalProperties": False, "required": list(props), "properties": props}

def build_instructions(prompt_version, project_rules=None, include_examples=True):
    tpl = (ROOT / "prompts" / f"{prompt_version}.md").read_text()
    terms_in_prompt = prompt_version in ("v1", "v2")
    return tpl.replace("{{RULES}}", rules_text(include_examples)).replace(
        "{{PROJECT_RULES}}", project_rules_text(project_rules, terms_in_prompt))

def check_terms(texts, pr):
    """texts（書き起こし）に対して、使わない言葉と統一する表記を文字列照合する。AIは使わない。"""
    out = []
    if not pr:
        return out
    for t in pr.get("banned_terms", []):
        hits = [x for x in texts if t["term"] in x]
        if hits:
            out.append({"rule_id": "PJ-01", "severity": "medium", "needs_confirmation": False, "quote": hits[0],
                        "location": f"{len(hits)}か所: " + " / ".join(hits[:5]),
                        "problem": f"プロジェクトのルールで使わないと決めた「{t['term']}」が使われています。" + (f"（理由: {t['reason']}）" if t.get("reason") else ""),
                        "suggestion": f"「{t['term']}」を使わない表現に書き換えます。", "suggested_text": None, "source": "term_check"})
    for t in pr.get("preferred_terms", []):
        for a in t["avoid"]:
            hits = [x for x in texts if a in x and t["use"] not in x.replace(a, "")]
            if hits:
                out.append({"rule_id": "PJ-01", "severity": "low", "needs_confirmation": False, "quote": hits[0],
                            "location": f"{len(hits)}か所: " + " / ".join(hits[:5]),
                            "problem": f"表記を「{t['use']}」に統一するルールですが、「{a}」が使われています。",
                            "suggestion": f"「{a}」を「{t['use']}」に置き換えます。", "suggested_text": hits[0].replace(a, t["use"]), "source": "term_check"})
    return out

def review(image_path, model, prompt_version="v1", project_rules=None, effort="low", detail="high",
           with_texts=False, include_examples=True):
    client = OpenAI()
    b64 = base64.b64encode(pathlib.Path(image_path).read_bytes()).decode()
    mime = "image/jpeg" if str(image_path).endswith((".jpg", ".jpeg")) else "image/png"
    kwargs = {}
    if model.startswith(("gpt-5", "gpt-6", "o")):
        kwargs["reasoning"] = {"effort": effort}
    t0 = time.time()
    resp = client.responses.create(
        model=model,
        instructions=build_instructions(prompt_version, project_rules, include_examples),
        input=[{"role": "user", "content": [
            {"type": "input_text", "text": "この画面を点検してください。"},
            {"type": "input_image", "image_url": f"data:{mime};base64,{b64}", "detail": detail},
        ]}],
        text={"format": {"type": "json_schema", "name": "screen_review", "schema": schema(with_texts), "strict": True}},
        **kwargs,
    )
    elapsed = time.time() - t0
    u = resp.usage
    usage = {"input": u.input_tokens, "output": u.output_tokens,
             "reasoning": getattr(u.output_tokens_details, "reasoning_tokens", 0) if u.output_tokens_details else 0}
    result = json.loads(resp.output_text)
    if with_texts:
        result["findings"] += check_terms(result.get("texts", []), project_rules)
    return result, usage, elapsed

