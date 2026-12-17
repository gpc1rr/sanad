import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import type { Skill } from "@/lib/types";
import ProfileForm from "./ProfileForm";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const { supabase, profile } = await requireProfile();
  const { data: skills } = await supabase.from("user_skills").select("*").eq("user_id", profile.id).order("skill_name");
  const { count } = await supabase.from("tasks").select("id", { count: "exact", head: true })
    .eq("helper_id", profile.id).eq("status", "completed");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {welcome && (
        <div className="card border-cyan-400/40 bg-cyan-400/10">
          أهلاً بك في سند 🎉 أكمل بياناتك وأضف مهاراتك حتى يرشحك النظام للمهام المناسبة.
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">بروفايلي</h1>
          <p className="mt-1 text-sm text-stone-500">{profile.email}</p>
        </div>
        <div className="flex gap-4 text-sm">
          <span className="chip bg-amber-500/15 text-amber-300">⭐ {profile.points_balance} نقطة</span>
          <span className="chip bg-cyan-400/10 text-cyan-300">🤝 {count ?? 0} مساعدة</span>
          <Link href="/report" className="text-cyan-400 hover:underline">تقرير الأثر ←</Link>
        </div>
      </div>
      <ProfileForm profile={profile} skills={(skills ?? []) as Skill[]} />
    </div>
  );
}
