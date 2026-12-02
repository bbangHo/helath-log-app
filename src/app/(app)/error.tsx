"use client";

import { useEffect } from "react";
import { buttonGhost, buttonPrimary, Card } from "@/components/ui";

/**
 * 앱 영역 에러 바운더리.
 * (app) 레이아웃(내비게이션·게스트 배너)은 그대로 두고 내용만 교체한다.
 * reset() 은 같은 세그먼트를 다시 렌더하므로, 일시적인 Supabase 응답 실패에서 바로 회복할 수 있다.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // 브라우저 콘솔에는 전체 스택을 남겨 두고, 화면에는 짧은 안내만 보여 준다.
    console.error(error);
  }, [error]);

  return (
    <Card className="mx-auto max-w-md text-center">
      <h1 className="text-lg font-bold tracking-tight text-slate-900">화면을 불러오지 못했습니다</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        저장된 기록은 그대로 있습니다. 잠시 후 다시 시도해 주세요.
      </p>
      {error.digest ? (
        <p className="mt-2 text-[11px] text-slate-400">오류 코드: {error.digest}</p>
      ) : null}
      <div className="mt-4 flex justify-center gap-2">
        <button type="button" onClick={() => reset()} className={buttonPrimary}>
          다시 시도
        </button>
        <a href="/" className={buttonGhost}>
          홈으로
        </a>
      </div>
    </Card>
  );
}
