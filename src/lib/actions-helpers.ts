import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fallbackId, nextRecordId } from "@/lib/ids";
import { safePath, withError } from "@/lib/paths";
import { parsePayload } from "@/lib/schemas";

export { safePath, withError };

export async function authed(): Promise<{ supabase: SupabaseClient; user: User }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

/**
 * 저장 직전 입력 검증. zods 스키마가 통과하지 못하면 첫 번째 문제를 `?error=` 로 붙여
 * 원래 화면으로 돌려보낸다(redirect 는 예외로 흐름을 끝내므로, 통과한 값만 저장에 쓰인다).
 */
export function parseOrRedirect<T>(back: string, schema: z.ZodType<T>, payload: unknown): T {
  const result = parsePayload(schema, payload);
  if (!result.ok) redirect(withError(back, result.message));
  return result.data;
}

/**
 * 기록이 바뀐 뒤 화면 캐시를 무효화한다.
 *
 * 대시보드는 오늘 기록, 통계는 기간 집계처럼 여러 화면이 같은 행을 읽으므로, 어느 한 화면만
 * revalidate 하면 다른 화면이 이전 값을 계속 보여 준다. 그래서 루트 레이아웃 아래를 한 번에
 * 무효화하고(revalidatePath("/", "layout")), 세션 상세처럼 동적 경로는 따로 넘긴다.
 */
export function revalidateApp(...extraPaths: string[]): void {
  revalidatePath("/", "layout");
  for (const path of extraPaths) revalidatePath(path);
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
