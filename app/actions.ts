"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/labels";
import type { Urgency } from "@/lib/types";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string; code?: string };

async function rpc(fn: string, args: Record<string, unknown>, paths: string[] = []): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const code = ["QUOTA_EXHAUSTED", "INSUFFICIENT_POINTS"].find((c) => error.message.includes(c));
    return { ok: false, error: friendlyError(error.message), code };
  }
  paths.forEach((p) => revalidatePath(p));
  return { ok: true, id: typeof data === "string" ? data : undefined };
}

export async function createTask(input: {
  title: string;
  original_description: string;
  ai_refined_description: string;
  ai_draft_solution: string;
  required_skills: string[];
  estimated_minutes: number;
  urgency: Urgency;
  pay_with_points: boolean;
}) {
  return rpc("create_task", {
    p_title: input.title,
    p_original_description: input.original_description,
    p_ai_refined_description: input.ai_refined_description,
    p_ai_draft_solution: input.ai_draft_solution,
    p_required_skills: input.required_skills,
    p_estimated_minutes: input.estimated_minutes,
    p_urgency: input.urgency,
    p_pay_with_points: input.pay_with_points,
  }, ["/", "/tasks"]);
}

export async function acceptTask(taskId: string) {
  return rpc("accept_task", { p_task_id: taskId }, [`/tasks/${taskId}`, "/"]);
}

export async function approveTask(taskId: string, rating: number) {
  return rpc("approve_task", { p_task_id: taskId, p_rating: rating }, [`/tasks/${taskId}`, "/"]);
}

export async function requestChanges(taskId: string, note: string) {
  return rpc("request_changes", { p_task_id: taskId, p_note: note }, [`/tasks/${taskId}`]);
}

export async function cancelTask(taskId: string) {
  return rpc("cancel_task", { p_task_id: taskId }, [`/tasks/${taskId}`, "/"]);
}

export async function redeemReward(rewardId: string) {
  return rpc("redeem_reward", { p_reward_id: rewardId }, ["/rewards"]);
}

export async function reviewRedemption(txId: string, approve: boolean) {
  return rpc("review_redemption", { p_transaction_id: txId, p_approve: approve }, ["/hr"]);
}

export async function setUserRole(userId: string, role: string) {
  return rpc("set_user_role", { p_user_id: userId, p_role: role }, ["/hr"]);
}

export async function saveReward(input: { id?: string; title: string; description: string; points_cost: number; is_active: boolean }) {
  const supabase = await createClient();
  const { data: org } = await supabase.rpc("my_org_id");
  const row = { title: input.title, description: input.description, points_cost: input.points_cost, is_active: input.is_active };
  const { error } = input.id
    ? await supabase.from("rewards_catalog").update(row).eq("id", input.id)
    : await supabase.from("rewards_catalog").insert({ ...row, org_id: org });
  if (error) return { ok: false, error: friendlyError(error.message) } as ActionResult;
  revalidatePath("/hr");
  revalidatePath("/rewards");
  return { ok: true } as ActionResult;
}

export async function markNotificationsRead() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) await supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id).eq("is_read", false);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
