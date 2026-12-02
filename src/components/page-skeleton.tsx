import { Card } from "@/components/ui";

/**
 * 페이지 이동 중 보여 주는 골격(skeleton).
 * 실제 카드와 같은 여백·높이를 써서, 내용이 도착했을 때 화면이 튀지 않게 한다.
 */
export function PageSkeleton({ label = "불러오는 중…" }: { label?: string }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-8 w-40 animate-pulse rounded-lg bg-slate-100" />
      <Card>
        <div className="space-y-2">
          <div className="h-4 w-28 animate-pulse rounded bg-slate-100" />
          <div className="h-24 animate-pulse rounded-xl bg-slate-50" />
          <p className="pt-1 text-[11px] text-slate-400">{label}</p>
        </div>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <div className="h-16 animate-pulse rounded-xl bg-slate-50" />
        </Card>
        <Card>
          <div className="h-16 animate-pulse rounded-xl bg-slate-50" />
        </Card>
      </div>
    </div>
  );
}
