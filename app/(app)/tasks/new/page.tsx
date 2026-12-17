import { requireProfile } from "@/lib/supabase/server";
import NewTaskForm from "./NewTaskForm";

export default async function NewTaskPage() {
  const { profile } = await requireProfile();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">اطلب مساعدة</h1>
        <p className="mt-1 text-stone-500">
          اكتب مشكلتك بكلماتك، والذكاء الاصطناعي يرتبها ويحدد المهارات ويجهز مسودة حل لزميلك.
          <span className="mr-2 chip bg-cyan-400/10 text-cyan-300">المتبقي هذا الشهر: {profile.help_requests_quota}</span>
        </p>
      </div>
      <NewTaskForm quota={profile.help_requests_quota} balance={profile.points_balance} />
    </div>
  );
}
