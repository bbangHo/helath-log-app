import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/onboarding-form";
import { SetupNotice } from "@/components/setup-notice";
import { loadPageSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { configured, session } = await loadPageSession();
  if (!configured) return <SetupNotice />;
  if (!session) redirect("/login");

  const { supabase, user } = session;
  const { count } = await supabase
    .from("health_profile")
    .select("key", { count: "exact", head: true })
    .eq("user_id", user.id);

  if ((count ?? 0) > 0) redirect("/");

  const params = await searchParams;

  return (
    <main className="mx-auto min-h-screen w-full max-w-xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <p className="text-xs font-semibold text-brand-600">Health Log</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">내 프로필 설정</h1>
        <p className="mt-1 text-sm text-slate-500">
          처음 한 번만 입력하면 대시보드에 오늘의 목표가 표시됩니다.
        </p>
      </div>
      {params.error ? (
        <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{params.error}</p>
      ) : null}
      <OnboardingForm email={user.email ?? ""} />
    </main>
  );
}
