import type { Metadata } from "next";
import { addCondition, addWeight, deleteCondition, deleteWeight } from "@/app/actions/body";
import { BodyGuest } from "@/app/(app)/body/guest";
import { BodyView } from "@/app/(app)/body/view";
import { SetupNotice } from "@/components/setup-notice";
import { loadProfile } from "@/lib/queries";
import { loadPageSession } from "@/lib/session";
import type { ConditionLog, WeightLog } from "@/lib/types";
import { todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "체중·컨디션",
  description: "측정 조건과 함께 체중을 기록하고 수면·에너지·피로를 남깁니다.",
};

export default async function BodyPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; error?: string }>;
}) {
  const { configured, session } = await loadPageSession();
  if (!configured) return <SetupNotice />;

  const params = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? (params.date as string) : todayKST();

  if (!session) {
    return <BodyGuest date={date} error={params.error ?? null} />;
  }

  const { supabase, user } = session;
  const { profile } = await loadProfile(supabase, user.id);

  const [weightRes, conditionRes] = await Promise.all([
    supabase
      .from("weight_log")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .order("time", { ascending: false, nullsFirst: false })
      .limit(40),
    supabase
      .from("condition_log")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .limit(14),
  ]);

  return (
    <BodyView
      data={{
        date,
        profile,
        weights: (weightRes.data ?? []) as WeightLog[],
        conditions: (conditionRes.data ?? []) as ConditionLog[],
        error: params.error ?? null,
      }}
      actions={{ addWeight, deleteWeight, addCondition, deleteCondition }}
    />
  );
}
