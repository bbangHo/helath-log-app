/**
 * Supabase 접속 설정.
 * Vercel/로컬 어디서든 NEXT_PUBLIC_* 값을 읽고, 없으면 앱은 "설정 필요" 화면을 보여준다.
 */
export const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";

export const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.SUPABASE_ANON_KEY ??
  "";

export function isSupabaseConfigured(): boolean {
  return /^https?:\/\//.test(supabaseUrl) && supabaseAnonKey.length > 20;
}

export const allowSignup = process.env.NEXT_PUBLIC_ALLOW_SIGNUP !== "false";
