/**
 * プロジェクトのルールの上限。入力画面（RulesPanel）とサーバー（parseProjectRules）で同じ値を使う。
 * 上限を超えた値は切り詰めずにエラーにする。切り詰めると、登録した言葉と別の言葉で照合してしまうため。
 */
export const RULE_LIMITS = {
  nameLen: 100,
  bannedCount: 100,
  termLen: 50,
  reasonLen: 200,
  preferredCount: 100,
  avoidCount: 10,
  noteCount: 30,
  noteLen: 300,
} as const;

/** 上限を超えたときに画面に出す案内。超えた項目と直し方が分かるように書く */
export const RULE_LIMIT_MESSAGES = {
  nameLen: `プロジェクト名は${RULE_LIMITS.nameLen}文字までです。`,
  bannedCount: `使わない言葉は${RULE_LIMITS.bannedCount}個まで登録できます。`,
  termLen: `登録できる言葉は1つ${RULE_LIMITS.termLen}文字までです。`,
  reasonLen: `理由は${RULE_LIMITS.reasonLen}文字までです。`,
  preferredCount: `統一する表記は${RULE_LIMITS.preferredCount}個まで登録できます。`,
  avoidCount: `避ける言葉は1つの統一先につき${RULE_LIMITS.avoidCount}個までです。`,
  noteCount: `そのほかのルールは${RULE_LIMITS.noteCount}行までです。`,
  noteLen: `そのほかのルールは1行${RULE_LIMITS.noteLen}文字までです。`,
} as const;

/** 自由記述のルールのうち、空行を除いた行 */
export const nonEmptyNotes = (notes: string[]) => notes.map((n) => n.trim()).filter(Boolean);

type RulesInput = {
  name: string;
  banned_terms: { term: string; reason?: string }[];
  preferred_terms: { use: string; avoid: string[] }[];
  notes: string[];
};

/** ルール全体のうち、上限を超えている最初の項目の案内を返す。超えていなければ null */
export function rulesProblem(r: RulesInput): string | null {
  const L = RULE_LIMITS;
  const M = RULE_LIMIT_MESSAGES;
  if (r.name.trim().length > L.nameLen) return M.nameLen;
  if (r.banned_terms.length > L.bannedCount) return M.bannedCount;
  if (r.banned_terms.some((t) => t.term.trim().length > L.termLen)) return M.termLen;
  if (r.banned_terms.some((t) => (t.reason ?? "").trim().length > L.reasonLen)) return M.reasonLen;
  if (r.preferred_terms.length > L.preferredCount) return M.preferredCount;
  if (r.preferred_terms.some((t) => t.use.trim().length > L.termLen)) return M.termLen;
  if (r.preferred_terms.some((t) => t.avoid.length > L.avoidCount)) return M.avoidCount;
  if (r.preferred_terms.some((t) => t.avoid.some((a) => a.trim().length > L.termLen))) return M.termLen;
  return notesProblem(r.notes);
}

/** 自由記述のルールが上限を超えていれば、その案内を返す */
export function notesProblem(notes: string[]): string | null {
  const lines = nonEmptyNotes(notes);
  if (lines.length > RULE_LIMITS.noteCount) return RULE_LIMIT_MESSAGES.noteCount;
  if (lines.some((n) => n.length > RULE_LIMITS.noteLen)) return RULE_LIMIT_MESSAGES.noteLen;
  return null;
}
