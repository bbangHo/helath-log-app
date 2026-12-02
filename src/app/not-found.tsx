import Link from "next/link";
import { buttonGhost, buttonPrimary } from "@/components/ui";

/** notFound() 로 떨어졌을 때(예: 남의 운동 세션 ID) 보여 주는 404 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">404</p>
      <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
        찾으려는 기록이 없습니다
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        삭제되었거나 이 계정에 없는 기록입니다. 목록으로 돌아가 다시 골라 주세요.
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <Link href="/" className={buttonPrimary}>
          홈으로
        </Link>
        <Link href="/workouts" className={buttonGhost}>
          운동 기록
        </Link>
      </div>
    </main>
  );
}
