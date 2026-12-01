"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import type { FormAction } from "@/lib/action-types";
import {
  guestAddCondition,
  guestAddIntakePlan,
  guestAddMeal,
  guestAddMealRule,
  guestAddProgramExercise,
  guestAddSupplement,
  guestAddWater,
  guestAddWeight,
  guestAddWorkoutDay,
  guestAddWorkoutSession,
  guestAddWorkoutSet,
  guestCreateProgram,
  guestCreateProgramFromTemplate,
  guestDeleteCondition,
  guestDeleteIntakePlan,
  guestDeleteMeal,
  guestDeleteMealRule,
  guestDeleteProgram,
  guestDeleteProgramExercise,
  guestDeleteSupplement,
  guestDeleteWater,
  guestDeleteWeight,
  guestDeleteWorkoutDay,
  guestDeleteWorkoutSession,
  guestDeleteWorkoutSet,
  guestLoadTodayMeals,
  guestLoadTodayWorkout,
  guestSaveProfile,
  guestSaveTargets,
  guestToggleProgramActive,
  guestToggleSupplementActive,
  guestToggleSupplementTaken,
  guestUpdateIntakePlanStatus,
  type GuestMutation,
} from "@/lib/guest/mutations";

export type GuestActions = {
  addMeal: FormAction;
  deleteMeal: FormAction;
  addIntakePlan: FormAction;
  updateIntakePlanStatus: FormAction;
  deleteIntakePlan: FormAction;
  addWater: FormAction;
  deleteWater: FormAction;
  toggleSupplementTaken: FormAction;
  addWeight: FormAction;
  deleteWeight: FormAction;
  addCondition: FormAction;
  deleteCondition: FormAction;
  addWorkoutSession: FormAction;
  deleteWorkoutSession: FormAction;
  addWorkoutSet: FormAction;
  deleteWorkoutSet: FormAction;
  createProgram: FormAction;
  createProgramFromTemplate: FormAction;
  deleteProgram: FormAction;
  toggleProgramActive: FormAction;
  addWorkoutDay: FormAction;
  deleteWorkoutDay: FormAction;
  addProgramExercise: FormAction;
  deleteProgramExercise: FormAction;
  addMealRule: FormAction;
  deleteMealRule: FormAction;
  loadTodayWorkout: FormAction;
  loadTodayMeals: FormAction;
  saveProfile: FormAction;
  saveTargets: FormAction;
  addSupplement: FormAction;
  toggleSupplementActive: FormAction;
  deleteSupplement: FormAction;
};

const MUTATIONS = {
  addMeal: guestAddMeal,
  deleteMeal: guestDeleteMeal,
  addIntakePlan: guestAddIntakePlan,
  updateIntakePlanStatus: guestUpdateIntakePlanStatus,
  deleteIntakePlan: guestDeleteIntakePlan,
  addWater: guestAddWater,
  deleteWater: guestDeleteWater,
  toggleSupplementTaken: guestToggleSupplementTaken,
  addWeight: guestAddWeight,
  deleteWeight: guestDeleteWeight,
  addCondition: guestAddCondition,
  deleteCondition: guestDeleteCondition,
  addWorkoutSession: guestAddWorkoutSession,
  deleteWorkoutSession: guestDeleteWorkoutSession,
  addWorkoutSet: guestAddWorkoutSet,
  deleteWorkoutSet: guestDeleteWorkoutSet,
  createProgram: guestCreateProgram,
  createProgramFromTemplate: guestCreateProgramFromTemplate,
  deleteProgram: guestDeleteProgram,
  toggleProgramActive: guestToggleProgramActive,
  addWorkoutDay: guestAddWorkoutDay,
  deleteWorkoutDay: guestDeleteWorkoutDay,
  addProgramExercise: guestAddProgramExercise,
  deleteProgramExercise: guestDeleteProgramExercise,
  addMealRule: guestAddMealRule,
  deleteMealRule: guestDeleteMealRule,
  loadTodayWorkout: guestLoadTodayWorkout,
  loadTodayMeals: guestLoadTodayMeals,
  saveProfile: guestSaveProfile,
  saveTargets: guestSaveTargets,
  addSupplement: guestAddSupplement,
  toggleSupplementActive: guestToggleSupplementActive,
  deleteSupplement: guestDeleteSupplement,
} satisfies Record<string, GuestMutation>;

/**
 * 게스트 모드의 폼 동작 묶음.
 * 쓰기는 이미 localStorage 에 반영되고(구독 중인 화면이 다시 그려진다),
 * 서버 액션처럼 다른 화면으로 넘어가야 할 때만 이동한다.
 */
export function useGuestActions(): GuestActions {
  const router = useRouter();

  return useMemo(() => {
    const wrap = (mutation: GuestMutation): FormAction => async (formData) => {
      const target = await mutation(formData);
      if (!target) return;
      const current = `${window.location.pathname}${window.location.search}`;
      if (target !== current) router.push(target);
    };

    const built = {} as GuestActions;
    for (const [name, mutation] of Object.entries(MUTATIONS)) {
      (built as Record<string, FormAction>)[name] = wrap(mutation);
    }
    return built;
  }, [router]);
}
