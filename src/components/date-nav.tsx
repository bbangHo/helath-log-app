import Link from "next/link";
import { cn } from "@/lib/cn";
import { focusRing } from "@/components/ui";
import { addDays, formatDateKR, todayKST } from "@/lib/utils";

/**
 * 하루 단위 이동 바. 날짜는 URL 의 `?date=YYYY-MM-DD` 로만 다뤄서
 * 새로고침·공유·뒤로 가기가 모두 같은 날짜를 가리킨다.
 */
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
    <nav
      aria-label="날짜 이동"
      className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-2 py-2"
    >
      <Link
        href={build(addDays(date, -1))}
        className={cn(
          "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-sm text-slate-400 transition hover:bg-slate-50 hover:text-slate-700",
          focusRing,
        )}
        aria-label="이전 날짜"
      >
        <span aria-hidden="true">←</span>
      </Link>
      <div className="flex items-center gap-2">
        <time dateTime={date} className="text-sm font-semibold text-slate-800">
          {formatDateKR(date)}
        </time>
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
            className={cn(
              "inline-flex min-h-[44px] items-center rounded-lg px-2.5 text-[11px] font-medium text-brand-600 transition hover:bg-brand-50",
              focusRing,
            )}
          >
            오늘
          </Link>
        ) : null}
        <Link
          href={build(addDays(date, 1))}
          className={cn(
            "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-sm text-slate-400 transition hover:bg-slate-50 hover:text-slate-700",
            focusRing,
          )}
          aria-label="다음 날짜"
        >
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </nav>
  );
}
