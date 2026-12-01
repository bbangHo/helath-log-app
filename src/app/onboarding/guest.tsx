"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { OnboardingForm } from "@/components/onboarding-form";
import type { OnboardingState } from "@/app/actions/settings";
import { guestCompleteOnboarding } from "@/lib/guest/mutations";

/** 비회원 온보딩: 프로필·영양 목표를 이 브라우저에 저장하고 홈으로 보낸다. */
export function OnboardingGuest() {
  const router = useRouter();

  const action = useCallback(async (_prev: OnboardingState, formData: FormData): Promise<OnboardingState> => {
    try {
      const target = await guestCompleteOnboarding(formData);
      router.push(target);
      return {};
    } catch {
      return { error: "저장하지 못했습니다. 브라우저 저장 공간을 확인한 뒤 다시 시도해 주세요." };
    }
  }, [router]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <p className="text-xs font-semibold text-brand-600">Health Log · 게스트 모드</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">내 프로필 설정</h1>
        <p className="mt-1 text-sm text-slate-500">
          지금 입력한 값은 이 브라우저에만 저장됩니다. 나중에 로그인하거나 회원가입하면 그대로 계정으로 옮겨 드립니다.
        </p>
      </div>
      <OnboardingForm
        email="게스트 모드 (브라우저 저장)"
        action={action}
        submitLabel="게스트로 시작하기"
        footerNote="저장하면 이 브라우저에 기록이 남습니다. 로그인·회원가입하면 그때까지의 기록을 계정으로 옮겨 드립니다."
      />
      <p className="pb-6 text-center text-[11px] leading-relaxed text-slate-400">
        <Link href="/login" className="text-brand-600 underline">
          로그인 · 회원가입
        </Link>
        하면 기록이 계정에 저장되어 다른 기기에서도 이어집니다.
      </p>
    </main>
  );
}
