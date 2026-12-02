import Link from "next/link";
import { cn } from "@/lib/cn";
import { focusRing } from "@/components/ui";

/**
 * 비회원(게스트) 모드 안내 띠.
 * 지금 기록이 브라우저에만 저장된다는 것과, 로그인/회원가입하면 그대로 옮겨진다는 것을 함께 알린다.
 */
export function GuestBanner() {
  return (
    <div className="border-b border-amber-200 bg-amber-50/90">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
        <p className="flex min-w-0 items-center gap-1.5 text-[11px] leading-tight text-amber-900">
          <span aria-hidden className="rounded-full bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
            게스트
          </span>
          <span className="truncate">브라우저 임시 저장 중 · 로그인하면 계정에 그대로 저장됩니다</span>
        </p>
        <Link
          href="/login?next=/"
          className={cn(
            "shrink-0 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-brand-700",
            focusRing,
          )}
        >
          로그인 / 회원가입
        </Link>
      </div>
    </div>
  );
}
