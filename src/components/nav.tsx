"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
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

export function SideNav({ email }: { email: string }) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:flex">
      <div className="mb-8 px-2">
        <p className="text-lg font-bold tracking-tight text-slate-900">Health Log</p>
        <p className="mt-0.5 text-xs text-slate-400">나의 식단 · 운동 · 체중 기록</p>
      </div>
      <nav className="flex flex-col gap-1">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-brand-50 text-brand-700"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {item.icon}
              </svg>
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto px-2 pt-6 text-[11px] text-slate-400">
        <p className="truncate">{email}</p>
      </div>
    </aside>
  );
}

/**
 * 모바일 메뉴는 화면 아래가 아니라 상단(헤더 아래) 고정 탭 바로 둔다.
 * 하단 고정 바는 모바일 브라우저의 홈 인디케이터, 외부 서비스가 주입하는
 * 우측 하단 플로팅 위젯(예: Netlify 배지·HUD)과 겹쳐 탭이 눌리지 않을 수 있고,
 * 상단 고정 바는 그런 요소와 겹칠 일이 없다.
 */
export function TopNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="주요 메뉴"
      className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex max-w-2xl items-stretch gap-1 px-1.5">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const label = "mobileLabel" in item && item.mobileLabel ? item.mobileLabel : item.label;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg px-1 py-2 text-[11px] font-medium transition ${
                active
                  ? "bg-brand-50 text-brand-700"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {item.icon}
              </svg>
              <span className="w-full truncate text-center leading-none">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
