import Link from "next/link";
import { redirect } from "next/navigation";
import { Compass, ArrowRight, BellRing, ClipboardCheck, LineChart, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col">
      <header className="border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/70 dark:bg-zinc-950/70 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center">
              <Compass className="h-4 w-4" />
            </div>
            <span className="font-semibold tracking-tight">CareerPilot</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-6 py-16 sm:py-24 flex flex-col justify-center">
        <div className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-300">
            AI Engineering Internship &amp; 3rd-Year PPO Accountability System
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Daily execution that turns preparation into offers.
          </h1>

          <p className="text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
            CareerPilot enforces a two-step daily engineering loop: commit to concrete
            C++ DSA, Python, Full-Stack, and AI Engineering targets at{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              10:25 PM IST
            </span>{" "}
            and submit an honest execution audit at{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              10:00 AM IST
            </span>{" "}
            backed by PostgreSQL, Web Push notifications, and real analytics.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button size="lg" asChild>
              <Link href="/signup">
                Start Accountability Loop
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">Sign in to Dashboard</Link>
            </Button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-16">
          {[
            {
              icon: BellRing,
              title: "Twice-Daily Server Reminders",
              desc: "Timezone-aware Web Push & fallback reminders at 10:25 PM & 10:00 AM IST.",
            },
            {
              icon: ClipboardCheck,
              title: "Anti-Tutorial-Trap Audit",
              desc: "Separates watching videos from independent coding and shipped builds.",
            },
            {
              icon: LineChart,
              title: "Real Execution Analytics",
              desc: "Track C++ DSA, Python programs, roadmap mastery, and project milestones.",
            },
            {
              icon: ShieldCheck,
              title: "Private PostgreSQL + RLS",
              desc: "Row-Level Security ensures every learning record stays strictly yours.",
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/50 p-5 space-y-2"
              >
                <Icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h2 className="text-sm font-semibold">{f.title}</h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
