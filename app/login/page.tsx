"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/labels";
import Logo from "@/components/Logo";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [form, setForm] = useState({ email: "", password: "", full_name: "", company_name: "", invite_code: "" });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const supabase = createClient();
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password });
      if (error) setMsg({ type: "error", text: "البريد أو كلمة المرور غير صحيحة." });
      else { router.push("/"); router.refresh(); }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: { full_name: form.full_name, company_name: form.company_name, invite_code: form.invite_code.trim() },
          emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        // Supabase يخفي سبب خطأ قاعدة البيانات، وأشهر سبب عندنا رمز دعوة غير صحيح
        const text = error.message.includes("Database error") && form.invite_code.trim()
          ? friendlyError("INVALID_INVITE_CODE")
          : friendlyError(error.message);
        setMsg({ type: "error", text });
      }
      else if (data.session) { router.push("/profile?welcome=1"); router.refresh(); }
      else setMsg({ type: "ok", text: "تم إنشاء حسابك! افتح بريدك واضغط رابط التأكيد ثم سجّل الدخول." });
    }
    setLoading(false);
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden border-l border-white/5 bg-brand-900/60 p-12 lg:flex">
        <div className="pointer-events-none absolute -left-40 top-1/3 h-96 w-96 rounded-full bg-cyan-500/20 blur-3xl" />
        <Logo />
        <div className="space-y-6">
          <h1 className="text-4xl font-bold leading-snug text-white">لا تبقَ عالقاً.<br />زميلك القادر على الحل أقرب مما تتوقع.</h1>
          <ul className="space-y-3 text-stone-600">
            <li>✦ اكتب مشكلتك، والذكاء الاصطناعي يصيغها ويحدد المهارات المطلوبة</li>
            <li>✦ نرشح لك أفضل 3 زملاء متاحين خلال ثوانٍ</li>
            <li>✦ المتعاون يكسب نقاطاً يستبدلها بامتيازات حقيقية</li>
          </ul>
        </div>
        <p className="text-sm text-stone-400">سوق المواهب الداخلي الذكي</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="card w-full max-w-md space-y-4 p-8">
          <div>
            <h2 className="text-2xl font-bold">{mode === "login" ? "تسجيل الدخول" : "إنشاء حساب"}</h2>
            <p className="mt-1 text-sm text-stone-500">
              {mode === "login" ? "أهلاً بعودتك" : "عندك رمز دعوة من شركتك؟ اكتبه لتنضم لفريقك مباشرة"}
            </p>
          </div>

          {mode === "signup" && (
            <>
              <div>
                <label className="label">الاسم الكامل</label>
                <input className="input" required value={form.full_name} onChange={set("full_name")} />
              </div>
              <div>
                <label className="label">رمز دعوة الشركة <span className="text-stone-400">(إن وُجد)</span></label>
                <input className="input uppercase" dir="ltr" maxLength={12} value={form.invite_code} onChange={set("invite_code")} placeholder="مثال: 7F3A9C21" />
              </div>
              {!form.invite_code && (
                <div>
                  <label className="label">اسم شركتك <span className="text-stone-400">(إذا كنت أول من يسجّل منها)</span></label>
                  <input className="input" value={form.company_name} onChange={set("company_name")} />
                </div>
              )}
            </>
          )}
          <div>
            <label className="label">البريد الإلكتروني</label>
            <input className="input" type="email" dir="ltr" required value={form.email} onChange={set("email")} />
          </div>
          <div>
            <label className="label">كلمة المرور</label>
            <input className="input" type="password" dir="ltr" minLength={8} required value={form.password} onChange={set("password")} />
          </div>

          {msg && (
            <p className={`rounded-xl p-3 text-sm ${msg.type === "error" ? "bg-red-500/15 text-red-300" : "bg-emerald-500/15 text-emerald-300"}`}>
              {msg.text}
            </p>
          )}

          <button className="btn-primary w-full" disabled={loading}>
            {loading ? "لحظة..." : mode === "login" ? "دخول" : "إنشاء الحساب"}
          </button>
          <button type="button" className="w-full text-sm text-cyan-400 hover:underline"
            onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMsg(null); }}>
            {mode === "login" ? "ليس لديك حساب؟ أنشئ حساباً" : "لديك حساب؟ سجّل الدخول"}
          </button>
        </form>
      </section>
    </main>
  );
}
