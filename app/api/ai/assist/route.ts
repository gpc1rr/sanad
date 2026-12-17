import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { aiText } from "@/lib/ai";
import { assistantPrompt } from "@/lib/prompts";
import type { Task, TaskMessage } from "@/lib/types";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { taskId, question } = (await req.json()) as { taskId: string; question: string };
  if (!question?.trim() || question.length > 2000) return NextResponse.json({ error: "سؤال غير صالح" }, { status: 400 });

  const { data: task } = await supabase.from("tasks").select("*").eq("id", taskId).single<Task>();
  if (!task || ![task.creator_id, task.helper_id].includes(user.id))
    return NextResponse.json({ error: "غير مسموح" }, { status: 403 });

  const { data: msgs } = await supabase.from("task_messages").select("*").eq("task_id", taskId)
    .order("created_at", { ascending: false }).limit(20);
  const history = ((msgs ?? []) as TaskMessage[]).reverse()
    .map((m) => `${m.is_ai ? "المساعد" : m.sender_id === task.creator_id ? "صاحب المهمة" : "المتعاون"}: ${m.message}`).join("\n");

  const context = `# المهمة: ${task.title}
## الوصف
${task.ai_refined_description ?? task.original_description}
## مسودة الحل
${task.ai_draft_solution ?? "—"}
## آخر المحادثة
${history || "—"}
## السؤال
${question}`;

  try {
    const answer = await aiText(assistantPrompt, context);
    const { error } = await supabase.rpc("post_ai_message", {
      p_task_id: taskId,
      p_message: `❓ ${question}\n\n${answer.trim()}`,
    });
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("AI assist failed", e);
    return NextResponse.json({ error: "تعذّر الحصول على رد من المساعد الآن" }, { status: 502 });
  }
}
