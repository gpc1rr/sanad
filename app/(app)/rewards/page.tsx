import { requireProfile } from "@/lib/supabase/server";
import { txLabel } from "@/lib/labels";
import type { PointTx, Reward } from "@/lib/types";
import RedeemButton from "./RedeemButton";

const txStatus = { pending_hr: "بانتظار الـ HR", approved: "", rejected: "مرفوض" } as const;

export default async function RewardsPage() {
  const { supabase, profile } = await requireProfile();
  const [{ data: rewards }, { data: txs }] = await Promise.all([
    supabase.from("rewards_catalog").select("*").eq("is_active", true).order("points_cost"),
    supabase.from("point_transactions").select("*").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(30),
  ]);
  const titles = new Map(((rewards ?? []) as Reward[]).map((r) => [r.id, r.title]));

  return (
    <div className="space-y-8">
      <div className="card-glow flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-stone-500">محفظة النقاط</p>
          <p className="text-4xl font-bold text-amber-300">{profile.points_balance.toLocaleString("en-US")} <span className="text-lg">XP</span></p>
        </div>
        <p className="max-w-sm text-sm text-stone-600">كل مساعدة تُعتمد تمنحك نقاطاً + طلب مساعدة إضافي. تقييم 5 نجوم = 20 نقطة إضافية.</p>
      </div>

      <section>
        <h2 className="mb-4 text-lg font-bold">متجر المكافآت</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {((rewards ?? []) as Reward[]).map((r) => (
            <div key={r.id} className="card flex flex-col">
              <h3 className="font-semibold">{r.title}</h3>
              <p className="mt-1 flex-1 text-sm text-stone-500">{r.description}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="font-bold text-amber-300">⭐ {r.points_cost}</span>
                <RedeemButton rewardId={r.id} disabled={profile.points_balance < r.points_cost} />
              </div>
            </div>
          ))}
          {!rewards?.length && <p className="text-sm text-stone-500">لم يضف الـ HR مكافآت بعد.</p>}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-bold">سجل النقاط</h2>
        <div className="card p-0">
          {((txs ?? []) as PointTx[]).map((t) => (
            <div key={t.id} className="flex items-center justify-between border-b px-5 py-3 text-sm last:border-0">
              <div>
                <p>{txLabel[t.transaction_type] ?? t.transaction_type}{t.reward_id && titles.get(t.reward_id) ? ` — ${titles.get(t.reward_id)}` : ""}</p>
                <p className="text-xs text-stone-400">{new Date(t.created_at).toLocaleDateString("ar-SA")}
                  {txStatus[t.status] && <span className="mr-2 chip bg-amber-500/15 text-amber-300">{txStatus[t.status]}</span>}</p>
              </div>
              <span className={`font-bold ${t.amount > 0 ? "text-emerald-300" : "text-red-300"}`} dir="ltr">
                {t.amount > 0 ? "+" : ""}{t.amount}
              </span>
            </div>
          ))}
          {!txs?.length && <p className="p-5 text-sm text-stone-500">لا توجد عمليات بعد.</p>}
        </div>
      </section>
    </div>
  );
}
