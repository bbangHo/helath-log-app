"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { focusRing } from "@/components/ui";

type NavItem = {
  href: string;
  /** 데스크톱 사이드 내비게이션 라벨 */
  label: string;
  /** 좁은 화면에서 쓰는 짧은 라벨 (없으면 label) */
  mobileLabel?: string;
  icon: ReactNode;
};

const items: NavItem[] = [
  {
    href: "/",
    label: "대시보드",
    mobileLabel: "홈",
    icon: (
      <path d="M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6V11h-6v9Zm0-16v5h6V4h-6Z" />
    ),
  },
  {
    href: "/meals",
    label: "식단",
    icon: (
      <path d="M7 3v8m0 0v10M7 11c1.7 0 3-1.6 3-3.5V3M4 3v4.5C4 9.4 5.3 11 7 11m10-8v18m0-18c-2 1.5-3 4-3 6.5S15 11 17 11" />
    ),
  },
  {
    href: "/workouts",
    label: "운동",
    icon: (
      <path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12M9 4v16M15 4v16" />
    ),
  },
  {
    href: "/programs",
    label: "프로그램",
    icon: (
      <path d="M8 4h8a2 2 0 0 1 2 2v14l-6-3-6 3V6a2 2 0 0 1 2-2Zm0 4h8M8 12h5" />
    ),
  },
  {
    href: "/stats",
    label: "통계",
    icon: (
      <path d="M4 20V10m6 10V4m5 16v-7m5 7V8" />
    ),
  },
  {
    href: "/body",
    label: "체중·컨디션",
    mobileLabel: "신체",
    icon: (
      <path d="M4 20h16M6 20V9l6-5 6 5v11M10 20v-6h4v6" />
    ),
  },
  {
    href: "/settings",
    label: "설정",
    icon: (
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3a8 8 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a8 8 0 0 0-2-1.2L15.2 3H8.8l-.4 2.6a8 8 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A8 8 0 0 0 4 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a8 8 0 0 0 2 1.2l.4 2.7h6.4l.4-2.7a8 8 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z" />
    ),
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavIcon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={cn("h-5 w-5", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function SideNav({ email, guest = false }: { email: string; guest?: boolean }) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:flex">
      <div className="mb-8 px-2">
        <p className="text-lg font-bold tracking-tight text-slate-900">Health Log</p>
        <p className="mt-0.5 text-xs text-slate-400">나의 식단 · 운동 · 체중 기록</p>
      </div>
      <nav aria-label="주요 메뉴" className="flex flex-col gap-1">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                active
                  ? "bg-brand-50 text-brand-700"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-800",
                focusRing,
              )}
            >
              <NavIcon>{item.icon}</NavIcon>
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto px-2 pt-6 text-[11px] text-slate-400">
        {guest ? (
          <>
            <p className="font-medium text-amber-700">게스트 모드</p>
            <p className="mt-0.5 leading-relaxed">브라우저에만 저장 중</p>
            <Link
              href="/login?next=/"
              className={cn(
                "mt-2 inline-flex min-h-[36px] items-center rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white",
                focusRing,
              )}
            >
              로그인 · 회원가입
            </Link>
          </>
        ) : (
          <p className="truncate">{email}</p>
        )}
      </div>
    </aside>
  );
}

/**
 * 모바일 메뉴는 화면 맨 아래 고정 탭 바로 둔다(데스크톱은 좌측 SideNav).
 * 7개 탭이 384px 폭에서도 한 줄에 들어가도록 짧은 라벨(mobileLabel)과
 * 10px 글자·20px 아이콘·균등 flex-1 분배를 쓰고, 라벨은 truncate로 잘림을 막는다.
 * 각 탭은 최소 48px 높이를 두어 손가락 터치 타겟(44px)을 만족시킨다.
 * iOS 홈 인디케이터는 safe-area-inset-bottom 패딩으로 비켜 준다.
 */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="주요 메뉴"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl items-stretch px-1">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const label = item.mobileLabel ?? item.label;
          return (
            <li key={item.href} className="flex min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-[48px] w-full min-w-0 flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium leading-none transition",
                  active ? "text-brand-600" : "text-slate-400 active:text-slate-600",
                  focusRing,
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-3 top-0 h-0.5 rounded-full",
                    active ? "bg-brand-500" : "bg-transparent",
                  )}
                />
                <NavIcon className="shrink-0">{item.icon}</NavIcon>
                <span className="w-full truncate text-center">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
