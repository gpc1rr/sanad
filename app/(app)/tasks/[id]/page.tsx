import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { statusLabel, urgencyLabel, availabilityLabel, timeAgo } from "@/lib/labels";
import type { Task, TaskMessage, Profile } from "@/lib/types";
import Workspace from "./Workspace";
import TaskActions from "./TaskActions";

type Match = { user_id: string; full_name: string; department: string | null; job_title: string | null;
  availability_status: Profile["availability_status"]; score: number; matched_skills: string[] };

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireProfile();

  const { data: task } = await supabase.from("tasks").select("*").eq("id", id).single<Task>();
  if (!task) notFound();

  const ids = [task.creator_id, task.helper_id].filter(Boolean) as string[];
  const [{ data: people }, { data: messages }, { data: matches }] = await Promise.all([
    supabase.from("users").select("id, full_name, department, job_title").in("id", ids),
    supabase.from("task_messages").select("*").eq("task_id", id).order("created_at"),
    task.status === "open" ? supabase.rpc("match_helpers", { p_task_id: id, p_limit: 3 }) : Promise.resolve({ data: [] }),
  ]);

  const byId = new Map((people ?? []).map((p) => [p.id, p]));
  const creator = byId.get(task.creator_id);
  const helper = task.helper_id ? byId.get(task.helper_id) : null;
  const isCreator = profile.id === task.creator_id;
  const isHelper = profile.id === task.helper_id;
  const isParticipant = isCreator || isHelper;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip ${statusLabel[task.status].cls}`}>{statusLabel[task.status].text}</span>
            <span className={`chip ${urgencyLabel[task.urgency].cls}`}>{urgencyLabel[task.urgency].text}</span>
            <span className="chip bg-amber-500/15 text-amber-300">⭐ {task.points_reward} نقطة</span>
            <span className="chip chip-skill">⏱ {task.estimated_minutes} دقيقة</span>
            <span className="mr-auto text-xs text-stone-400">{timeAgo(task.created_at)}</span>
          </div>
          <h1 className="text-2xl font-bold">{task.title}</h1>
          <p className="whitespace-pre-line text-stone-700">{task.ai_refined_description ?? task.original_description}</p>
          <div className="flex flex-wrap gap-1.5">
            {task.required_skills.map((s) => <span key={s} className="chip bg-cyan-400/10 text-cyan-300">{s}</span>)}
          </div>
          <div className="flex flex-wrap gap-6 border-t pt-4 text-sm text-stone-600">
            <span>صاحب المهمة: <b>{creator?.full_name}</b>{creator?.department && ` — ${creator.department}`}</span>
            {helper && <span>المتعاون: <b>{helper.full_name}</b>{helper.department && ` — ${helper.department}`}</span>}
          </div>
        </div>

        {task.ai_draft_solution && (isParticipant || task.status === "open") && (
          <details className="card" open={isHelper && task.status === "in_progress"}>
            <summary className="cursor-pointer font-semibold text-cyan-300">✨ مسودة الحل الأولية (جهزها الذكاء الاصطناعي)</summary>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-stone-700">{task.ai_draft_solution}</p>
          </details>
        )}

        {task.ai_handover_summary && (
          <div className="card border-violet-500/30 bg-violet-500/15">
            <h2 className="mb-2 font-semibold text-violet-300">📋 ملخص التسليم</h2>
            <p className="whitespace-pre-line text-sm leading-7">{task.ai_handover_summary}</p>
          </div>
        )}

        {isParticipant && task.status !== "open" && task.status !== "cancelled" && (
          <Workspace task={task} me={profile.id} names={Object.fromEntries((people ?? []).map((p) => [p.id, p.full_name]))}
            initial={(messages ?? []) as TaskMessage[]} />
        )}
      </div>

      <aside className="space-y-6">
        <TaskActions task={task} isCreator={isCreator} isHelper={isHelper} />

        {task.status === "open" && isCreator && (
          <div className="card">
            <h2 className="mb-3 font-semibold">أفضل الزملاء المرشحين</h2>
            {(matches as Match[] | null)?.length ? (
              <ul className="space-y-3">
                {(matches as Match[]).map((m) => (
                  <li key={m.user_id} className="rounded-xl border border-stone-200 p-3">
                    <p className="font-medium">{availabilityLabel[m.availability_status].dot} {m.full_name}</p>
                    <p className="text-xs text-stone-500">{[m.job_title, m.department].filter(Boolean).join(" — ")}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {m.matched_skills.map((s) => <span key={s} className="chip bg-cyan-400/10 text-cyan-300">{s}</span>)}
                    </div>
                  </li>
                ))}
                <p className="text-xs text-stone-400">تم إشعارهم تلقائياً بمهمتك.</p>
              </ul>
            ) : (
              <p className="text-sm text-stone-500">لم نجد مطابقة مباشرة بعد؛ مهمتك معروضة في سوق المهام لكل الزملاء.</p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
