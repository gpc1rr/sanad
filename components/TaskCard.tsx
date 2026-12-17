import Link from "next/link";
import type { Task } from "@/lib/types";
import { statusLabel, timeAgo } from "@/lib/labels";
import HelpButton from "./HelpButton";

type Props = { task: Task; creatorName?: string; department?: string | null; canHelp?: boolean };

export default function TaskCard({ task, creatorName, department, canHelp }: Props) {
  const critical = task.urgency === "critical" && task.status === "open";
  return (
    <div className={`${critical ? "card-critical" : "card"} transition hover:border-cyan-400/40`}>
      <div className="flex flex-wrap items-center gap-2">
        {task.urgency === "critical" && (
          <span className="chip border border-red-500/50 bg-red-500/10 text-red-300">⚠ حرج - معطّل للمشروع</span>
        )}
        {task.urgency === "urgent" && <span className="chip border border-orange-400/40 bg-orange-500/10 text-orange-300">عاجل</span>}
        {task.status !== "open" && <span className={`chip ${statusLabel[task.status].cls}`}>{statusLabel[task.status].text}</span>}
        <span className="mr-auto text-xs text-stone-400">{timeAgo(task.created_at)}</span>
      </div>

      <Link href={`/tasks/${task.id}`} className="mt-2 block">
        <h3 className="text-lg font-bold leading-snug text-stone-900 hover:text-cyan-300">{task.title}</h3>
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-500">
        {department && <span>القسم: {department}</span>}
        {creatorName && <span>{creatorName}</span>}
        <span>الوقت التقديري: {task.estimated_minutes} دقيقة</span>
        {task.required_skills.length > 0 && (
          <span className="flex flex-wrap items-center gap-1.5">
            المهارات المطلوبة:
            {task.required_skills.map((s) => <span key={s} className="chip-skill" dir="ltr">{s}</span>)}
          </span>
        )}
      </div>

      <div className="mt-3">
        <span className={`chip border py-1 text-sm ${critical
          ? "border-orange-400/40 bg-orange-500/10 text-orange-300"
          : "border-amber-400/30 bg-amber-400/10 text-amber-300"}`}>
          {critical ? "🔥" : "★"} {task.points_reward} نقطة{task.urgency !== "normal" ? " (مضاعفة)" : ""}
        </span>
      </div>

      {task.ai_draft_solution && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-2 text-sm">
          <span className="text-cyan-300">✨ مساعد الذكاء الاصطناعي:</span>
          <span className="text-stone-600">تم إعداد مسودة الحل الأولية (70% جاهز)</span>
        </div>
      )}

      {canHelp && task.status === "open" && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <HelpButton taskId={task.id} />
          <Link href={`/tasks/${task.id}`} className="btn-ghost">تفاصيل المهمة</Link>
        </div>
      )}
    </div>
  );
}
