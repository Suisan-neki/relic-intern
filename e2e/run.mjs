// ブラウザで一通り操作して確かめるスクリプト。開発サーバーを起動してから実行する。
// 無料枠の既定（月5枚）では途中で止まるので、枠を広げて起動する。値はビルド時に埋め込まれる。
//   NEXT_PUBLIC_FREE_LIMIT=20 npm run dev -- -p 3100
//   BASE_URL=http://localhost:3100 node e2e/run.mjs
// 結果のスクリーンショットは e2e/out/ に保存する。
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";

// Playwright はプロジェクトの依存に入れず、マシンに入っているものを使う
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "e2e", "out");
const sample = (n) => path.join(ROOT, "samples", n);
const SAMPLES = fs.readdirSync(path.join(ROOT, "samples")).filter((f) => f.endsWith(".jpg")).sort();

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "OK  " : "NG  "} ${name}${detail ? ` - ${detail}` : ""}`);
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
const page = await context.newPage();
page.on("pageerror", (e) => check("ページでエラーが起きない", false, e.message));

// 1. 初期表示
await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await page.reload();
// 手順4〜11で合わせて15枚を点検する。枠が足りないと手順4で1枚も送られず、待ち続けてしまうので先に確かめる
const NEEDED = 15;
const left = await page.evaluate(() => Number((document.body.textContent.match(/今月の残り\s*(\d+)/) ?? [])[1]));
if (!(left >= NEEDED)) {
  console.error(`無料枠の残りが${left}枚で、検証に必要な${NEEDED}枚に足りません。NEXT_PUBLIC_FREE_LIMIT=20 を付けてサーバーを起動し直してください。`);
  await browser.close();
  process.exit(1);
}
await page.screenshot({ path: path.join(OUT, "01_initial.png"), fullPage: true });
check("初期表示で見出しが出る", await page.getByRole("heading", { level: 1 }).isVisible());
check("画像を選ぶ前のボタンは「点検する」と表示して押せない", (await page.getByRole("button", { name: "点検する", exact: true }).isDisabled()));

// 2. プロジェクトのルールを画面から登録する
await page.getByText("開いて編集").click();
await page.getByLabel("使わない言葉").fill("リフレッシュ");
await page.getByLabel("理由").fill("利用者に通じにくい");
await page.getByRole("button", { name: "追加", exact: true }).first().click();
await page.getByLabel("統一先の言葉").fill("ログアウト");
await page.getByLabel("避ける言葉").fill("サインアウト");
await page.getByRole("button", { name: "追加", exact: true }).nth(1).click();
await page.getByLabel("そのほかのルール").fill("ボタンは「〜する」の形で書く");
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("shotreview.projects.v1")));
const p0 = stored.projects[0];
check("ルールが localStorage に保存される", p0.banned_terms[0]?.term === "リフレッシュ" && p0.preferred_terms[0]?.use === "ログアウト" && p0.notes[0] === "ボタンは「〜する」の形で書く");
await page.screenshot({ path: path.join(OUT, "02_rules.png"), fullPage: true });
await page.getByText("閉じる").click();

// 3. 11枚追加すると10枚で止まる
await page.locator('input[type="file"]').setInputFiles(SAMPLES.map(sample));
const cards = page.locator("article");
check("11枚追加すると10枚だけ並ぶ", (await cards.count()) === 10, `${await cards.count()}枚`);
check("上限の案内が出る", await page.getByText("一度に点検できるのは10枚までです。").isVisible());

// 4. 10枚を点検する
const t0 = Date.now();
await page.getByRole("button", { name: "点検する（10枚）" }).click();
await page.waitForFunction(() => document.querySelectorAll("article[aria-busy='true']").length === 0 &&
  [...document.querySelectorAll("article")].every((a) => /点検済み|点検できませんでした/.test(a.querySelector("header")?.textContent ?? "")), null, { timeout: 240_000 });
const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
const doneCount = await page.locator("article header", { hasText: "点検済み" }).count();
check("10枚すべてに結果が出る", doneCount === 10, `点検済み${doneCount}枚、所要${elapsed}秒`);
// 医療広告以外の指摘（そのほかの文言の指摘）は折りたたんで表示するので、確かめる前に開く
const openOthers = () => page.evaluate(() => document.querySelectorAll('details[data-testid="other-findings"]').forEach((d) => (d.open = true)));
check("そのほかの文言の指摘は折りたたんで表示する", await page.evaluate(() => [...document.querySelectorAll('details[data-testid="other-findings"]')].every((d) => !d.open)));
await openOthers();
await page.waitForSelector("text=画面をまたいだ表記ゆれ", { timeout: 60_000 });
await page.waitForFunction(() => !document.body.textContent.includes("すべての画面の文言を見比べています"), null, { timeout: 60_000 });
const settings = page.locator("article", { hasText: "03_settings.jpg" });
check("ルール照合の指摘が出る（03_settings）", (await settings.getByText("ルール照合").count()) >= 2);
check("統一表記の修正案が出る（サインアウト→ログアウト）", await settings.getByText("「ログアウト」").first().isVisible().catch(() => false));
const reserve = page.locator("article", { hasText: "01_reserve_home.jpg" });
check("AIの残り文言を指摘する（01）", (await reserve.getByText(/AI-0[23]/).count()) >= 2);
await page.screenshot({ path: path.join(OUT, "03_results.png"), fullPage: true });

// 5. 絞り込み（そのほかの文言の指摘の絞り込みは折りたたんであるので開く）
await page.getByText("そのほかの文言の指摘を絞り込む").click();
const before = await page.locator("article li").count();
await page.getByRole("button", { name: "重要度 中" }).click();
await page.getByRole("button", { name: "重要度 低" }).click();
const after = await page.locator("article li").count();
check("絞り込みで表示が減る", after < before && after > 0, `${before}件 → ${after}件`);
check("非表示の件数を案内する", (await page.getByText(/絞り込みで\d+件を非表示/).count()) > 0);

// 6. コピー
await page.getByRole("button", { name: "絞り込んだ指摘をコピー" }).click();
const md = await page.evaluate(() => navigator.clipboard.readText());
check("コピー内容が修正指示の形になっている", md.startsWith("以下の画面の文言を修正してください。") && md.includes("## 画面: 01_reserve_home.jpg") && md.includes("- [high]"));
check("絞り込み中は表示中の指摘だけをコピーする", !md.includes("[medium") && !md.includes("[low"));
fs.writeFileSync(path.join(OUT, "copied.md"), md);
await page.getByRole("button", { name: "重要度 中" }).click();
await page.getByRole("button", { name: "重要度 低" }).click();

// 7. JSON で保存
const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "JSONで保存" }).click()]);
const json = JSON.parse(fs.readFileSync(await download.path(), "utf8"));
check("JSON に10画面分の結果が入る", json.screens.length === 10);

// 8. 画面を入れ替えて追加分だけ点検し、画面をまたいだ表記ゆれを見る
for (const n of ["01_reserve_home.jpg", "02_pricing.jpg", "03_settings.jpg", "04_clinic_form.jpg", "05_clean_login.jpg", "07_dashboard_dark.jpg", "08_signup.jpg", "09_clean_settings.jpg"]) {
  await page.locator("article", { hasText: n }).getByRole("button", { name: /一覧から外す/ }).click();
}
await page.locator('input[type="file"]').setInputFiles([sample("11_ec_cart.jpg")]);
await page.getByRole("button", { name: "点検する（1枚）" }).click();
await page.waitForFunction(() => [...document.querySelectorAll("article header")].every((h) => /点検済み|点検できませんでした/.test(h.textContent)), null, { timeout: 120_000 });
await page.waitForFunction(() => document.body.textContent.includes("に統一する") || document.body.textContent.includes("表記ゆれは見つかりませんでした"), null, { timeout: 60_000 });
const crossText = await page.locator("section", { hasText: "画面をまたいだ表記ゆれ" }).innerText();
check("画面をまたいだ表記ゆれ（カート系）を出す", /カート/.test(crossText) && /買い物かご/.test(crossText));
check("画面をまたいだ表記ゆれ（履歴）を出す", /注文履歴/.test(crossText) && /購入履歴/.test(crossText));
await page.screenshot({ path: path.join(OUT, "04_cross.png"), fullPage: true });

// 9. 502 が1回返ったら自動で再試行して成功する
let calls = 0;
await page.route("**/api/review", async (route) => {
  calls++;
  if (calls === 1) return route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: { code: "upstream_failed", message: "点検に失敗しました。もう一度お試しください。" } }) });
  return route.continue();
});
await page.locator("article", { hasText: "11_ec_cart.jpg" }).getByRole("button", { name: /一覧から外す/ }).click();
await page.locator('input[type="file"]').setInputFiles([sample("05_clean_login.jpg")]);
await page.getByRole("button", { name: "点検する（1枚）" }).click();
await page.waitForFunction(() => [...document.querySelectorAll("article header")].every((h) => /点検済み|点検できませんでした/.test(h.textContent)), null, { timeout: 120_000 });
check("502 のあと自動で再試行して成功する", calls === 2 && (await page.locator("article", { hasText: "05_clean_login.jpg" }).getByText("点検済み").isVisible()), `呼び出し${calls}回`);
await page.unroute("**/api/review");

// 10. 504 が続いたらエラーを出し、再試行ボタンで成功する
let fail = true;
await page.route("**/api/review", async (route) => {
  if (fail) return route.fulfill({ status: 504, contentType: "application/json", body: JSON.stringify({ error: { code: "upstream_timeout", message: "点検に時間がかかりすぎたため中断しました。もう一度お試しください。" } }) });
  return route.continue();
});
await page.locator("article", { hasText: "05_clean_login.jpg" }).getByRole("button", { name: /一覧から外す/ }).click();
await page.locator('input[type="file"]').setInputFiles([sample("09_clean_settings.jpg")]);
await page.getByRole("button", { name: "点検する（1枚）" }).click();
const card9 = page.locator("article", { hasText: "09_clean_settings.jpg" });
await card9.getByText("点検に時間がかかりすぎたため中断しました。もう一度お試しください。").waitFor({ timeout: 30_000 });
check("504 が続くとエラーの案内が出る", true);
await page.screenshot({ path: path.join(OUT, "05_error.png"), fullPage: true });
fail = false;
await card9.getByRole("button", { name: "再試行" }).click();
await card9.getByText("点検済み").waitFor({ timeout: 120_000 });
check("再試行ボタンで点検できる", true);
await page.unroute("**/api/review");

// 11. 医療広告ガイドラインの点検と修正案
await card9.getByRole("button", { name: /一覧から外す/ }).click();
await page.locator('input[type="file"]').setInputFiles([path.join(ROOT, "samples", "medical", "clinic_ad.jpg"), path.join(ROOT, "samples", "medical", "clinic_ad_fixed.jpg")]);
await page.getByRole("button", { name: "点検する（2枚）" }).click();
await page.waitForFunction(() => [...document.querySelectorAll("article header")].every((h) => /点検済み|点検できませんでした/.test(h.textContent)), null, { timeout: 120_000 });
const clinic = page.locator("article", { hasText: "clinic_ad.jpg" }).filter({ hasNotText: "clinic_ad_fixed.jpg" });
const clinicFixed = page.locator("article", { hasText: "clinic_ad_fixed.jpg" });
const medicalText = await clinic.locator('section[aria-label="医療広告ガイドラインの指摘"]').innerText();
check(
  "医療広告の指摘が出る（絶対安全、No.1、体験談、自由診療の記載不足）",
  ["絶対的な安全性・成功の表現", "最上級・一番であることの表現", "患者の体験談・感想", "自由診療の説明に必要な事項の不足"].every((t) => medicalText.includes(t)),
);
check("修正後の画面には医療広告の指摘が出ない", await clinicFixed.getByText("ガイドラインのルールに当てはまる表現は見つかりませんでした。").isVisible());
const fixPanel = clinic.locator('section[aria-label="修正案"]');
await fixPanel.getByRole("button", { name: "修正案を出す" }).click();
await fixPanel.getByText("修正案を作っています…").waitFor({ state: "detached", timeout: 90_000 });
const fixText = await fixPanel.innerText();
check("修正案か、確かめてほしい点が出る", /医療広告:|確かめてほしい点/.test(fixText));
check("AIっぽい言い回しも同時に直す", fixText.includes("AIっぽい言い回し:"));
await clinic.getByRole("button", { name: "この画面の指摘をコピー" }).click();
const clinicMd = await page.evaluate(() => navigator.clipboard.readText());
check("コピーでは医療広告の指摘が先に並ぶ", clinicMd.includes("[医療広告・") && clinicMd.indexOf("[医療広告・") < Math.max(clinicMd.indexOf("[high"), clinicMd.indexOf("[medium"), clinicMd.indexOf("[low")));
await page.screenshot({ path: path.join(OUT, "05b_medical.png"), fullPage: true });
await clinicFixed.getByRole("button", { name: /一覧から外す/ }).click();
await clinic.getByRole("button", { name: /一覧から外す/ }).click();

// 12. 無料枠を超えると案内が出る
const limit = await page.evaluate(async () => Number((document.body.textContent.match(/今月の残り\s*(\d+)/) ?? [])[1]));
await page.evaluate(() => {
  const m = new Date().toISOString().slice(0, 7);
  localStorage.setItem("shotreview.usage.v1", JSON.stringify({ month: m, count: 10_000 }));
  window.dispatchEvent(new StorageEvent("storage"));
});
await page.locator('input[type="file"]').setInputFiles([sample("02_pricing.jpg")]);
await page.getByRole("button", { name: "点検する（1枚）" }).click();
check("無料枠を超えると料金プランへの案内が出る", await page.getByRole("link", { name: "料金プランを見る" }).isVisible(), `超える前の残り${limit}枚`);
await page.evaluate(() => localStorage.removeItem("shotreview.usage.v1"));

// 13. ログインと料金プラン
await page.goto(`${BASE}/pricing`);
await page.screenshot({ path: path.join(OUT, "06_pricing.png"), fullPage: true });
check("料金プランが2つ出る", (await page.locator("main section").count()) === 2);
await page.goto(`${BASE}/login`);
check(
  "Google と GitHub のログインは準備中で押せない",
  (await page.getByRole("button", { name: /Googleでログイン/ }).isDisabled()) && (await page.getByRole("button", { name: /GitHubでログイン/ }).isDisabled()),
);
await page.getByRole("button", { name: "ゲストとして使う" }).click();
await page.waitForURL(BASE + "/");
// Next.js 16 は直前のページを非表示のまま残すので、表示中の要素だけを見る（getByRole は非表示の要素を除く）
check("ゲストとして使うとヘッダーに「ゲスト」と出る", await page.getByRole("link", { name: "ゲスト" }).isVisible());

// 14. スマートフォン幅
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const mp = await mobile.newPage();
await mp.goto(BASE);
await mp.locator('input[type="file"]').setInputFiles([sample("01_reserve_home.jpg")]);
await mp.screenshot({ path: path.join(OUT, "07_mobile.png"), fullPage: true });
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
check("スマートフォン幅で横にはみ出さない", !overflow);

await browser.close();
const ng = results.filter((r) => !r.ok);
console.log(`\n${results.length - ng.length}/${results.length} 件 OK`);
fs.writeFileSync(path.join(OUT, "result.json"), JSON.stringify(results, null, 2));
process.exit(ng.length ? 1 : 0);
