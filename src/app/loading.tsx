import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
      <PageSkeleton label="Health Log를 준비하고 있습니다" />
    </main>
  );
}
