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
    id: "personal",
    name: "個人",
    price: "980円",
    unit: "/月",
    screens: "月100枚まで",
    features: ["無料プランのすべて", "プロジェクトのルールを複数登録", "ガイドラインの改正に合わせたルールの更新"],
  },
  {
    id: "team",
    name: "チーム",
    price: "3,000円〜",
    unit: "/月",
    screens: "月500枚まで",
    features: ["個人プランのすべて", "ルールをチームで共有", "メンバーの追加と管理"],
  },
] as const;
