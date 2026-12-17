"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { acceptTask, approveTask, cancelTask, requestChanges } from "@/app/actions";
import type { Task } from "@/lib/types";

export default function TaskActions({ task, isCreator, isHelper }: { task: Task; isCreator: boolean; isHelper: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [note, setNote] = useState("");

  async function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (!res.ok) setError(res.error ?? "خطأ");
    else router.refresh();
  }

  async function submitWork() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/tasks/${task.id}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) setError(data.error);
    else router.refresh();
  }

  let body: React.ReactNode = null;

  if (task.status === "open" && !isCreator) {
    body = (
      <>
        <p className="text-sm text-stone-600">تقدر تحلها؟ اقبلها وابدأ؛ مسودة الحل جاهزة لك.</p>
        <button className="btn-primary w-full" disabled={busy} onClick={() => run(() => acceptTask(task.id))}>
          🤝 سأساعد في هذه المهمة
        </button>
      </>
    );
  } else if (task.status === "open" && isCreator) {
    body = (
      <>
        <p className="text-sm text-stone-600">بانتظار زميل يقبل المهمة.</p>
        <button className="btn-ghost w-full" disabled={busy} onClick={() => confirm("إلغاء المهمة؟ سيُعاد لك رصيد الطلب.") && run(() => cancelTask(task.id))}>
          إلغاء الطلب
        </button>
      </>
    );
  } else if (task.status === "in_progress" && isHelper) {
    body = (
      <>
        <p className="text-sm text-stone-600">عند الانتهاء، اكتب ملاحظة قصيرة وسيلخص الذكاء الاصطناعي التسليم لصاحب المهمة.</p>
        <textarea className="input min-h-20" placeholder="ملاحظة التسليم (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn-primary w-full" disabled={busy} onClick={submitWork}>
          {busy ? "يجهز ملخص التسليم..." : "✅ سلّم الحل"}
        </button>
      </>
    );
  } else if (task.status === "in_progress" && isCreator) {
    body = <p className="text-sm text-stone-600">زميلك يعمل على مهمتك الآن. تواصل معه من المحادثة.</p>;
  } else if (task.status === "review" && isCreator) {
    body = (
      <>
        <p className="text-sm text-stone-600">راجع ملخص التسليم، ثم قيّم المساعدة لاعتمادها.</p>
        <div className="flex justify-center gap-1 text-3xl" dir="ltr">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => setRating(n)} className={n <= rating ? "text-amber-400" : "text-stone-300"} aria-label={`${n} نجوم`}>★</button>
          ))}
        </div>
        <button className="btn-primary w-full" disabled={busy} onClick={() => run(() => approveTask(task.id, rating))}>
          اعتماد وإغلاق المهمة
        </button>
        <textarea className="input min-h-16" placeholder="أو اكتب ما يحتاج تعديل..." value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn-ghost w-full" disabled={busy || !note.trim()} onClick={() => run(() => requestChanges(task.id, note))}>
          🔁 طلب تعديل
        </button>
      </>
    );
  } else if (task.status === "review" && isHelper) {
    body = <p className="text-sm text-stone-600">تم التسليم، بانتظار اعتماد صاحب المهمة.</p>;
  } else if (task.status === "completed") {
    body = (
      <p className="text-sm text-stone-600">
        اكتملت المهمة {task.rating ? `بتقييم ${"★".repeat(task.rating)}` : ""} 🎉
      </p>
    );
  } else if (task.status === "cancelled") {
    body = <p className="text-sm text-stone-600">تم إلغاء هذه المهمة.</p>;
  } else {
    body = <p className="text-sm text-stone-600">يعمل زميل على هذه المهمة حالياً.</p>;
  }

  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">الإجراءات</h2>
      {body}
      {error && <p className="rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}
    </div>
  );
}
