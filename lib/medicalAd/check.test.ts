// 実行: npm test（Node の型の除去で直接動かす。Next.js のビルドには含まれない）
import { test } from "node:test";
import assert from "node:assert/strict";
import { check, checkTexts } from "./check.ts";
import { medicalAdRulePack as pack } from "./rules.ts";

const ids = (text: string) => check(text, pack).map((f) => f.ruleId);

test("ガイドラインの具体例を検出する", () => {
  assert.ok(ids("絶対安全な手術です！").includes("false-absolute-safety"));
  assert.ok(ids("どんなに難しい症例でも必ず成功します").includes("false-absolute-safety"));
  assert.ok(ids("厚生労働省の認可した皮膚科専門医").includes("false-mhlw-specialist"));
  assert.ok(ids("当院は県内一の医師数を誇ります。").includes("comparative-superlative"));
  assert.ok(ids("著名人も当院で治療を受けております。").includes("comparative-celebrity"));
  assert.ok(ids("知事の許可を取得した病院です！").includes("exaggerated-permission"));
  assert.ok(ids("比較的安全な手術です。").includes("exaggerated-relative-safety"));
  assert.ok(ids("今ならキャンペーン実施中！").includes("dignity-price-emphasis"));
  assert.ok(ids("無料相談をされた方全員にプレゼント").includes("dignity-gift"));
  assert.ok(ids("医薬品「ナオール錠」を処方できます。").includes("other-law-drug-brand"));
});

test("全角の英数字・記号も半角にそろえて判定する", () => {
  assert.ok(ids("地域№１の実績").includes("comparative-superlative"));
  assert.ok(ids("１００％安全です").includes("false-absolute-safety"));
});

test("一番の意味でない「全国一律」「全国1000店舗」「No.10」は比較優良広告として扱わない", () => {
  assert.ok(!ids("送料は全国一律500円です").includes("comparative-superlative"));
  assert.ok(!ids("全国1000店舗で受け取れます").includes("comparative-superlative"));
  assert.ok(!ids("診察券 No.10").includes("comparative-superlative"));
  assert.ok(ids("全国一の症例数").includes("comparative-superlative"));
  assert.ok(ids("県内1の実績").includes("comparative-superlative"));
});

test("医療用語の「最高血圧」は比較優良広告として扱わない", () => {
  assert.ok(!ids("最高血圧が140以上の方はご相談ください").includes("comparative-superlative"));
});

test("満足度は調査方法の記載があれば指摘しない", () => {
  assert.ok(ids("患者満足度98%").includes("false-satisfaction-rate"));
  assert.ok(!ids("患者満足度98%（調査期間：2026年4月、対象：来院者120名）").includes("false-satisfaction-rate"));
});

test("自由診療は不足している事項だけを挙げる", () => {
  const [f] = check("自由診療です。費用は100,000円です。", pack).filter((x) => x.ruleId === "free-treatment-disclosure");
  assert.ok(f);
  assert.deepEqual(f.missing, ["治療期間・回数", "主なリスク・副作用", "問い合わせ先"]);
});

test("書き起こしの別々の要素に分かれていても、同じ画面の記載として扱う", () => {
  const texts = ["二重まぶた埋没法（自由診療）", "費用：両目 120,000円（税込）", "治療は1回、約30分です", "主なリスク：腫れ、内出血", "お問い合わせ：03-1234-5678"];
  assert.deepEqual(checkTexts(texts, pack), []);
});

test("ビフォーアフターは治療内容・費用・リスクがそろえば指摘しない", () => {
  assert.ok(ids("症例写真 ビフォー アフター").includes("before-after"));
  assert.ok(!ids("症例写真 治療内容：埋没法 費用：120,000円 主なリスク：腫れ").includes("before-after"));
});

test("同じ入力なら毎回同じ結果を返す", () => {
  const texts = ["地域No.1の実績！", "絶対安全な手術です。", "患者様の声", "今ならキャンペーン実施中"];
  assert.deepEqual(checkTexts(texts, pack), checkTexts(texts, pack));
});

test("ルールIDに重複がない", () => {
  const all = pack.rules.map((r) => r.id);
  assert.equal(new Set(all).size, all.length);
});
