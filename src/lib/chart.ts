/**
 * 차트 계산용 순수 함수.
 *
 * 컴포넌트 밖으로 빼 둔 이유:
 * - 같은 props 면 같은 값을 돌려주는 계산이라 렌더와 분리해 읽고 시험하기 쉽다.
 * - 차트는 서버 컴포넌트에서 한 번 그려지므로, 계산을 useMemo 로 감쌀 필요 없이
 *   순수 함수 결과만 SVG 로 옮기면 된다(클라이언트 번들에도 hooks 가 늘지 않는다).
 */

export type ChartPoint = { i: number; value: number };

/** x 축 라벨을 놓을 인덱스(0 ~ length-1 을 count 개로 균등 분배, 중복 제거) */
export function tickIndices(length: number, count = 4): number[] {
  if (length <= 1) return [0];
  const set = new Set<number>();
  for (let i = 0; i < count; i += 1) {
    set.add(Math.round((i * (length - 1)) / (count - 1)));
  }
  return [...set].sort((a, b) => a - b);
}

/** y 축 눈금 값(min ~ max 를 count 개로 균등 분배) */
export function yTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || 1;
  return Array.from({ length: count }, (_, i) => min + (span * i) / (count - 1));
}

/** 축 최댓값을 보기 좋은 단위(step)로 올림 */
export function niceMax(value: number, step = 500): number {
  return Math.max(step, Math.ceil(value / step) * step);
}

/** 점 목록을 SVG path 문자열로. i 기준으로 정렬해 선이 거꾸로 가로지르지 않게 한다. */
export function linePath(
  points: ChartPoint[],
  x: (index: number) => number,
  y: (value: number) => number,
): string {
  return points
    .slice()
    .sort((a, b) => a.i - b.i)
    .map((p, index) => `${index === 0 ? "M" : "L"}${x(p.i).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(" ");
}
