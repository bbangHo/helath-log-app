/**
 * 체중 측정 기준 안내.
 * 같은 조건에서 재야 날짜별 추이를 비교할 수 있다는 점을 체중 입력 화면 가까이에 둔다.
 */
export function WeightGuide({ variant = "card" }: { variant?: "card" | "inline" }) {
  const text =
    "가장 정확한 측정 시점: 매일 아침 기상 직후, 화장실에 다녀온 뒤 공복 상태에서 가벼운 옷차림으로 재세요. 같은 조건에서 재야 날짜별 체중 추이를 정확하게 비교할 수 있어요.";

  if (variant === "inline") {
    return (
      <p className="flex gap-1.5 text-[11px] leading-relaxed text-slate-500">
        <span aria-hidden className="mt-[1px] shrink-0 text-brand-600">
          ⓘ
        </span>
        <span>{text}</span>
      </p>
    );
  }

  return (
    <section className="rounded-2xl border border-brand-100 bg-brand-50/70 px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-800">
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8h.01M11 12h1v4h1" />
        </svg>
        체중은 언제, 어떻게 재나요?
      </p>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{text}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
        측정할 때마다 시간·옷차림·측정 조건(공복 등)을 같게 맞추면 주간·월간 변화가 더 또렷하게 보입니다.
      </p>
    </section>
  );
}
