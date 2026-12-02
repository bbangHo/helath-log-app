/**
 * 폼이 돌려줄 경로와 오류 안내 문구를 다루는 순수 함수.
 * 서버 액션(actions-helpers)과 게스트 모드(mutations)가 같은 규칙을 쓰도록 한 곳에 둔다.
 */

/**
 * 리다이렉트 경로로 쓸 수 있는 값만 통과시킨다.
 * - 사이트 안의 절대 경로만 허용(`/meals?tab=plan`)
 * - `//evil.com`(프로토콜 상대 URL)과 역슬래시가 섞인 값은 외부로 나갈 수 있으므로 막는다.
 */
export function safePath(value: string | null | undefined, fallback = "/"): string {
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//")) return fallback;
  if (value.includes("\\")) return fallback;
  return value;
}

/** 경로 뒤에 `error=` 안내를 붙인다. 쿼리가 이미 있으면 `&` 로 잇는다. */
export function withError(path: string, message: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}error=${encodeURIComponent(message)}`;
}
