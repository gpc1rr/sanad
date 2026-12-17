"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Availability } from "@/lib/types";

const opts: { v: Availability; text: string; dot: string; on: string }[] = [
  { v: "available", text: "متاح للمساعدة", dot: "bg-emerald-400", on: "border-emerald-400/50 bg-emerald-400/10 text-emerald-300" },
  { v: "busy_light", text: "مشغول", dot: "bg-amber-400", on: "border-amber-400/50 bg-amber-400/10 text-amber-300" },
  { v: "unavailable", text: "مضغوط", dot: "bg-red-400", on: "border-red-400/50 bg-red-400/10 text-red-300" },
];

export default function AvailabilityPills({ userId, value }: { userId: string; value: Availability }) {
  const router = useRouter();
  const [cur, setCur] = useState(value);
  async function set(v: Availability) {
    setCur(v);
    await createClient().from("users").update({ availability_status: v }).eq("id", userId);
    router.refresh();
  }
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map((o) => (
        <button key={o.v} onClick={() => set(o.v)}
          className={`chip border py-1.5 transition ${cur === o.v ? o.on : "border-white/10 text-stone-500 hover:border-white/20"}`}>
          <span className={`h-2 w-2 rounded-full ${o.dot}`} /> {o.text}
        </button>
      ))}
    </div>
  );
}
