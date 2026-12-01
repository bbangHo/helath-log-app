import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

/**
 * 1) 세션 쿠키 갱신
 * 2) 비로그인 사용자는 /login 으로
 * 3) 아직 프로필이 없는 사용자(친구 계정)는 /onboarding 으로
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY ?? "";

  let response = NextResponse.next({ request });

  // Supabase 설정이 없으면 각 페이지가 설정 안내를 보여준다.
  if (!/^https?:\/\//.test(url) || anonKey.length <= 20) return response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAuthPath = pathname.startsWith("/auth");
  const isLogin = pathname === "/login";

  if (!user) {
    if (isLogin || isAuthPath) return response;
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.search = "";
    if (pathname !== "/") redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (isLogin) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  // 친구 계정처럼 아직 프로필이 없는 사용자는 온보딩부터.
  if (!pathname.startsWith("/onboarding") && !isAuthPath) {
    const { count, error } = await supabase
      .from("health_profile")
      .select("key", { count: "exact", head: true })
      .eq("user_id", user.id);

    // 테이블이 아직 없거나 조회에 실패하면 각 페이지가 안내하도록 통과시킨다.
    if (!error && (count ?? 0) === 0) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/onboarding";
      redirectUrl.search = "";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
