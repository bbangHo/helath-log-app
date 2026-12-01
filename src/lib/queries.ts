import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProfileRow, TargetRow } from "@/lib/types";
import { num } from "@/lib/utils";

export type ProfileMap = Record<string, string | null>;
export type TargetMap = Record<
  string,
  { value: number | null; unit: string | null; min: number | null; max: number | null; note: string | null }
>;

export async function loadProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ profile: ProfileMap; targets: TargetMap; hasProfile: boolean }> {
  const [profileRes, targetRes] = await Promise.all([
    supabase.from("health_profile").select("*").eq("user_id", userId),
    supabase.from("nutrition_target").select("*").eq("user_id", userId),
  ]);

  const profileRows = (profileRes.data ?? []) as ProfileRow[];
  const targetRows = (targetRes.data ?? []) as TargetRow[];

  const profile: ProfileMap = {};
  for (const row of profileRows) profile[row.key] = row.value;

  const targets: TargetMap = {};
  for (const row of targetRows) {
    targets[row.key] = {
      value: num(row.target_value),
      unit: row.unit,
      min: num(row.min_value),
      max: num(row.max_value),
      note: row.note,
    };
  }

  return { profile, targets, hasProfile: profileRows.length > 0 };
}

export function profileNumber(profile: ProfileMap, key: string): number | null {
  const raw = profile[key];
  if (raw === null || raw === undefined) return null;
  return num(raw.replace(/[^\d.\-]/g, ""));
}
