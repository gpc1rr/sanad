import { requireProfile } from "@/lib/supabase/server";
import TaskCard from "@/components/TaskCard";
import type { Task } from "@/lib/types";

export default async function Marketplace({ searchParams }: { searchParams: Promise<{ q?: string; urgency?: string }> }) {
  const { q, urgency } = await searchParams;
  const { supabase, profile } = await requireProfile();

  let query = supabase.from("tasks").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(100);
  if (urgency) query = query.eq("urgency", urgency);
  if (q) query = query.or(`title.ilike.%${q.replace(/[%,()]/g, "")}%,ai_refined_description.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data: tasks } = await query;
  const { data: people } = await supabase.from("users").select("id, full_name, department");
  const who = new Map((people ?? []).map((p) => [p.id, `${p.full_name}${p.department ? " — " + p.department : ""}`]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">سوق المهام</h1>
        <p className="mt-1 text-stone-500">مهام زملائك المفتوحة. ساعد في واحدة واكسب نقاطاً وطلب مساعدة إضافياً.</p>
      </div>
      <form className="flex flex-wrap gap-3">
        <input name="q" defaultValue={q} placeholder="ابحث بعنوان أو وصف..." className="input max-w-sm" />
        <select name="urgency" defaultValue={urgency ?? ""} className="input w-40">
          <option value="">كل الأولويات</option>
          <option value="critical">حرجة</option>
          <option value="urgent">عاجلة</option>
          <option value="normal">عادية</option>
        </select>
        <button className="btn-ghost">تصفية</button>
      </form>
      {tasks?.length ? (
        <div className="space-y-4">
          {(tasks as Task[]).map((t) => (
            <TaskCard key={t.id} task={t} creatorName={t.creator_id === profile.id ? "مهمتك" : who.get(t.creator_id)} canHelp={t.creator_id !== profile.id} />
          ))}
        </div>
      ) : (
        <p className="card text-sm text-stone-500">لا توجد مهام مفتوحة بهذه المواصفات.</p>
      )}
    </div>
  );
}
