import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fallbackId, nextRecordId } from "@/lib/ids";

export async function authed(): Promise<{ supabase: SupabaseClient; user: User }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

/**
 * 규칙 기반 ID({접두어}-YYYYMMDD-NNN)로 레코드를 넣는다.
 * 같은 날짜에 동시에 두 건이 들어와 PK 가 겹치면(23505) 임의 접미사로 한 번 재시도한다.
 */
export async function insertWithGeneratedId(
  supabase: SupabaseClient,
  table: string,
  idColumn: string,
  prefix: string,
  date: string,
  payload: Record<string, unknown>,
): Promise<{ error: { message: string; code?: string } | null; id: string | null }> {
  const id = await nextRecordId(supabase, table, idColumn, prefix, date);

  let { error } = await supabase.from(table).insert({ ...payload, [idColumn]: id });
  if (error?.code === "23505") {
    const alt = fallbackId(prefix, date);
    const retry = await supabase.from(table).insert({ ...payload, [idColumn]: alt });
    error = retry.error;
    if (!error) return { error: null, id: alt };
    return { error, id: null };
  }
  return { error: error ? { message: error.message, code: error.code } : null, id: error ? null : id };
}

export function safePath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/")) return fallback;
  return value;
}

export function withError(path: string, message: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}error=${encodeURIComponent(message)}`;
}
