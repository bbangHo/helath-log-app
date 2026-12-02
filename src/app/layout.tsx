import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";

/**
 * 폰트는 next/font 로 자체 호스팅한다.
 * - 빌드 시 폰트 파일을 내려받아 /_next/static 에 두므로 런타임에 Google Fonts 로 가지 않는다
 *   (렌더 차단 요청·외부 요청 없음, CLS 방지용 size-adjust 도 자동 적용).
 * - 한글 글리프는 용량이 커서, 숫자·영문은 Noto Sans KR 로 두고 한글은 시스템 폰트(Pretendard 등)
 *   대체 목록으로 이어받게 한다(tailwind.config.ts 의 fontFamily.sans 와 같은 순서).
 */
const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  variable: "--font-noto-sans-kr",
  fallback: ["Pretendard", "system-ui", "Apple SD Gothic Neo", "Malgun Gothic", "sans-serif"],
});

/** 배포 주소 — OG/canonical/sitemap 의 기준 URL. 다른 도메인으로 옮기면 환경변수만 바꾸면 된다. */
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://health-log-app.netlify.app";

const title = "Health Log — 식단·운동·체중·컨디션 기록";
const description =
  "매일의 식단·운동·체중·컨디션을 한곳에 기록하고, 섭취 칼로리와 체중 변화의 관계를 통계로 확인하는 개인 건강 기록 앱입니다.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: title,
    template: "%s | Health Log",
  },
  description,
  applicationName: "Health Log",
  keywords: ["건강 기록", "식단 기록", "운동 일지", "체중 관리", "칼로리", "탄단지", "Health Log"],
  authors: [{ name: "Health Log" }],
  creator: "Health Log",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "Health Log",
    title,
    description,
    url: "/",
  },
  twitter: {
    card: "summary",
    title,
    description,
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon.svg" }],
  },
  robots: {
    index: true,
    follow: true,
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#059669",
  colorScheme: "light",
};

/** 구조화 데이터(AEO) — 검색엔진이 앱 성격을 바로 읽도록 한다. */
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Health Log",
  description,
  url: siteUrl,
  applicationCategory: "HealthApplication",
  operatingSystem: "Web",
  inLanguage: "ko-KR",
  offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" },
  featureList: ["식단 기록과 탄·단·지 집계", "운동 세션·세트 기록", "체중·컨디션 기록", "기간별 통계와 주간 리포트", "운동·식단 프로그램"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: 브라우저 확장(번역·다크리더 등)이 html/body 에 속성을 더해도
    // 하이드레이션 경고로 화면이 깨지지 않게 한다.
    <html lang="ko" className={notoSansKr.variable} suppressHydrationWarning>
      <body className="font-sans antialiased" suppressHydrationWarning>
        {children}
        <script
          type="application/ld+json"
          // JSON.stringify 결과만 넣으므로 스크립트 주입 위험이 없다.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </body>
    </html>
  );
}
