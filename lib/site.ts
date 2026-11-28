// サービス名と料金プランはここだけで管理する。値は事前フィードバックの仮説をもとにしたもので、発表前に決め直す
export const SITE_NAME = "ShotReview";
export const SITE_TAGLINE = "医療機関の画面を、医療広告ガイドラインで点検";

export const FREE_LIMIT = Number(process.env.NEXT_PUBLIC_FREE_LIMIT ?? 5) || 5;

export const PLANS = [
  {
    id: "free",
    name: "無料",
    price: "0円",
    unit: "",
    screens: `月${FREE_LIMIT}枚まで`,
    features: ["医療広告ガイドラインの点検", "医療広告とAIっぽい言い回しを同時に直す修正案", "修正指示のコピー"],
  },
  {
    id: "paid",
    name: "有料",
    price: "980円",
    unit: "/月・1アカウント",
    screens: "月100枚まで",
    features: ["無料プランのすべて", "プロジェクトのルールを複数登録", "ガイドラインの改正に合わせたルールの更新", "チームで使う場合は人数分のアカウント"],
  },
] as const;
