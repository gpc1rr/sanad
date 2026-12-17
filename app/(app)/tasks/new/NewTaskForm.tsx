"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createTask } from "@/app/actions";
import { previewPoints } from "@/lib/labels";
import type { RefinedTask, Urgency } from "@/lib/types";

export default function NewTaskForm({ quota, balance }: { quota: number; balance: number }) {
  const router = useRouter();
  const [description, setDescription] = useState("");
  const [draft, setDraft] = useState<RefinedTask | null>(null);
  const [skillsText, setSkillsText] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("normal");
  const [loading, setLoading] = useState<"ai" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsPoints, setNeedsPoints] = useState(quota <= 0);

  async function refine() {
    setLoading("ai");
    setError(null);
    const res = await fetch("/api/ai/refine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description }),
    });
    const data = await res.json();
    setLoading(null);
    if (!res.ok) {
      setError(data.error);
      if (res.status === 502) setDraftManual();
      return;
    }
    setDraft(data);
    setSkillsText(data.skills.join("، "));
  }

  function setDraftManual() {
    setDraft({ refined_title: "", refined_description: description, skills: [], estimated_minutes: 60, draft_solution: "" });
    setSkillsText("");
  }

  async function submit(payWithPoints: boolean) {
    if (!draft) return;
    setLoading("save");
    setError(null);
    const res = await createTask({
      title: draft.refined_title || description.slice(0, 80),
      original_description: description,
      ai_refined_description: draft.refined_description,
      ai_draft_solution: draft.draft_solution,
      required_skills: skillsText.split(/[،,]/).map((s) => s.trim()).filter(Boolean),
      estimated_minutes: draft.estimated_minutes,
      urgency,
      pay_with_points: payWithPoints,
    });
    setLoading(null);
    if (res.ok) router.push(`/tasks/${res.id}`);
    else {
      setError(res.error);
      if (res.code === "QUOTA_EXHAUSTED") setNeedsPoints(true);
    }
  }

  const upd = (k: keyof RefinedTask) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    draft && setDraft({ ...draft, [k]: k === "estimated_minutes" ? Number(e.target.value) : e.target.value });

  return (
    <div className="space-y-6">
      <div className="card space-y-3">
        <label className="label">١. اطرح المشكلة</label>
        <textarea className="input min-h-36" value={description} onChange={(e) => setDescription(e.target.value)}
          placeholder="مثال: عندي تقرير مبيعات في Excel لازم أدمجه مع بيانات النظام، والأرقام ما تتطابق ومو عارف وين الخطأ..." />
        <div className="flex gap-3">
          <button className="btn-primary" onClick={refine} disabled={loading !== null || description.trim().length < 15}>
            {loading === "ai" ? "الذكاء الاصطناعي يحلل..." : "✨ حلّل وصِغ المهمة"}
          </button>
          {!draft && <button className="btn-ghost" onClick={setDraftManual} disabled={description.trim().length < 15}>تعبئة يدوية</button>}
        </div>
      </div>

      {draft && (
        <div className="card space-y-4">
          <p className="label">٢. راجع الصياغة قبل النشر</p>
          <div>
            <label className="label">العنوان</label>
            <input className="input" value={draft.refined_title} onChange={upd("refined_title")} />
          </div>
          <div>
            <label className="label">الوصف</label>
            <textarea className="input min-h-28" value={draft.refined_description} onChange={upd("refined_description")} />
          </div>
          <div>
            <label className="label">المهارات المطلوبة <span className="text-stone-400">(افصل بفاصلة)</span></label>
            <input className="input" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">الوقت المتوقع</label>
              <select className="input" value={draft.estimated_minutes} onChange={upd("estimated_minutes")}>
                <option value={20}>أقل من 30 دقيقة</option>
                <option value={30}>30 دقيقة</option>
                <option value={60}>ساعة</option>
                <option value={120}>ساعتان</option>
              </select>
            </div>
            <div>
              <label className="label">الأولوية</label>
              <select className="input" value={urgency} onChange={(e) => setUrgency(e.target.value as Urgency)}>
                <option value="normal">عادية</option>
                <option value="urgent">عاجلة (×1.5)</option>
                <option value="critical">حرجة (×2)</option>
              </select>
            </div>
          </div>
          <details className="rounded-xl bg-cyan-400/10 p-4" open={!!draft.draft_solution}>
            <summary className="cursor-pointer text-sm font-semibold text-cyan-300">مسودة الحل للزميل المتعاون</summary>
            <textarea className="input mt-3 min-h-40" value={draft.draft_solution} onChange={upd("draft_solution")} />
          </details>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="text-sm text-stone-600">
              مكافأة المتعاون: <b className="text-amber-300">⭐ {previewPoints(draft.estimated_minutes, urgency)}</b> نقطة
              <span className="text-stone-400"> (+20 عند تقييم 5 نجوم)</span>
            </p>
            {needsPoints ? (
              <button className="btn-primary" disabled={loading !== null || balance < 100} onClick={() => submit(true)}>
                افتح طلباً بـ 100 نقطة (رصيدك {balance})
              </button>
            ) : (
              <button className="btn-primary" disabled={loading !== null} onClick={() => submit(false)}>
                {loading === "save" ? "جارٍ النشر..." : "انشر واطلب المطابقة"}
              </button>
            )}
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}
      {needsPoints && (
        <p className="rounded-xl bg-amber-500/15 p-3 text-sm text-amber-300">
          لقد استهلكت رصيدك الشهري؛ ساعد زميلاً من <a href="/tasks" className="underline">سوق المهام</a> أو استبدل 100 نقطة من محفظتك لفتح طلب جديد.
        </p>
      )}
    </div>
  );
}
