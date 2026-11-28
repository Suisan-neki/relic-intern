import { RULE_BY_ID } from "./rules";
import { Errors } from "./errors";
import type { CrossReview, Finding, ProjectRules, ScreenReview } from "./types";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const SEVERITIES = new Set(["high", "medium", "low"]);

/** AI の出力がスキーマどおりかを確かめる。構造化出力でも崩れた場合に備える */
export function parseScreenReview(raw: unknown): ScreenReview {
  let v = raw;
  if (isStr(v)) {
    try {
      v = JSON.parse(v);
    } catch (e) {
      throw Errors.upstreamFailed(e);
    }
  }
  if (!isObj(v) || !Array.isArray(v.findings)) throw Errors.upstreamFailed(new Error("invalid review shape"));
  const findings: Finding[] = [];
  for (const f of v.findings) {
    if (!isObj(f) || !isStr(f.rule_id) || !(f.rule_id in RULE_BY_ID) || !SEVERITIES.has(f.severity as string)) {
      throw Errors.upstreamFailed(new Error("invalid finding"));
    }
    findings.push({
      rule_id: f.rule_id as Finding["rule_id"],
      severity: f.severity as Finding["severity"],
      needs_confirmation: f.needs_confirmation === true,
      quote: isStr(f.quote) ? f.quote : "",
      location: isStr(f.location) ? f.location : "",
      problem: isStr(f.problem) ? f.problem : "",
      suggestion: isStr(f.suggestion) ? f.suggestion : "",
      suggested_text: isStr(f.suggested_text) ? f.suggested_text : null,
      source: "llm",
    });
  }
  return {
    screen_purpose: isStr(v.screen_purpose) ? v.screen_purpose : "",
    findings,
    texts: Array.isArray(v.texts) ? v.texts.filter(isStr) : [],
  };
}

export function parseCrossReview(raw: unknown): CrossReview {
  let v = raw;
  if (isStr(v)) {
    try {
      v = JSON.parse(v);
    } catch (e) {
      throw Errors.upstreamFailed(e);
    }
  }
  if (!isObj(v) || !Array.isArray(v.cross_findings)) throw Errors.upstreamFailed(new Error("invalid cross shape"));
  return v as CrossReview;
}

const strList = (v: unknown, max: number, maxLen: number) =>
  Array.isArray(v) ? v.filter(isStr).map((s) => s.trim().slice(0, maxLen)).filter(Boolean).slice(0, max) : [];

/** ブラウザから届いたプロジェクトのルールを、決まった形と上限に整える */
export function parseProjectRules(raw: FormDataEntryValue | null): ProjectRules | null {
  if (raw === null || raw === "") return null;
  if (!isStr(raw) || raw.length > 20_000) throw Errors.badRequest();
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    throw Errors.badRequest();
  }
  if (!isObj(v)) throw Errors.badRequest();
  return {
    name: isStr(v.name) ? v.name.slice(0, 100) : "",
    banned_terms: (Array.isArray(v.banned_terms) ? v.banned_terms : [])
      .filter(isObj)
      .slice(0, 100)
      .map((t) => ({ term: isStr(t.term) ? t.term.trim().slice(0, 50) : "", reason: isStr(t.reason) ? t.reason.slice(0, 200) : undefined }))
      .filter((t) => t.term),
    preferred_terms: (Array.isArray(v.preferred_terms) ? v.preferred_terms : [])
      .filter(isObj)
      .slice(0, 100)
      .map((t) => ({ use: isStr(t.use) ? t.use.trim().slice(0, 50) : "", avoid: strList(t.avoid, 10, 50) }))
      .filter((t) => t.use && t.avoid.length),
    notes: strList(v.notes, 30, 300),
  };
}
