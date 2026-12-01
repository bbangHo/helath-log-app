import {
  addSupplement,
  deleteSupplement,
  saveProfile,
  saveTargets,
  toggleSupplementActive,
} from "@/app/actions/settings";
import { signOut } from "@/app/actions/auth";
import { SettingsGuest } from "@/app/(app)/settings/guest";
import { SettingsView } from "@/app/(app)/settings/view";
import { SetupNotice } from "@/components/setup-notice";
import { loadProfile } from "@/lib/queries";
import { loadPageSession } from "@/lib/session";
import type { HealthPolicy, Supplement } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { configured, session } = await loadPageSession();
  if (!configured) return <SetupNotice />;

  const params = await searchParams;

  if (!session) {
    return <SettingsGuest saved={params.saved ?? null} error={params.error ?? null} />;
  }

  const { supabase, user } = session;
  const { profile, targets } = await loadProfile(supabase, user.id);

  const [supplementRes, policyRes] = await Promise.all([
    supabase.from("supplement").select("*").eq("user_id", user.id).order("created_at", { ascending: true }),
    supabase.from("health_policy").select("*").eq("user_id", user.id).order("id", { ascending: true }),
  ]);

  const savedLabel =
    params.saved === "profile"
      ? "프로필이 저장되었습니다."
      : params.saved === "targets"
        ? "영양 목표가 저장되었습니다."
        : params.saved === "supplement"
          ? "영양제가 추가되었습니다."
          : null;

  return (
    <SettingsView
      data={{
        profile,
        targets,
        supplements: (supplementRes.data ?? []) as Supplement[],
        policies: (policyRes.data ?? []) as HealthPolicy[],
        email: user.email ?? "",
        savedLabel,
        error: params.error ?? null,
      }}
      actions={{
        saveProfile,
        saveTargets,
        addSupplement,
        toggleSupplementActive,
        deleteSupplement,
        signOut,
      }}
    />
  );
}
