import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import TaskCard from "@/components/TaskCard";
import AvailabilityPills from "@/components/AvailabilityPills";
import { statusLabel } from "@/lib/labels";
import type { Reward, Task } from "@/lib/types";

type Match = { user_id: string; full_name: string; availability_status: string; score: number; matched_skills: string[] };
type Leader = { user_id: string; full_name: string; department: string | null; points: number; tasks_done: number };

const TABS = [
  { key: "all", label: "الكل" },
  { key: "skills", label: "مهاراتك" },
  { key: "urgent", label: "عاجل جداً" },
  { key: "double", label: "مكافآت مضاعفة" },
] as const;

const availText: Record<string, string> = { available: "متاح الآن", busy_light: "مشغول جزئياً", unavailable: "مضغوط" };

function Icon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
      <path d={d} />
    </svg>
  );
}

function Stat({ label, value, hint, icon, good }: { label: string; value: string; hint?: string; icon: string; good?: boolean }) {
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-stone-500">{label}</p>
        <Icon d={icon} />
      </div>
      <p className="mt-2 text-2xl font-bold text-stone-900">{value}</p>
      {hint && <p className={`mt-1 text-xs ${good ? "text-emerald-300" : "text-stone-400"}`}>{hint}</p>}
    </div>
  );
}

function SmartMatch({ task, matches }: { task: Task | null; matches: Match[] }) {
  if (!task) {
    return (
      <div className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-stone-500">
        اطرح مهمة وسيعرض لك النظام هنا أفضل الزملاء المطابقين لحظياً.
        <Link href="/tasks/new" className="btn-ghost mt-3 w-full">+ اطلب مساعدة</Link>
      </div>
    );
  }
  const maxScore = task.required_skills.length * 3 + 1 || 4;
  const rows = matches.slice(0, 3);
  const h = Math.max(rows.length, 1) * 76;
  const ys = rows.map((_, i) => 38 + i * 76);
  return (
    <div className="grid grid-cols-[1fr_70px_1fr] items-center">
      <div className="space-y-3">
        {rows.length === 0 && <p className="text-xs text-stone-500">لا توجد مطابقة مباشرة بعد</p>}
        {rows.map((m) => (
          <div key={m.user_id} className="flex h-16 items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-400/[0.07] px-3 shadow-[0_0_14px_rgba(34,211,238,0.15)]">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-cyan-400 to-indigo-500 text-xs font-bold text-white">
              {m.full_name.charAt(0)}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold">{m.full_name}</p>
              <p className="text-xs text-emerald-300">مطابقة {Math.min(99, Math.round((Number(m.score) / maxScore) * 100))}%</p>
              <p className="text-[11px] text-stone-500">{availText[m.availability_status]}</p>
            </div>
          </div>
        ))}
      </div>
      <svg viewBox={`0 0 70 ${h}`} className="h-full w-full" preserveAspectRatio="none" aria-hidden>
        {ys.map((y, i) => (
          <g key={i}>
            <path d={`M0 ${y} C 35 ${y}, 35 ${h / 2}, 70 ${h / 2}`} stroke="#22d3ee" strokeOpacity="0.7" strokeWidth="1.5" fill="none" />
            <circle cx="0" cy={y} r="3.5" fill="#22d3ee" />
          </g>
        ))}
        <circle cx="70" cy={h / 2} r="4" fill="#34d399" />
      </svg>
      <Link href={`/tasks/${task.id}`} className="rounded-xl border border-emerald-400/40 bg-emerald-400/[0.07] p-3 hover:border-emerald-400/70">
        <p className="line-clamp-2 text-sm font-semibold">{task.title}</p>
        <p className="mt-1 text-xs text-stone-500">{statusLabel[task.status].text}</p>
      </Link>
    </div>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "all" } = await searchParams;
  const { supabase, profile } = await requireProfile();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();

  const [{ data: skills }, { data: open }, { data: mine }, { data: helping }, { data: people }, { data: month }, { data: leaders }, { data: rewards }] =
    await Promise.all([
      supabase.from("user_skills").select("skill_name").eq("user_id", profile.id),
      supabase.from("tasks").select("*").eq("status", "open").neq("creator_id", profile.id).order("created_at", { ascending: false }).limit(60),
      supabase.from("tasks").select("*").eq("creator_id", profile.id).in("status", ["open", "in_progress", "review"]).order("created_at", { ascending: false }),
      supabase.from("tasks").select("*").eq("helper_id", profile.id).in("status", ["in_progress", "review"]).order("created_at", { ascending: false }),
      supabase.from("users").select("id, full_name, department"),
      supabase.from("tasks").select("status, estimated_minutes").gte("created_at", monthStart).limit(2000),
      supabase.rpc("leaderboard", { p_since: monthStart }),
      supabase.from("rewards_catalog").select("*").eq("is_active", true).order("points_cost").limit(3),
    ]);

  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const mySkills = (skills ?? []).map((s) => s.skill_name.toLowerCase());
  const fits = (t: Task) => t.required_skills.some((r) => mySkills.some((m) => m.includes(r.toLowerCase()) || r.toLowerCase().includes(m)));
  const openTasks = (open ?? []) as Task[];
  const matched = openTasks.filter(fits);

  const list = openTasks
    .filter((t) => tab === "skills" ? fits(t) : tab === "urgent" ? t.urgency === "critical" : tab === "double" ? t.urgency !== "normal" : true)
    .sort((a, b) => (b.urgency === "critical" ? 1 : 0) - (a.urgency === "critical" ? 1 : 0));

  const m = month ?? [];
  const done = m.filter((t) => t.status === "completed");
  const live = m.filter((t) => t.status !== "cancelled");
  const hours = Math.round(done.reduce((s, t) => s + t.estimated_minutes, 0) / 60);
  const rate = live.length ? ((done.length / live.length) * 100).toFixed(1) : "—";

  const myOpen = ((mine ?? []) as Task[]).find((t) => t.status === "open") ?? null;
  const { data: matches } = myOpen ? await supabase.rpc("match_helpers", { p_task_id: myOpen.id, p_limit: 3 }) : { data: [] };

  const first = profile.full_name.split(" ")[0];
  const rewardIcons = ["M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8z", "M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"];

  return (
    <div className="space-y-6">
      <div className="card-glow py-6 text-center text-2xl font-bold text-stone-900">
        {matched.length
          ? <>مرحباً {first}! هناك {matched.length} مهمة عالقة تحتاج لمهاراتك اليوم ✨</>
          : <>مرحباً {first}! هناك {openTasks.length} مهمة مفتوحة لدى زملائك اليوم ✨</>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* العمود الرئيسي */}
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Stat label="معدل تعاون الموظفين" value={rate === "—" ? "—" : `${rate}%`} hint="مهام حُلّت من المطروحة هذا الشهر" icon="M22 12h-4l-3 9L9 3l-3 9H2" />
            <Stat label="نقاطك الحالية" value={`${profile.points_balance.toLocaleString("en-US")} نقطة`} hint={`طلبات مساعدة متبقية: ${profile.help_requests_quota}`} icon="M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.2 13.9 7 23l5-3 5 3-1.2-9.1" />
            <Stat label="الساعات الموفرة للشركة" value={`${hours} ساعة عمل`} hint="هذا الشهر" icon="M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z" />
            <Stat label="المهام المحلولة هذا الشهر" value={`${done.length} مهمة`} icon="M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3" good />
          </div>

          {(helping?.length ?? 0) > 0 && (
            <section className="card space-y-3">
              <h2 className="font-bold">مهام تساعد فيها الآن</h2>
              {((helping ?? []) as Task[]).map((t) => (
                <Link key={t.id} href={`/tasks/${t.id}`} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 hover:border-cyan-400/40">
                  <span>{t.title}</span>
                  <span className={`chip ${statusLabel[t.status].cls}`}>{statusLabel[t.status].text}</span>
                </Link>
              ))}
            </section>
          )}

          <section className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-3">
              <h2 className="font-bold">المهام المتعثرة النشطة <span className="text-stone-400" dir="ltr">| Active Task Bounties</span></h2>
              <div className="flex gap-1 text-sm">
                {TABS.map((t) => (
                  <Link key={t.key} href={t.key === "all" ? "/" : `/?tab=${t.key}`}
                    className={`rounded-lg px-3 py-1.5 ${tab === t.key ? "bg-cyan-400/10 text-cyan-300" : "text-stone-500 hover:text-stone-800"}`}>
                    {t.label}
                  </Link>
                ))}
              </div>
            </div>
            {list.length ? (
              <div className="space-y-4">
                {list.slice(0, 12).map((t) => (
                  <TaskCard key={t.id} task={t} department={who.get(t.creator_id)?.department} canHelp />
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-stone-500">
                {tab === "skills" && !mySkills.length
                  ? <>أضف مهاراتك من <Link href="/profile" className="text-cyan-300 underline">بروفايلك</Link> حتى نعرض لك المهام المناسبة.</>
                  : "لا توجد مهام في هذا التصنيف حالياً 🎉"}
              </p>
            )}
          </section>

          {(mine?.length ?? 0) > 0 && (
            <section className="card space-y-3">
              <h2 className="font-bold">طلباتي الجارية</h2>
              {((mine ?? []) as Task[]).map((t) => (
                <Link key={t.id} href={`/tasks/${t.id}`} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 hover:border-cyan-400/40">
                  <span>{t.title}</span>
                  <span className={`chip ${statusLabel[t.status].cls}`}>{statusLabel[t.status].text}</span>
                </Link>
              ))}
            </section>
          )}
        </div>

        {/* الشريط الجانبي */}
        <aside className="space-y-6 lg:order-first">
          <section className="card">
            <h2 className="mb-4 font-bold">المطابقة الذكية بالذكاء الاصطناعي <span className="text-xs font-normal text-stone-400" dir="ltr">AI Smart Match</span></h2>
            <SmartMatch task={myOpen} matches={(matches ?? []) as Match[]} />
          </section>

          <section className="card">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">الموظفون الأكثر تعاوناً هذا الشهر</h2>
              <Link href="/leaderboard" className="text-xs text-cyan-400 hover:underline">الكل</Link>
            </div>
            <ul className="space-y-3">
              {((leaders ?? []) as Leader[]).slice(0, 3).map((l, i) => (
                <li key={l.user_id} className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-slate-500 to-slate-700 text-sm font-bold text-white">{l.full_name.charAt(0)}</span>
                  <div className="flex-1 leading-tight">
                    <p className="text-sm font-semibold">{l.full_name}</p>
                    <span className="chip mt-1 border border-white/10 text-[11px] text-stone-500">{["🥇", "🥈", "🥉"][i]} منقذ المشاريع</span>
                  </div>
                  <span className="font-bold text-stone-900" dir="ltr">{Number(l.points).toLocaleString("en-US")} XP</span>
                </li>
              ))}
              {!leaders?.length && <li className="text-sm text-stone-500">كن أول من يساعد هذا الشهر!</li>}
            </ul>
          </section>

          <section className="card">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">متجر المكافآت المتاحة</h2>
              <Link href="/rewards" className="text-xs text-cyan-400 hover:underline">المتجر</Link>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {((rewards ?? []) as Reward[]).map((r, i) => (
                <Link key={r.id} href="/rewards" className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-center hover:border-cyan-400/40">
                  <Icon d={rewardIcons[i % 3]} />
                  <span className="text-xs font-semibold leading-snug">{r.title}</span>
                  <span className="text-xs text-amber-300">{r.points_cost} نقطة</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="card">
            <h2 className="mb-3 font-bold">حالة تواجدك:</h2>
            <AvailabilityPills userId={profile.id} value={profile.availability_status} />
          </section>
        </aside>
      </div>
    </div>
  );
}
