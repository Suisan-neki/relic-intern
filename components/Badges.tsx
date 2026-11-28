import type { Severity } from "@/lib/review/types";

export const SEVERITY_TEXT: Record<Severity, string> = { high: "重要度 高", medium: "重要度 中", low: "重要度 低" };

const SEVERITY_STYLE: Record<Severity, string> = {
  high: "bg-red-50 text-red-700 ring-red-200",
  medium: "bg-amber-50 text-amber-800 ring-amber-200",
  low: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${SEVERITY_STYLE[severity]}`}>
      {SEVERITY_TEXT[severity]}
    </span>
  );
}

export function Tag({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "violet" | "blue" }) {
  const style = {
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
    violet: "bg-violet-50 text-violet-700 ring-violet-200",
    blue: "bg-blue-50 text-blue-700 ring-blue-200",
  }[tone];
  return <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}>{children}</span>;
}
