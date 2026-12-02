import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * 조건부 클래스 조합을 한 곳으로 모은다.
 *
 * - `clsx` 로 falsy 값을 걸러내고, `twMerge` 로 뒤에 온 Tailwind 클래스가 앞의 같은 계열 클래스를
 *   덮어쓰게 한다(`px-2 px-4` → `px-4`). 그래서 컴포넌트는 기본 클래스와 덮어쓸 클래스를
 *   순서대로 넘기기만 하면 되고, `!important`(`!bg-brand-50`) 같은 우회를 쓰지 않아도 된다.
 *
 *   <Card className="bg-brand-50">  →  기본 bg-white 를 bg-brand-50 이 덮어쓴다
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
