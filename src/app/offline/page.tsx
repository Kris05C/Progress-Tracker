import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-zinc-50 dark:bg-zinc-950">
      <div className="max-w-md w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-4">
        <WifiOff className="h-10 w-10 mx-auto text-zinc-400" />
        <h1 className="text-xl font-semibold">You are offline</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          CareerPilot requires an internet connection to sync your plans and
          progress audits with PostgreSQL.
        </p>
        <Button asChild>
          <Link href="/dashboard">Retry Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
