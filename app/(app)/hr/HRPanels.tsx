"use client";

import { useState, useTransition } from "react";
import { reviewRedemption, saveReward, setUserRole } from "@/app/actions";
import type { Reward } from "@/lib/types";

export function HRRedemptions({ items }: { items: { id: string; who: string; reward: string; amount: number; at: string }[] }) {
  const [pending, start] = useTransition();
  return (
    <section className="card">
      <h2 className="mb-4 font-semibold">طلبات استبدال بانتظار الموافقة ({items.length})</h2>
      {items.length === 0 && <p className="text-sm text-stone-500">لا توجد طلبات معلقة.</p>}
      <ul className="divide-y">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="flex-1"><b>{i.who}</b> طلب <b>{i.reward}</b> ({i.amount} نقطة)</span>
            <button className="btn-primary" disabled={pending} onClick={() => start(async () => { await reviewRedemption(i.id, true); })}>موافقة</button>
            <button className="btn-ghost" disabled={pending} onClick={() => start(async () => { await reviewRedemption(i.id, false); })}>رفض وإرجاع النقاط</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HRRewards({ rewards }: { rewards: Reward[] }) {
  const empty = { title: "", description: "", points_cost: 100, is_active: true };
  const [form, setForm] = useState<{ id?: string; title: string; description: string; points_cost: number; is_active: boolean }>(empty);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  return (
    <section className="card space-y-4">
      <h2 className="font-semibold">كتالوج المكافآت</h2>
      <ul className="divide-y text-sm">
        {rewards.map((r) => (
          <li key={r.id} className="flex items-center gap-3 py-2">
            <span className={`flex-1 ${r.is_active ? "" : "text-stone-400 line-through"}`}>{r.title} — ⭐ {r.points_cost}</span>
            <button className="text-cyan-400 hover:underline"
              onClick={() => setForm({ id: r.id, title: r.title, description: r.description ?? "", points_cost: r.points_cost, is_active: r.is_active })}>تعديل</button>
          </li>
        ))}
      </ul>
      <form className="grid gap-2 border-t pt-4 sm:grid-cols-[1fr_1fr_120px_auto_auto]"
        onSubmit={(e) => { e.preventDefault(); start(async () => {
          const r = await saveReward(form); if (r.ok) { setForm(empty); setErr(null); } else setErr(r.error); }); }}>
        <input className="input" placeholder="اسم المكافأة" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input className="input" placeholder="الوصف" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <input className="input" type="number" min={1} value={form.points_cost} onChange={(e) => setForm({ ...form, points_cost: Number(e.target.value) })} />
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> مفعّلة
        </label>
        <button className="btn-primary" disabled={pending}>{form.id ? "حفظ التعديل" : "إضافة"}</button>
      </form>
      {err && <p className="text-sm text-red-300">{err}</p>}
    </section>
  );
}

export function HRMembers({ members, me }: { members: { id: string; full_name: string; email: string; department: string | null; role: string; total_xp: number }[]; me: string }) {
  const [pending, start] = useTransition();
  return (
    <section className="card">
      <h2 className="mb-4 font-semibold">الموظفون والصلاحيات ({members.length})</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-right text-stone-500"><tr><th className="pb-2">الاسم</th><th>القسم</th><th>XP</th><th>الدور</th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className="border-t">
                <td className="py-2">{m.full_name}<div className="text-xs text-stone-400" dir="ltr">{m.email}</div></td>
                <td>{m.department ?? "—"}</td>
                <td>{m.total_xp}</td>
                <td>
                  <select className="input w-36 py-1" defaultValue={m.role} disabled={pending || m.id === me}
                    onChange={(e) => start(async () => { await setUserRole(m.id, e.target.value); })}>
                    <option value="employee">موظف</option>
                    <option value="manager">مدير</option>
                    <option value="hr_admin">موارد بشرية</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
