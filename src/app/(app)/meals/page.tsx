import type { Metadata } from "next";
import { addIntakePlan, addMeal, deleteIntakePlan, deleteMeal, updateIntakePlanStatus } from "@/app/actions/logs";
import { MealsGuest } from "@/app/(app)/meals/guest";
import { MealsView } from "@/app/(app)/meals/view";
import { SetupNotice } from "@/components/setup-notice";
import { loadProfile } from "@/lib/queries";
import { loadPageSession } from "@/lib/session";
import type { IntakePlan, MealLog } from "@/lib/types";
import { todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "식단",
  description: "날짜별 식단 기록과 섭취 계획을 남기고 칼로리·탄단지 합계를 확인합니다.",
};

export default async function MealsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; tab?: string; error?: string }>;
}) {
  const { configured, session } = await loadPageSession();
  if (!configured) return <SetupNotice />;

  const params = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? (params.date as string) : todayKST();
  const tab = params.tab === "plan" ? "plan" : "log";

  if (!session) {
    return <MealsGuest date={date} tab={tab} error={params.error ?? null} />;
  }

  const { supabase, user } = session;
  const { targets } = await loadProfile(supabase, user.id);

  const [mealRes, planRes] = await Promise.all([
    supabase
      .from("meal_log")
      .select("*")
      .eq("user_id", user.id)
      .eq("date", date)
      .order("time", { ascending: true, nullsFirst: true }),
    supabase
      .from("intake_plan")
      .select("*")
      .eq("user_id", user.id)
      .eq("target_date", date)
      .order("created_at", { ascending: true }),
  ]);

  return (
    <MealsView
      data={{
        date,
        tab,
        targets,
        meals: (mealRes.data ?? []) as MealLog[],
        plans: (planRes.data ?? []) as IntakePlan[],
        error: params.error ?? null,
      }}
      actions={{ addMeal, deleteMeal, addIntakePlan, updateIntakePlanStatus, deleteIntakePlan }}
    />
  );
}
