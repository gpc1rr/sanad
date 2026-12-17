import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import type { Reward } from "@/lib/types";
import { HRRedemptions, HRRewards, HRMembers } from "./HRPanels";
import InviteCard from "./InviteCard";

type Stats = {
  totals: { tasks: number; completed: number; open: number; minutes_saved: number; avg_resolution_hours: number | null; avg_rating: number | null; hourly_rate: number };
  stuck_departments: { department: string; tasks: number; still_open: number }[];
  top_helpers: { full_name: string; department: string; tasks: number; rating: number | null }[];
  rare_skills: { skill: string; demand: number; holders: number }[];
};

function Bars({ rows, max }: { rows: { label: string; value: number; sub?: string }[]; max: number }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between text-sm"><span>{r.label}</span><span className="text-stone-500">{r.sub ?? r.value}</span></div>
          <div className="h-2.5 rounded-full bg-stone-100">
            <div className="h-2.5 rounded-full bg-brand-500" style={{ width: `${Math.max(4, (r.value / (max || 1)) * 100)}%` }} />
          </div>
        </li>
      ))}
      {!rows.length && <li className="text-sm text-stone-400">لا توجد بيانات بعد</li>}
    </ul>
  );
}

export default async function HRPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days } = await searchParams;
  const { supabase, profile } = await requireProfile();
  if (profile.role === "employee") redirect("/");
  const isHR = profile.role === "hr_admin";
  const period = Number(days) || 30;

  const { data } = await supabase.rpc("hr_stats", { p_days: period });
  const s = data as Stats;
  const saved = Math.round((s.totals.minutes_saved / 60) * Number(s.totals.hourly_rate));

  const [{ data: pending }, { data: rewards }, { data: members }] = isHR
    ? await Promise.all([
        supabase.from("point_transactions").select("id, user_id, reward_id, amount, created_at").eq("status", "pending_hr").order("created_at"),
        supabase.from("rewards_catalog").select("*").order("points_cost"),
        supabase.from("users").select("id, full_name, email, department, role, total_xp").order("full_name"),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const nameOf = new Map((members ?? []).map((m) => [m.id, m.full_name]));
  const rewardOf = new Map(((rewards ?? []) as Reward[]).map((r) => [r.id, r.title]));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">لوحة الإدارة</h1>
          <p className="mt-1 text-stone-500">صورة حية عن التعاون والاختناقات في الشركة</p>
        </div>
        <div className="flex gap-2">
          {[7, 30, 90].map((d) => (
            <a key={d} href={`/hr?days=${d}`} className={`btn ${period === d ? "seg-on" : "btn-ghost"}`}>{d} يوم</a>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          ["طلبات المساعدة", s.totals.tasks],
          ["مكتملة", s.totals.completed],
          ["ما زالت مفتوحة", s.totals.open],
          ["متوسط زمن الحل", s.totals.avg_resolution_hours != null ? `${s.totals.avg_resolution_hours} س` : "—"],
          ["توفير تقديري", `${saved.toLocaleString("en-US")} ر.س`],
        ].map(([l, v]) => (
          <div key={l} className="card">
            <p className="text-xs text-stone-500">{l}</p>
            <p className="mt-1 text-2xl font-bold text-cyan-300">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card">
          <h2 className="mb-4 font-semibold">الأقسام الأكثر تعثراً</h2>
          <Bars max={Math.max(...s.stuck_departments.map((d) => d.tasks), 1)}
            rows={s.stuck_departments.map((d) => ({ label: d.department, value: d.tasks, sub: `${d.tasks} طلب · ${d.still_open} مفتوح` }))} />
        </div>
        <div className="card">
          <h2 className="mb-4 font-semibold">الموظفون الأكثر تعاوناً</h2>
          <Bars max={Math.max(...s.top_helpers.map((h) => h.tasks), 1)}
            rows={s.top_helpers.map((h) => ({ label: `${h.full_name} — ${h.department}`, value: h.tasks, sub: `${h.tasks} مساعدة${h.rating ? ` · ${h.rating}★` : ""}` }))} />
        </div>
        <div className="card">
          <h2 className="mb-4 font-semibold">المهارات النادرة (طلب عالٍ وقلة من يملكها)</h2>
          <ul className="space-y-2 text-sm">
            {s.rare_skills.map((r) => (
              <li key={r.skill} className="flex justify-between">
                <span>{r.skill}</span>
                <span className={r.holders === 0 ? "font-semibold text-red-300" : "text-stone-500"}>
                  طُلبت {r.demand} · يملكها {r.holders}
                </span>
              </li>
            ))}
            {!s.rare_skills.length && <li className="text-stone-400">لا توجد بيانات بعد</li>}
          </ul>
          <p className="mt-4 text-xs text-stone-400">المهارات التي لا يملكها أحد = فرص تدريب أو توظيف.</p>
        </div>
      </div>

      {isHR && (
        <>
          <InviteCard />
          <HRRedemptions items={(pending ?? []).map((p) => ({
            id: p.id, who: nameOf.get(p.user_id) ?? "—", reward: rewardOf.get(p.reward_id) ?? "—", amount: Math.abs(p.amount), at: p.created_at }))} />
          <HRRewards rewards={(rewards ?? []) as Reward[]} />
          <HRMembers members={(members ?? []).map((m) => ({ ...m, role: m.role }))} me={profile.id} />
        </>
      )}
    </div>
  );
}
