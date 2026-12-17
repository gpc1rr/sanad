import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { aiJSON } from "@/lib/ai";
import { refinePrompt } from "@/lib/prompts";
import type { RefinedTask } from "@/lib/types";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { description } = (await req.json()) as { description?: string };
  if (!description || description.trim().length < 15)
    return NextResponse.json({ error: "اكتب وصفاً أوضح للمشكلة (15 حرفاً على الأقل)" }, { status: 400 });
  if (description.length > 4000) return NextResponse.json({ error: "الوصف طويل جداً" }, { status: 400 });

  // مهارات الشركة الحالية لتحسين المطابقة (RLS يضمن أنها من نفس الشركة فقط)
  const { data: skills } = await supabase.from("user_skills").select("skill_name").limit(1000);
  const vocab = [...new Set((skills ?? []).map((s) => s.skill_name))];

  try {
    const r = await aiJSON<RefinedTask>(refinePrompt(vocab), description);
    const minutes = [30, 60, 120].includes(Number(r.estimated_minutes)) ? Number(r.estimated_minutes) : 60;
    return NextResponse.json({
      refined_title: String(r.refined_title ?? "").slice(0, 200),
      refined_description: String(r.refined_description ?? description),
      skills: (Array.isArray(r.skills) ? r.skills : []).map(String).slice(0, 5),
      estimated_minutes: minutes,
      draft_solution: String(r.draft_solution ?? ""),
    } satisfies RefinedTask);
  } catch (e) {
    console.error("AI refine failed", e);
    return NextResponse.json({ error: "تعذّر الوصول للذكاء الاصطناعي، يمكنك تعبئة التفاصيل يدوياً." }, { status: 502 });
  }
}
