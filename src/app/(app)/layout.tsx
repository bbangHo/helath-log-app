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
      {!session ? <GuestBanner /> : null}
      <div className="flex min-h-0 flex-1">
        <SideNav email={session?.user.email ?? ""} guest={!session} />
        <div className="min-w-0 flex-1">
          {/* 모바일 하단 고정 바(약 52px + safe-area)에 마지막 요소가 가리지 않도록 아래 여백 확보 */}
          <div className="mx-auto w-full max-w-2xl px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:max-w-3xl lg:pb-12 lg:pt-8">
            {children}
          </div>
        </div>
        <BottomNav />
      </div>
      {session ? <GuestMigrator /> : null}
    </div>
  );
}
