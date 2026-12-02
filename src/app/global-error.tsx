"use client";

/**
 * root layout 자체에서 오류가 난 경우(html/body 를 그릴 수 없을 때)의 최종 안전망.
 * 이 파일은 자체 <html>/<body> 를 가져야 한다.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ko">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily:
            "Pretendard, -apple-system, BlinkMacSystemFont, system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
        }}
      >
        <div style={{ maxWidth: 380, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Health Log</h1>
          <p style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6, color: "#475569" }}>
            앱을 불러오지 못했습니다. 저장된 기록은 그대로 있습니다.
            {error.digest ? ` (오류 코드: ${error.digest})` : ""}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: 16,
              minHeight: 44,
              padding: "10px 16px",
              borderRadius: 12,
              border: "none",
              background: "#059669",
              color: "#fff",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            다시 시도
          </button>
        </div>
      </body>
    </html>
  );
}
