"use client";

import { useMemo } from "react";
import { useGuestActions } from "@/components/guest/actions";
import { GuestLoading } from "@/components/guest/loading";
import { useGuestSnapshot } from "@/components/guest/use-guest";
import { SettingsView, type SettingsData } from "@/app/(app)/settings/view";
import { guestAllSupplements, guestPolicies, guestProfile } from "@/lib/guest/query";
import { readGuest } from "@/lib/guest/store";

export function SettingsGuest({ saved, error }: { saved?: string | null; error?: string | null }) {
  const version = useGuestSnapshot();
  const actions = useGuestActions();

  const data = useMemo<SettingsData | null>(() => {
    if (version === null) return null;
    const state = readGuest();
    const { profile, targets } = guestProfile(state);
    const savedLabel =
      saved === "profile"
        ? "프로필이 저장되었습니다."
        : saved === "targets"
          ? "영양 목표가 저장되었습니다."
          : saved === "supplement"
            ? "영양제가 추가되었습니다."
            : null;
    return {
      profile,
      targets,
      supplements: guestAllSupplements(state),
      policies: guestPolicies(state),
      email: null,
      savedLabel,
      error: error ?? null,
    };
  }, [version, saved, error]);

  if (!data) return <GuestLoading label="이 브라우저에 저장된 설정을 불러오고 있습니다" />;
  return <SettingsView data={data} actions={actions} />;
}
