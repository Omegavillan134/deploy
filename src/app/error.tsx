"use client";

import Icon from "@/components/ui/Icon";
import { useRouter } from "next/navigation";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  return (
    <main className="flex min-h-[60vh] items-center justify-center bg-mint-50/40 px-4">
      <div className="card max-w-md p-8 text-center">
        <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-50 text-red-600">
          <Icon name="error" className=" text-3xl" />
        </span>
        <h1 className="mt-4 text-xl font-extrabold text-forest-900">Something went wrong</h1>
        <p className="mt-2 text-sm text-ink-soft">
          We couldn’t load this page. Please try again in a moment.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={() => { router.refresh(); reset(); }} className="btn-primary btn-sm">Try again</button>
          <a href="/dashboard" className="btn-outline btn-sm">Go to dashboard</a>
        </div>
      </div>
    </main>
  );
}
