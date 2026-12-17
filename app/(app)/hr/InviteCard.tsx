import { createClient } from "@/lib/supabase/server";

export default async function InviteCard() {
  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("name, invite_code, email_domain").single();
  if (!org) return null;
  const personal = org.email_domain.includes("@");
  return (
    <section className="card-glow flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="font-bold">ادعُ فريقك إلى {org.name}</h2>
        <p className="mt-1 text-sm text-stone-600">
          شارك هذا الرمز مع الموظفين ليكتبوه عند إنشاء حساباتهم.
          {!personal && <> أو يسجّلون مباشرة بأي بريد ينتهي بـ <span dir="ltr">@{org.email_domain}</span>.</>}
        </p>
      </div>
      <span className="rounded-xl border border-cyan-400/40 bg-ink/60 px-5 py-2 font-mono text-2xl font-bold tracking-[0.3em] text-cyan-300" dir="ltr">
        {org.invite_code}
      </span>
    </section>
  );
}
