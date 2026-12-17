import { requireProfile } from "@/lib/supabase/server";
import { proficiencyLabel } from "@/lib/labels";
import type { Skill } from "@/lib/types";

const dot = { available: "bg-emerald-400", busy_light: "bg-amber-400", unavailable: "bg-red-400" } as const;
const dotText = { available: "متاح", busy_light: "مشغول جزئياً", unavailable: "مضغوط" } as const;

export default async function TalentPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { supabase } = await requireProfile();
  const [{ data: people }, { data: skills }] = await Promise.all([
    supabase.from("users").select("id, full_name, department, job_title, availability_status, total_xp").order("total_xp", { ascending: false }),
    supabase.from("user_skills").select("*"),
  ]);

  const byUser = new Map<string, Skill[]>();
  ((skills ?? []) as Skill[]).forEach((s) => byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]));
  const needle = q?.trim().toLowerCase();
  const list = (people ?? []).filter((p) => !needle
    || p.full_name.toLowerCase().includes(needle)
    || (p.department ?? "").toLowerCase().includes(needle)
    || (byUser.get(p.id) ?? []).some((s) => s.skill_name.toLowerCase().includes(needle)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">سوق المواهب</h1>
          <p className="mt-1 text-stone-500">اكتشف المهارات الموجودة في شركتك، الأساسية والخفية.</p>
        </div>
        <form className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="ابحث بمهارة أو اسم أو قسم..." className="input w-72" />
          <button className="btn-ghost">بحث</button>
        </form>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => {
          const sk = byUser.get(p.id) ?? [];
          return (
            <div key={p.id} className="card">
              <div className="flex items-center gap-3">
                <span className="relative grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-cyan-400 to-indigo-500 font-bold text-white">
                  {p.full_name.charAt(0)}
                  <span className={`absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full border-2 border-panel ${dot[p.availability_status as keyof typeof dot]}`} />
                </span>
                <div className="flex-1 leading-tight">
                  <p className="font-semibold">{p.full_name}</p>
                  <p className="text-xs text-stone-500">{[p.job_title, p.department].filter(Boolean).join(" — ") || "—"}</p>
                </div>
                <span className="text-xs font-bold text-amber-300" dir="ltr">{p.total_xp} XP</span>
              </div>
              <p className="mt-2 text-xs text-stone-400">{dotText[p.availability_status as keyof typeof dotText]}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {sk.map((s) => (
                  <span key={s.id} className={`chip border ${s.skill_type === "hidden"
                    ? "border-violet-400/30 bg-violet-500/10 text-violet-300"
                    : "border-cyan-400/30 bg-cyan-400/10 text-cyan-300"}`}
                    title={proficiencyLabel[s.proficiency]}>
                    {s.skill_name}{s.proficiency === "expert" ? " ★" : ""}
                  </span>
                ))}
                {!sk.length && <span className="text-xs text-stone-400">لم يضف مهارات بعد</span>}
              </div>
            </div>
          );
        })}
      </div>
      {!list.length && <p className="card text-sm text-stone-500">لا يوجد زملاء بهذه المهارة. قد تكون فرصة تدريب!</p>}
      <p className="text-xs text-stone-400">بنفسجي = مهارة خفية · ★ = خبير</p>
    </div>
  );
}
