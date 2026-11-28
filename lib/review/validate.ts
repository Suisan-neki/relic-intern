import { RULE_BY_ID } from "./rules";
import { Errors } from "./errors";
import { RULE_LIMITS, RULE_LIMIT_MESSAGES } from "./limits";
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

/** 空でない文字列だけを取り出す。上限を超えたら切り詰めずに、案内つきのエラーにする */
function strList(v: unknown, max: number, maxLen: number, countMsg: string, lenMsg: string): string[] {
  const list = Array.isArray(v) ? v.filter(isStr).map((s) => s.trim()).filter(Boolean) : [];
  if (list.length > max) throw Errors.badRequest(countMsg);
  if (list.some((s) => s.length > maxLen)) throw Errors.badRequest(lenMsg);
  return list;
}

function limitedStr(v: unknown, maxLen: number, msg: string): string {
  const s = isStr(v) ? v.trim() : "";
  if (s.length > maxLen) throw Errors.badRequest(msg);
  return s;
}

/** ブラウザから届いたプロジェクトのルールを決まった形に整える。上限は入力画面と同じ値で確かめる */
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
  const L = RULE_LIMITS;
  const M = RULE_LIMIT_MESSAGES;
  const banned = (Array.isArray(v.banned_terms) ? v.banned_terms : [])
    .filter(isObj)
    .map((t) => ({
      term: limitedStr(t.term, L.termLen, M.termLen),
      reason: isStr(t.reason) && t.reason.trim() ? limitedStr(t.reason, L.reasonLen, M.reasonLen) : undefined,
    }))
    .filter((t) => t.term);
  if (banned.length > L.bannedCount) throw Errors.badRequest(M.bannedCount);
  const preferred = (Array.isArray(v.preferred_terms) ? v.preferred_terms : [])
    .filter(isObj)
    .map((t) => ({
      use: limitedStr(t.use, L.termLen, M.termLen),
      avoid: strList(t.avoid, L.avoidCount, L.termLen, M.avoidCount, M.termLen),
    }))
    .filter((t) => t.use && t.avoid.length);
  if (preferred.length > L.preferredCount) throw Errors.badRequest(M.preferredCount);
  return {
    name: limitedStr(v.name, L.nameLen, M.nameLen),
    banned_terms: banned,
    preferred_terms: preferred,
    notes: strList(v.notes, L.noteCount, L.noteLen, M.noteCount, M.noteLen),
  };
}
