import type { SupabaseClient } from "@supabase/supabase-js";

export function compactDate(date: string): string {
  return date.replace(/-/g, "");
}

/**
 * 원본 시트의 채번 규칙: {접두어}-YYYYMMDD-NNN (같은 날짜 안에서 001부터 증가).
 * RLS 로 본인 행만 세므로 사용자별로 독립적으로 채번된다.
 */
export async function nextRecordId(
  supabase: SupabaseClient,
  table: string,
  column: string,
  prefix: string,
  date: string,
): Promise<string> {
  const compact = compactDate(date);
  const { count } = await supabase
    .from(table)
    .select(column, { count: "exact", head: true })
    .like(column, `${prefix}-${compact}-%`);

  const next = (count ?? 0) + 1;
  return `${prefix}-${compact}-${String(next).padStart(3, "0")}`;
}

export function fallbackId(prefix: string, date: string): string {
  const suffix = String(Math.floor(Math.random() * 900) + 100);
  return `${prefix}-${compactDate(date)}-${suffix}`;
}
