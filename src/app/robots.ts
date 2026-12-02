import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://health-log-app.netlify.app";

/**
 * 로그인 없이도 열리는 화면만 노출한다.
 * 기록 화면은 계정별 데이터(RLS)라 검색 결과에 의미가 없어 막는다.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login"],
        disallow: ["/auth/", "/settings", "/onboarding", "/workouts/", "/stats", "/programs"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
