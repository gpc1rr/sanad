import { requireProfile } from "@/lib/supabase/server";

type Row = { user_id: string; full_name: string; department: string | null; points: number; tasks_done: number; avg_rating: number | null };

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { period } = await searchParams;
  const { supabase, profile } = await requireProfile();
  const now = new Date();
  const since = period === "all" ? new Date(2000, 0, 1) : new Date(now.getFullYear(), now.getMonth(), 1);
  const { data } = await supabase.rpc("leaderboard", { p_since: since.toISOString() });
  const rows = (data ?? []) as Row[];
  const medals = ["🥇", "🥈", "🥉"];
  const monthName = now.toLocaleDateString("ar-SA", { month: "long" });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">لوحة الشرف</h1>
          <p className="mt-1 text-stone-500">الزملاء الأكثر تعاوناً {period === "all" ? "منذ البداية" : `في شهر ${monthName}`}</p>
        </div>
        <div className="flex gap-2 text-sm">
          <a href="/leaderboard" className={`btn ${period !== "all" ? "seg-on" : "btn-ghost"}`}>هذا الشهر</a>
          <a href="/leaderboard?period=all" className={`btn ${period === "all" ? "seg-on" : "btn-ghost"}`}>الكل</a>
        </div>
      </div>

      {rows.length >= 3 && (
        <div className="grid grid-cols-3 items-end gap-3 text-center">
          {[1, 0, 2].map((i) => (
            <div key={rows[i].user_id} className={`card ${i === 0 ? "pb-10 pt-8" : ""}`}>
              <div className="text-4xl">{medals[i]}</div>
              <p className="mt-2 font-bold">{rows[i].full_name}</p>
              <p className="text-xs text-stone-500">{rows[i].department ?? ""}</p>
              <p className="mt-2 font-bold text-amber-300">⭐ {rows[i].points}</p>
            </div>
          ))}
        </div>
      )}

      <div className="card p-0">
        {rows.map((r, i) => (
          <div key={r.user_id} className={`flex items-center gap-4 border-b px-5 py-3 last:border-0 ${r.user_id === profile.id ? "bg-cyan-400/10" : ""}`}>
            <span className="w-8 text-center font-bold text-stone-400">{medals[i] ?? i + 1}</span>
            <div className="flex-1">
              <p className="font-medium">{r.full_name}{r.user_id === profile.id && " (أنت)"}</p>
              <p className="text-xs text-stone-500">{r.department ?? "—"} · {r.tasks_done} مساعدة{r.avg_rating ? ` · ${r.avg_rating}★` : ""}</p>
            </div>
            <span className="font-bold text-amber-300">⭐ {r.points}</span>
          </div>
        ))}
        {!rows.length && <p className="p-6 text-center text-sm text-stone-500">لا توجد مساعدات مكتملة في هذه الفترة بعد. كن الأول!</p>}
      </div>
    </div>
  );
}
