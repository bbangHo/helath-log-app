"use client";

import { useSyncExternalStore } from "react";
import { guestVersion, subscribeGuest, readGuest } from "@/lib/guest/store";

/**
 * 게스트 저장소 구독.
 * - 서버 렌더 단계(그리고 하이드레이션 직전)에는 null 을 돌려준다 → 아직 읽기 전.
 * - 브라우저에서는 저장소 버전(숫자)을 돌려주고, 기록이 바뀌면 값이 올라가 다시 그려진다.
 */
export function useGuestSnapshot(): number | null {
  return useSyncExternalStore(
    subscribeGuest,
    () => guestVersion(),
    () => null,
  );
}

export { readGuest };
