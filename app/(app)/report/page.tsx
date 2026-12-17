import { requireProfile } from "@/lib/supabase/server";
import PrintButton from "@/components/PrintButton";
import type { Task } from "@/lib/types";

export default async function ImpactReport() {
  const { supabase, profile } = await requireProfile();
  const [{ data: helped }, { data: skills }, { data: org }] = await Promise.all([
    supabase.from("tasks").select("*").eq("helper_id", profile.id).eq("status", "completed").order("completed_at", { ascending: false }),
    supabase.from("user_skills").select("skill_name, skill_type").eq("user_id", profile.id),
    supabase.from("organizations").select("name, freelancer_hourly_rate").single(),
  ]);
  const tasks = (helped ?? []) as Task[];
  const minutes = tasks.reduce((s, t) => s + t.estimated_minutes, 0);
  const rated = tasks.filter((t) => t.rating);
  const avg = rated.length ? (rated.reduce((s, t) => s + (t.rating ?? 0), 0) / rated.length).toFixed(1) : "—";
  const saved = Math.round((minutes / 60) * Number(org?.freelancer_hourly_rate ?? 150));

  const { data: people } = await supabase.from("users").select("id, department");
  const depts = new Set(tasks.map((t) => people?.find((p) => p.id === t.creator_id)?.department).filter(Boolean));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="no-print flex justify-end"><PrintButton /></div>
      <div className="card space-y-1 border-t-4 border-t-cyan-400 p-8">
        <p className="text-sm text-stone-500">{org?.name} · تقرير الأثر</p>
        <h1 className="text-3xl font-bold">{profile.full_name}</h1>
        <p className="text-stone-600">{[profile.job_title, profile.department].filter(Boolean).join(" — ")}</p>
        <p className="text-xs text-stone-400">صدر بتاريخ {new Date().toLocaleDateString("ar-SA")}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ["مهام أُنجزت لزملاء", tasks.length],
          ["ساعات أنقذها", (minutes / 60).toFixed(1)],
          ["متوسط التقييم", avg],
          ["أقسام ساعدها", depts.size],
        ].map(([l, v]) => (
          <div key={l} className="card text-center">
            <p className="text-3xl font-bold text-cyan-300">{v}</p>
            <p className="mt-1 text-xs text-stone-500">{l}</p>
          </div>
        ))}
      </div>

      <div className="card">
        <p className="text-sm text-stone-600">
          القيمة التقديرية التي وفّرها على الشركة مقارنة بالاستعانة بمستقل خارجي:
          <b className="mr-1 text-lg text-cyan-300">{saved.toLocaleString("en-US")} ريال</b>
        </p>
      </div>

      <div className="card">
        <h2 className="mb-3 font-semibold">المهارات</h2>
        <div className="flex flex-wrap gap-2">
          {(skills ?? []).map((s) => (
            <span key={s.skill_name} className={`chip ${s.skill_type === "core" ? "bg-cyan-400/10 text-cyan-300" : "bg-violet-500/15 text-violet-300"}`}>{s.skill_name}</span>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 font-semibold">سجل المساعدات</h2>
        <table className="w-full text-sm">
          <thead className="text-right text-stone-500"><tr><th className="pb-2">المهمة</th><th>التاريخ</th><th>التقييم</th></tr></thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.id} className="border-t">
                <td className="py-2">{t.title}</td>
                <td>{t.completed_at && new Date(t.completed_at).toLocaleDateString("ar-SA")}</td>
                <td className="text-amber-500">{t.rating ? "★".repeat(t.rating) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!tasks.length && <p className="text-sm text-stone-500">لا توجد مساعدات مكتملة بعد.</p>}
      </div>
    </div>
  );
}
