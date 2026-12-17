"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { acceptTask } from "@/app/actions";

export default function HelpButton({ taskId }: { taskId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button className="btn-primary" disabled={busy}
        onClick={async () => {
          setBusy(true);
          const r = await acceptTask(taskId);
          if (r.ok) router.push(`/tasks/${taskId}`);
          else { setErr(r.error); setBusy(false); }
        }}>
        {busy ? "..." : "أستطيع المساعدة (I Can Help)"}
      </button>
      {err && <span className="text-xs text-red-300">{err}</span>}
    </>
  );
}
