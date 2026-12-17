"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { availabilityLabel, proficiencyLabel } from "@/lib/labels";
import type { Availability, Profile, Skill } from "@/lib/types";

export default function ProfileForm({ profile, skills: initialSkills }: { profile: Profile; skills: Skill[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [info, setInfo] = useState({
    full_name: profile.full_name,
    department: profile.department ?? "",
    job_title: profile.job_title ?? "",
    availability_status: profile.availability_status,
  });
  const [skills, setSkills] = useState(initialSkills);
  const [newSkill, setNewSkill] = useState({ skill_name: "", skill_type: "core" as Skill["skill_type"], proficiency: "intermediate" as Skill["proficiency"] });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveInfo(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error } = await supabase.from("users").update({
      full_name: info.full_name, department: info.department || null,
      job_title: info.job_title || null, availability_status: info.availability_status,
    }).eq("id", profile.id);
    if (error) return setError("تعذّر الحفظ");
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    router.refresh();
  }

  async function setAvailability(a: Availability) {
    setInfo({ ...info, availability_status: a });
    await supabase.from("users").update({ availability_status: a }).eq("id", profile.id);
    router.refresh();
  }

  async function addSkill(e: React.FormEvent) {
    e.preventDefault();
    const name = newSkill.skill_name.trim();
    if (!name) return;
    const { data, error } = await supabase.from("user_skills").insert({ ...newSkill, skill_name: name, user_id: profile.id }).select().single();
    if (error) return setError(error.code === "23505" ? "المهارة مضافة مسبقاً" : "تعذّرت الإضافة");
    setSkills([...skills, data as Skill]);
    setNewSkill({ ...newSkill, skill_name: "" });
    setError(null);
  }

  async function removeSkill(id: string) {
    await supabase.from("user_skills").delete().eq("id", id);
    setSkills(skills.filter((s) => s.id !== id));
  }

  const group = (t: Skill["skill_type"]) => skills.filter((s) => s.skill_type === t);

  return (
    <div className="space-y-6">
      <div className="card">
        <h2 className="mb-3 font-semibold">حالة التوفر</h2>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(availabilityLabel) as Availability[]).map((a) => (
            <button key={a} onClick={() => setAvailability(a)}
              className={`btn ${info.availability_status === a ? "seg-on" : "btn-ghost"}`}>
              {availabilityLabel[a].dot} {availabilityLabel[a].text}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-stone-400">"غير متاح" يوقف ترشيحك للمهام مؤقتاً.</p>
      </div>

      <form onSubmit={saveInfo} className="card grid gap-4 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">البيانات</h2>
        <div className="sm:col-span-2">
          <label className="label">الاسم الكامل</label>
          <input className="input" value={info.full_name} onChange={(e) => setInfo({ ...info, full_name: e.target.value })} required />
        </div>
        <div>
          <label className="label">القسم</label>
          <input className="input" value={info.department} onChange={(e) => setInfo({ ...info, department: e.target.value })} placeholder="مثال: المالية" />
        </div>
        <div>
          <label className="label">المسمى الوظيفي</label>
          <input className="input" value={info.job_title} onChange={(e) => setInfo({ ...info, job_title: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <button className="btn-primary">{saved ? "تم الحفظ ✓" : "حفظ"}</button>
        </div>
      </form>

      <div className="card space-y-5">
        <h2 className="font-semibold">مصفوفة المهارات</h2>
        {(["core", "hidden"] as const).map((t) => (
          <div key={t}>
            <p className="mb-2 text-sm text-stone-500">
              {t === "core" ? "المهارات الأساسية (مرتبطة بوظيفتك)" : "المهارات الخفية (هوايات ومهارات إضافية تقدر تساعد فيها)"}
            </p>
            <div className="flex flex-wrap gap-2">
              {group(t).length === 0 && <span className="text-sm text-stone-400">لا يوجد بعد</span>}
              {group(t).map((s) => (
                <span key={s.id} className={`chip py-1 ${t === "core" ? "bg-cyan-400/10 text-cyan-300" : "bg-violet-500/15 text-violet-300"}`}>
                  {s.skill_name} · {proficiencyLabel[s.proficiency]}
                  <button onClick={() => removeSkill(s.id)} className="mr-1 opacity-60 hover:opacity-100" aria-label="حذف">✕</button>
                </span>
              ))}
            </div>
          </div>
        ))}
        <form onSubmit={addSkill} className="grid gap-2 border-t pt-4 sm:grid-cols-[1fr_auto_auto_auto]">
          <input className="input" placeholder="مثال: Excel، تصميم عروض، SQL، كتابة محتوى" value={newSkill.skill_name}
            onChange={(e) => setNewSkill({ ...newSkill, skill_name: e.target.value })} maxLength={50} />
          <select className="input" value={newSkill.skill_type} onChange={(e) => setNewSkill({ ...newSkill, skill_type: e.target.value as Skill["skill_type"] })}>
            <option value="core">أساسية</option>
            <option value="hidden">خفية</option>
          </select>
          <select className="input" value={newSkill.proficiency} onChange={(e) => setNewSkill({ ...newSkill, proficiency: e.target.value as Skill["proficiency"] })}>
            <option value="beginner">مبتدئ</option>
            <option value="intermediate">متوسط</option>
            <option value="expert">خبير</option>
          </select>
          <button className="btn-primary">إضافة</button>
        </form>
        {error && <p className="text-sm text-red-300">{error}</p>}
      </div>
    </div>
  );
}
