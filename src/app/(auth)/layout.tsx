import Link from "next/link";
import { Compass } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-zinc-50 dark:bg-zinc-950">
      <Link href="/" className="flex items-center gap-2.5 mb-8">
        <div className="h-9 w-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shadow-xs">
          <Compass className="h-5 w-5" />
        </div>
        <div>
          <div className="text-base font-semibold tracking-tight leading-none">
            CareerPilot
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            AI Career Accountability System
          </div>
        </div>
      </Link>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
