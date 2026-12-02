import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://health-log-app.netlify.app";

/** 공개로 열리는 화면만 사이트맵에 담는다(기록 화면은 계정 데이터). */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: `${siteUrl}/`, lastModified, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/login`, lastModified, changeFrequency: "monthly", priority: 0.5 },
  ];
}
