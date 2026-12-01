import { redirect } from "next/navigation";
import { BottomNav, SideNav } from "@/components/nav";
import { SetupNotice } from "@/components/setup-notice";
import { loadPageSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { configured, session } = await loadPageSession();

  if (!configured) return <SetupNotice />;
  if (!session) redirect("/login");

  return (
    <div className="flex min-h-screen">
      <SideNav email={session.user.email ?? ""} />
      <div className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-5 sm:px-6 lg:max-w-3xl lg:pb-12 lg:pt-8">
          {children}
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
