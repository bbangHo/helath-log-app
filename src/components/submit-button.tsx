"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/cn";
import { buttonPrimary } from "@/components/ui";

/**
 * 폼 제출 중 상태를 보여주는 버튼.
 * 서버 저장이 몇 초 걸려도 "눌렸는지 안 눌렸는지" 모르는 일이 없도록
 * 진행 표시와 중복 제출 방지를 한곳에서 처리한다.
 */
export function SubmitButton({
  children,
  pendingLabel = "저장 중…",
  className,
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={cn(buttonPrimary, className)}
    >
      {pending ? (
        <>
          <span
            aria-hidden="true"
            className="mr-2 h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
          />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
