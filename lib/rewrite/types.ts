// AIっぽい言い回しの書き直し案。review/ のスキーマとは別に持つ（review/ は変更しない）

export type RewriteCategory = "metaphor" | "exaggeration" | "vague" | "filler" | "stiff";

export type RewriteSuggestion = {
  /** 書き起こし（texts）の1要素をそのまま */
  original: string;
  rewritten: string;
  category: RewriteCategory;
  /** 何がAIっぽいのか、どう直したのか */
  reason: string;
};

/** 再検査で表示しなかった案。案の中身は返さず、理由だけを返す */
export type BlockedRewrite = {
  original: string;
  reason: string;
};

export type RewriteResponse = {
  suggestions: RewriteSuggestion[];
  blocked: BlockedRewrite[];
};
