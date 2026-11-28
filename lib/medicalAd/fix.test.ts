// 実行: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { filterFixes, fixTargets, parseFixes } from "./fix.ts";

const texts = [
  "さくら美容クリニック",
  "地域No.1の実績！著名人も多数来院",
  "絶対安全な手術で、理想の目元へ。",
  "※自由診療です",
  "患者満足度98％",
  "ご予約 0120-000-000",
];
const fix = (original: string, rewritten: string, needs_info = "", ai_style = "none") => ({ original, rewritten, needs_info, ai_style, reason: "理由" });
const slopTexts = [...texts, "あなたの毎日に寄り添い、美しさを紡ぎます"];

test("表現のルールに当たった行だけを対象にし、記載漏れのルールは対象にしない", () => {
  const lines = fixTargets(texts).map((t) => t.line);
  assert.deepEqual(lines, ["地域No.1の実績！著名人も多数来院", "絶対安全な手術で、理想の目元へ。"]);
  // 「※自由診療です」は費用やリスクの記載漏れ（disclosure）なので、言い換えの対象にしない
  assert.ok(!lines.includes("※自由診療です"));
});

test("形が崩れた出力は null にする", () => {
  assert.equal(parseFixes("not json"), null);
  assert.equal(parseFixes({ fixes: [{ original: "a" }] }), null);
  assert.deepEqual(parseFixes('{"fixes":[]}'), []);
});

test("ルールに当たらなくなった案だけを表示する", () => {
  const r = filterFixes([fix("絶対安全な手術で、理想の目元へ。", "理想の目元を目指す手術です。")], texts, fixTargets(texts), null);
  assert.equal(r.suggestions.length, 1);
  assert.deepEqual(r.suggestions[0].resolved, ["絶対的な安全性・成功の表現"]);
});

test("言い換えた案にルールの表現が残る案は表示しない", () => {
  const r = filterFixes([fix("絶対安全な手術で、理想の目元へ。", "必ず成功する手術で、理想の目元へ。")], texts, fixTargets(texts), null);
  assert.equal(r.suggestions.length, 0);
  assert.equal(r.blocked.length, 1);
});

test("対象でない行の案と重複は捨てる", () => {
  const r = filterFixes(
    [fix("さくら美容クリニック", "さくらクリニック"), fix("絶対安全な手術で、理想の目元へ。", "理想の目元を目指す手術です。"), fix("絶対安全な手術で、理想の目元へ。", "別案")],
    texts,
    fixTargets(texts),
    null,
  );
  assert.deepEqual(r.suggestions.map((s) => s.original), ["絶対安全な手術で、理想の目元へ。"]);
});

test("言い換えで直せない行は、書き手に確認する点として返す", () => {
  const r = filterFixes([fix("地域No.1の実績！著名人も多数来院", "", "この行は削除を検討してください")], texts, fixTargets(texts), null);
  assert.equal(r.suggestions.length, 0);
  assert.deepEqual(r.needsInfo, [{ original: "地域No.1の実績！著名人も多数来院", question: "この行は削除を検討してください" }]);
});

test("プロジェクトで使わないと決めた言葉が入る案は表示しない", () => {
  const pr = { name: "p", banned_terms: [{ term: "施術" }], preferred_terms: [], notes: [] };
  const r = filterFixes([fix("絶対安全な手術で、理想の目元へ。", "理想の目元を目指す施術です。")], texts, fixTargets(texts), pr);
  assert.equal(r.blocked.length, 1);
});

test("AIっぽい言い回しだけを直した案も出す", () => {
  const r = filterFixes([fix("あなたの毎日に寄り添い、美しさを紡ぎます", "一人ひとりの希望をうかがって治療を提案します", "", "metaphor")], slopTexts, fixTargets(slopTexts), null);
  assert.equal(r.suggestions.length, 1);
  assert.equal(r.suggestions[0].aiStyle, "metaphor");
  assert.deepEqual(r.suggestions[0].resolved, []);
});

test("ルールに当たらず、AIっぽさも直していない案は捨てる", () => {
  const r = filterFixes([fix("さくら美容クリニック", "さくらクリニック")], slopTexts, fixTargets(slopTexts), null);
  assert.equal(r.suggestions.length, 0);
});

test("AIっぽさを直した案に医療広告の違反が入ったら出さない", () => {
  const r = filterFixes([fix("あなたの毎日に寄り添い、美しさを紡ぎます", "絶対安全な治療で美しくなれます", "", "metaphor")], slopTexts, fixTargets(slopTexts), null);
  assert.equal(r.suggestions.length, 0);
  assert.equal(r.blocked.length, 1);
});

test("医療広告とAIっぽさを1つの案で同時に直せる", () => {
  const r = filterFixes([fix("絶対安全な手術で、理想の目元へ。", "二重まぶた埋没法のご案内", "", "exaggeration")], texts, fixTargets(texts), null);
  assert.equal(r.suggestions[0].resolved.length, 1);
  assert.equal(r.suggestions[0].aiStyle, "exaggeration");
});
