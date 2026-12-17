import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { aiText } from "@/lib/ai";
import { handoverPrompt } from "@/lib/prompts";
import { friendlyError } from "@/lib/labels";
import type { Task, TaskMessage } from "@/lib/types";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { note, fileUrl } = (await req.json()) as { note?: string; fileUrl?: string };
  const { data: task } = await supabase.from("tasks").select("*").eq("id", id).single<Task>();
  if (!task || task.helper_id !== user.id) return NextResponse.json({ error: "غير مسموح" }, { status: 403 });

  const { data: msgs } = await supabase.from("task_messages").select("*").eq("task_id", id).order("created_at");
  const transcript = ((msgs ?? []) as TaskMessage[])
    .map((m) => `${m.is_ai ? "المساعد" : m.sender_id === task.creator_id ? "صاحب المهمة" : "المتعاون"}: ${m.message}${m.attachment_url ? " [ملف مرفق]" : ""}`)
    .join("\n");

  let summary: string;
  try {
    summary = await aiText(handoverPrompt,
      `المهمة: ${task.title}\nالوصف: ${task.ai_refined_description ?? task.original_description}\n\nالمحادثة:\n${transcript}\n\nملاحظة التسليم من المتعاون: ${note ?? "—"}`);
  } catch (e) {
    console.error("handover summary failed", e);
    summary = note?.trim() || "تم تسليم الحل. راجع المحادثة والملفات المرفقة.";
  }

  const { error } = await supabase.rpc("submit_task", { p_task_id: id, p_summary: summary.trim(), p_file_url: fileUrl ?? null });
  if (error) return NextResponse.json({ error: friendlyError(error.message) }, { status: 400 });
  revalidatePath(`/tasks/${id}`);
  return NextResponse.json({ ok: true });
}
