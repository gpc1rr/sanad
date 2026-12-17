import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import NotificationBell from "@/components/NotificationBell";
import NavLinks, { type NavItem } from "@/components/NavLinks";
import Logo from "@/components/Logo";
import { signOut } from "@/app/actions";

export const dynamic = "force-dynamic";

const dotColor = { available: "bg-emerald-400", busy_light: "bg-amber-400", unavailable: "bg-red-400" } as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireProfile();
  const { data: notifs } = await supabase
    .from("notifications").select("*").eq("user_id", profile.id)
    .order("created_at", { ascending: false }).limit(20);

  const links: NavItem[] = [
    { href: "/", label: "لوحة المهام", en: "Bounties" },
    { href: "/talent", label: "سوق المواهب", en: "Talent" },
    { href: "/tasks", label: "سوق المهام", en: "Marketplace" },
    { href: "/rewards", label: "متجر المكافآت", en: "Rewards" },
    { href: "/leaderboard", label: "لوحة الشرف", en: "Leaderboard" },
    ...(profile.role !== "employee" ? [{ href: "/hr", label: "التحليلات", en: "Analytics" }] : []),
  ];

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-40 border-b border-white/[0.06] bg-ink/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <Link href="/"><Logo /></Link>

          <form action="/tasks" className="mr-auto hidden md:block">
            <div className="relative">
              <input name="q" placeholder="ابحث عن مهارة، مهمة، أو زميل..." className="input w-64 pl-9" />
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
            </div>
          </form>

          <div className="mr-auto flex items-center gap-3 md:mr-0">
            <NotificationBell userId={profile.id} initial={notifs ?? []} />
            <span className="hidden items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-300 lg:flex" dir="ltr">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> AI Matching Online
            </span>
            <Link href="/rewards" className="hidden text-left leading-tight sm:block">
              <span className="block text-[11px] text-stone-400">محفظة النقاط:</span>
              <span className="block font-bold text-amber-300" dir="ltr">{profile.points_balance.toLocaleString("en-US")} XP</span>
            </Link>
            <Link href="/tasks/new" className="btn-primary hidden sm:inline-flex">+ اطلب مساعدة</Link>
            <Link href="/profile" className="flex items-center gap-2 rounded-xl px-1 py-1 hover:bg-white/5">
              <span className="hidden text-sm font-semibold lg:inline">{profile.full_name}</span>
              <span className="relative grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-cyan-400 to-indigo-500 text-sm font-bold text-white">
                {profile.full_name.charAt(0)}
                <span className={`absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full border-2 border-ink ${dotColor[profile.availability_status]}`} />
              </span>
            </Link>
            <form action={signOut}>
              <button className="text-xs text-stone-400 hover:text-stone-800">خروج</button>
            </form>
          </div>
        </div>
        <div className="border-t border-white/[0.04]">
          <div className="mx-auto max-w-7xl px-4">
            <NavLinks items={links} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
      <Link href="/tasks/new" className="btn-primary no-print fixed bottom-5 left-5 z-40 rounded-full sm:hidden">+ اطلب مساعدة</Link>
    </div>
  );
}
