import type { Availability, TaskStatus, Urgency } from "./types";

export const availabilityLabel: Record<Availability, { text: string; dot: string }> = {
  available: { text: "متاح", dot: "🟢" },
  busy_light: { text: "مشغول قليلاً", dot: "🟡" },
  unavailable: { text: "غير متاح", dot: "🔴" },
};

export const statusLabel: Record<TaskStatus, { text: string; cls: string }> = {
  open: { text: "مفتوحة", cls: "bg-sky-500/15 text-sky-300" },
  in_progress: { text: "قيد التنفيذ", cls: "bg-amber-500/15 text-amber-300" },
  review: { text: "بانتظار الاعتماد", cls: "bg-violet-500/15 text-violet-300" },
  completed: { text: "مكتملة", cls: "bg-emerald-500/15 text-emerald-300" },
  cancelled: { text: "ملغاة", cls: "bg-white/5 text-stone-500" },
};

export const urgencyLabel: Record<Urgency, { text: string; cls: string }> = {
  normal: { text: "عادية", cls: "bg-white/5 text-stone-600" },
  urgent: { text: "عاجلة", cls: "bg-orange-500/15 text-orange-300" },
  critical: { text: "حرجة", cls: "bg-red-500/15 text-red-300" },
};

export const proficiencyLabel = { beginner: "مبتدئ", intermediate: "متوسط", expert: "خبير" } as const;

export const txLabel: Record<string, string> = {
  task_completed: "إنجاز مهمة",
  quality_bonus: "مكافأة جودة (5 نجوم)",
  reward_redeemed: "استبدال مكافأة",
  reward_refund: "استرجاع نقاط",
  quota_purchase: "شراء طلب مساعدة إضافي",
};

/** نفس معادلة قاعدة البيانات — للعرض فقط، الحساب الفعلي يتم في calc_task_points */
export function previewPoints(minutes: number, urgency: Urgency) {
  const base = minutes < 30 ? 50 : minutes <= 60 ? 100 : 200;
  const mult = urgency === "critical" ? 2 : urgency === "urgent" ? 1.5 : 1;
  return Math.round(base * mult);
}

const errors: Record<string, string> = {
  QUOTA_EXHAUSTED: "لقد استهلكت رصيدك الشهري؛ ساعد زميلاً أو استبدل 100 نقطة من محفظتك لفتح طلب جديد.",
  INSUFFICIENT_POINTS: "رصيد نقاطك لا يكفي.",
  TASK_NOT_OPEN: "هذه المهمة لم تعد متاحة، سبقك أحد الزملاء.",
  CANNOT_HELP_YOURSELF: "لا يمكنك قبول مهمتك الخاصة.",
  NOT_ALLOWED: "غير مسموح بهذا الإجراء.",
  HR_ONLY: "هذا الإجراء للموارد البشرية فقط.",
  INVALID_INVITE_CODE: "رمز الدعوة غير صحيح، تأكد منه مع الموارد البشرية.",
};

export function friendlyError(message?: string | null) {
  if (!message) return "حدث خطأ غير متوقع.";
  const key = Object.keys(errors).find((k) => message.includes(k));
  return key ? errors[key] : message;
}

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 60000;
  if (diff < 1) return "الآن";
  if (diff < 60) return `قبل ${Math.round(diff)} د`;
  if (diff < 1440) return `قبل ${Math.round(diff / 60)} س`;
  return new Date(iso).toLocaleDateString("ar-SA");
}
