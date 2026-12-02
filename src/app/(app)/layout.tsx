import { BottomNav, SideNav } from "@/components/nav";
import { GuestBanner } from "@/components/guest/banner";
import { GuestMigrator } from "@/components/guest/migrator";
import { SetupNotice } from "@/components/setup-notice";
import { loadPageSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { configured, session } = await loadPageSession();

  if (!configured) return <SetupNotice />;

  // 로그인하지 않아도 첫 화면부터 그대로 쓸 수 있다(게스트 모드).
  // 게스트 기록은 브라우저(localStorage)에 저장되고, 로그인/회원가입 시 계정 DB 로 옮겨진다.
  return (
    <div className="flex min-h-screen flex-col">
      {/* 키보드·스크린리더 사용자가 내비게이션을 건너뛰고 본문으로 바로 갈 수 있게 한다. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-700 focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
      >
        본문으로 건너뛰기
      </a>
      {!session ? <GuestBanner /> : null}
      <div className="flex min-h-0 flex-1">
        <SideNav email={session?.user.email ?? ""} guest={!session} />
        <main id="main" className="min-w-0 flex-1">
          {/* 모바일 하단 고정 바(약 52px + safe-area)에 마지막 요소가 가리지 않도록 아래 여백 확보 */}
          <div className="mx-auto w-full max-w-2xl px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:max-w-3xl lg:pb-12 lg:pt-8">
            {children}
          </div>
        </main>
        <BottomNav />
      </div>
      {session ? <GuestMigrator /> : null}
    </div>
  );
}
