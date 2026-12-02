import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { fmt, pct } from "@/lib/utils";

/** 모든 상호작용 요소가 공유하는 키보드 포커스 표시 */
export const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1";

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5", className)}
    >
      {children}
    </section>
  );
}

export function CardTitle({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
        {hint ? <p className="mt-0.5 text-xs text-slate-500">{hint}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

const BADGE_TONES = {
  slate: "bg-slate-100 text-slate-600",
  brand: "bg-brand-50 text-brand-700",
  amber: "bg-amber-50 text-amber-700",
  rose: "bg-rose-50 text-rose-600",
  sky: "bg-sky-50 text-sky-700",
} as const;

export function Badge({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: keyof typeof BADGE_TONES;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
        BADGE_TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-sm text-slate-400",
        className,
      )}
    >
      {children}
    </div>
  );
}

const PROGRESS_TONES = {
  brand: "bg-brand-500",
  sky: "bg-sky-500",
  amber: "bg-amber-500",
  violet: "bg-violet-500",
} as const;

export function ProgressBar({
  label,
  value,
  target,
  unit,
  digits = 0,
  tone = "brand",
}: {
  label: string;
  value: number | null;
  target: number | null;
  unit: string;
  digits?: number;
  tone?: keyof typeof PROGRESS_TONES;
}) {
  const ratio = pct(value, target);
  const over = value !== null && target !== null && value > target;
  const width = ratio === null ? 0 : Math.min(ratio, 100);

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <span className="text-xs text-slate-500">
          {value === null ? (
            <span className="font-medium text-slate-400">미기록</span>
          ) : (
            <>
              <span className="font-semibold text-slate-800">{fmt(value, digits)}</span>
              <span className="text-slate-400">
                {" / "}
                {target === null ? "-" : fmt(target, digits)} {unit}
              </span>
            </>
          )}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={width}
        aria-valuetext={
          value === null
            ? "미기록"
            : `${fmt(value, digits)}${unit}${target === null ? "" : ` / 목표 ${fmt(target, digits)}${unit}`}`
        }
        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className={cn("h-full rounded-full", over ? "bg-amber-500" : PROGRESS_TONES[tone])}
          style={{ width: `${width}%` }}
        />
      </div>
      {ratio !== null ? (
        <p className="mt-1 text-right text-[10px] text-slate-400">{Math.round(ratio)}%</p>
      ) : null}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
  className,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[10px] text-slate-400">{hint}</span> : null}
    </label>
  );
}

/** 폼 입력의 기본 모양 — 모바일에서 손가락으로 누르기 좋은 최소 높이(44px)를 포함한다. */
export const inputClass = cn(
  "w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition",
  "placeholder:text-slate-300 focus:border-brand-400 focus:ring-2 focus:ring-brand-100",
  focusRing,
);

export const buttonPrimary = cn(
  "inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white",
  "transition hover:bg-brand-700 active:scale-[0.99] disabled:opacity-60",
  focusRing,
);

export const buttonGhost = cn(
  "inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600",
  "transition hover:bg-slate-50",
  focusRing,
);

export function DeleteButton({ label = "삭제" }: { label?: string }) {
  return (
    <button
      type="submit"
      aria-label={label === "×" ? "삭제" : label}
      className={cn(
        "inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg px-2 text-[11px] font-medium text-slate-500",
        "transition hover:bg-rose-50 hover:text-rose-600",
        focusRing,
      )}
    >
      <span aria-hidden={label === "×"}>{label}</span>
    </button>
  );
}

export function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900">{value}</p>
      {sub ? <p className="text-[10px] text-slate-400">{sub}</p> : null}
    </div>
  );
}

export function TabLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      prefetch={false}
      className={cn(
        "inline-flex min-h-[36px] items-center rounded-xl px-3 py-1.5 text-sm font-medium transition",
        active ? "bg-white text-brand-700 shadow-sm" : "text-slate-500 hover:text-slate-700",
        focusRing,
      )}
    >
      {children}
    </Link>
  );
}
