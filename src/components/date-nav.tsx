import Link from "next/link";
import { addDays, formatDateKR, todayKST } from "@/lib/utils";

export function DateNav({
  date,
  basePath,
  extraQuery = {},
  showToday = true,
}: {
  date: string;
  basePath: string;
  extraQuery?: Record<string, string | undefined>;
  showToday?: boolean;
}) {
  const build = (d: string) => {
    const params = new URLSearchParams();
    params.set("date", d);
    for (const [k, v] of Object.entries(extraQuery)) {
      if (v) params.set(k, v);
    }
    return `${basePath}?${params.toString()}`;
  };
  const today = todayKST();
  const isToday = date === today;

  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-2 py-2">
      <Link
        href={build(addDays(date, -1))}
        className="rounded-lg px-2.5 py-1.5 text-sm text-slate-400 transition hover:bg-slate-50 hover:text-slate-700"
        aria-label="이전 날짜"
      >
        ←
      </Link>
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-slate-800">{formatDateKR(date)}</span>
        {isToday ? (
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
            오늘
          </span>
        ) : null}
      </div>
      <div className="flex items-center gap-1">
        {showToday && !isToday ? (
          <Link
            href={build(today)}
            className="rounded-lg px-2 py-1 text-[11px] font-medium text-brand-600 transition hover:bg-brand-50"
          >
            오늘
          </Link>
        ) : null}
        <Link
          href={build(addDays(date, 1))}
          className="rounded-lg px-2.5 py-1.5 text-sm text-slate-400 transition hover:bg-slate-50 hover:text-slate-700"
          aria-label="다음 날짜"
        >
          →
        </Link>
      </div>
    </div>
  );
}
