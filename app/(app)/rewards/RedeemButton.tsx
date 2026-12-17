"use client";

import { useState, useTransition } from "react";
import { redeemReward } from "@/app/actions";

export default function RedeemButton({ rewardId, disabled }: { rewardId: string; disabled: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="text-left">
      <button className="btn-primary" disabled={disabled || pending}
        onClick={() => confirm("تأكيد الاستبدال؟ سيُرسل الطلب للـ HR للموافقة.") &&
          start(async () => { const r = await redeemReward(rewardId); setMsg(r.ok ? "تم الإرسال ✓" : r.error); })}>
        {pending ? "..." : "استبدال"}
      </button>
      {msg && <p className="mt-1 text-xs text-stone-500">{msg}</p>}
    </div>
  );
}
