import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export type Session = {
  supabase: SupabaseClient;
  user: User;
};

/**
 * 로그인 세션을 읽는다. 로그인하지 않았으면 session 은 null.
 * configured=false 이면 .env.local 이 아직 없는 상태이므로 설정 안내를 보여준다.
 */
export async function loadPageSession(): Promise<{
  configured: boolean;
  session: Session | null;
}> {
  if (!isSupabaseConfigured()) return { configured: false, session: null };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { configured: true, session: null };
  return { configured: true, session: { supabase, user } };
}

/** 로그인 필수 페이지/액션용. 미로그인 시 /login 으로 보낸다. */
export async function requireSession(): Promise<Session> {
  const { session } = await loadPageSession();
  if (!session) redirect("/login");
  return session;
}
