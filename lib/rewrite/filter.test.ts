// 実行: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { filterSuggestions, parseSuggestions } from "./filter.ts";
import type { RewriteSuggestion } from "./types.ts";

const s = (original: string, rewritten: string): RewriteSuggestion => ({ original, rewritten, category: "metaphor", reason: "理由" });
const none = { projectRules: null, medicalAd: false };

test("形が崩れた出力は null にする", () => {
  assert.equal(parseSuggestions("not json"), null);
  assert.equal(parseSuggestions({ suggestions: [{ original: "a", rewritten: "b", category: "unknown", reason: "" }] }), null);
  assert.deepEqual(parseSuggestions('{"suggestions":[]}'), []);
});

test("入力にない文言、書き直していない案、重複は捨てる", () => {
  const texts = ["あなたに寄り添う家計簿", "保存"];
  const r = filterSuggestions(
    [s("存在しない文言", "x"), s("保存", "保存"), s("あなたに寄り添う家計簿", "毎日の支出を記録できる家計簿"), s("あなたに寄り添う家計簿", "別案")],
    texts,
    none,
  );
  assert.deepEqual(r.suggestions.map((x) => x.rewritten), ["毎日の支出を記録できる家計簿"]);
  assert.deepEqual(r.blocked, []);
});

test("プロジェクトで使わないと決めた言葉が入る案は表示しない", () => {
  const pr = { name: "p", banned_terms: [{ term: "ユーザー" }], preferred_terms: [], notes: [] };
  const r = filterSuggestions([s("あなたの毎日に寄り添う", "ユーザーの毎日を支える")], ["あなたの毎日に寄り添う"], { projectRules: pr, medicalAd: false });
  assert.equal(r.suggestions.length, 0);
  assert.equal(r.blocked.length, 1);
});

test("医療広告のチェックがオンなら、ガイドラインに新しく当たる案は表示しない", () => {
  const texts = ["心に寄り添う、やさしい治療"];
  const bad = s("心に寄り添う、やさしい治療", "絶対安全で痛みのない治療");
  assert.equal(filterSuggestions([bad], texts, { projectRules: null, medicalAd: true }).blocked.length, 1);
  // オフなら医療広告では絞り込まない
  assert.equal(filterSuggestions([bad], texts, none).suggestions.length, 1);
  // 当たらない案はそのまま残す
  const ok = s("心に寄り添う、やさしい治療", "一人ひとりの状態に合わせて説明してから治療します");
  assert.equal(filterSuggestions([ok], texts, { projectRules: null, medicalAd: true }).suggestions.length, 1);
});

test("元の文言がすでにガイドラインに当たっている場合は、新しく増えたときだけ止める", () => {
  const texts = ["自由診療です。究極の美を追求します"];
  const r = filterSuggestions([s(texts[0], "自由診療です。理想の仕上がりを目指します")], texts, { projectRules: null, medicalAd: true });
  assert.equal(r.suggestions.length, 1);
});
