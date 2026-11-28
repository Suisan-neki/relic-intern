import type { FixResponse, MedicalFinding } from "./medicalAd/types";
import type { CrossFinding, Finding } from "./review/types";

const SEVERITY_LABEL = { high: "high", medium: "medium", low: "low" } as const;

function findingLines(f: Finding): string[] {
  const tag = `[${SEVERITY_LABEL[f.severity]}${f.needs_confirmation ? "・要確認" : ""}]`;
  const head = f.quote ? `- ${tag} 「${f.quote}」（${f.location}）` : `- ${tag} ${f.location}`;
  const lines = [head, `  - 問題: ${f.problem}`];
  if (f.suggested_text) lines.push(`  - 修正案: 「${f.suggested_text}」`);
  if (f.suggestion) lines.push(`  - 直し方: ${f.suggestion}`);
  return lines;
}

const MEDICAL_LABEL = { high: "医療広告・違反の可能性が高い", review: "医療広告・確認が必要" } as const;

function medicalLines(f: MedicalFinding): string[] {
  const lines = [`- [${MEDICAL_LABEL[f.severity]}] 「${f.matched}」（${f.category}: ${f.title}）`];
  if (f.missing) lines.push(`  - 不足: ${f.missing.join("、")}`);
  lines.push(`  - 問題: ${f.message}`, `  - 直し方: ${f.suggestion}`, `  - 根拠: ${f.reference}`);
  return lines;
}

/** AI エージェントにそのまま貼れる修正指示（設計書 8章） */
export function toMarkdown(
  screens: { name: string; findings: Finding[]; medical?: MedicalFinding[]; fixes?: FixResponse }[],
  cross: CrossFinding[] = [],
): string {
  const parts = ["以下の画面の文言を修正してください。"];
  if (cross.length) {
    parts.push(
      ["## 画面をまたいだ表記ゆれ",
        ...cross.map((c) => {
          const variants = c.variants.map((v) => `「${v.text}」（${v.screens.join("、")}）`).join("、");
          return `- ${c.concept}: ${variants} を「${c.recommended}」に統一する。理由: ${c.reason}`;
        })].join("\n"),
    );
  }
  for (const s of screens) {
    const medical = s.medical ?? [];
    const fixes = s.fixes?.suggestions ?? [];
    const needsInfo = s.fixes?.needsInfo ?? [];
    if (!s.findings.length && !medical.length && !fixes.length && !needsInfo.length) continue;
    // 医療広告の指摘を先に並べる
    parts.push(
      [
        `## 画面: ${s.name}`,
        ...medical.flatMap(medicalLines),
        ...fixes.flatMap((f) => [
          `- [修正案${f.resolved.length ? "・医療広告" : ""}${f.aiStyle ? "・AIっぽい言い回し" : ""}] 「${f.original}」`,
          `  - 修正案: 「${f.rewritten}」`,
          `  - 理由: ${f.reason}`,
        ]),
        ...needsInfo.flatMap((n) => [`- [医療広告・要確認] 「${n.original}」`, `  - 確かめること: ${n.question}`]),
        ...s.findings.flatMap(findingLines),
      ].join("\n"),
    );
  }
  return parts.join("\n\n") + "\n";
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // クリップボードの権限がない環境向け
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}
