"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { markNotificationsRead } from "@/app/actions";
import { timeAgo } from "@/lib/labels";

type Notif = { id: string; task_id: string | null; message: string; is_read: boolean; created_at: string; type: string };

export default function NotificationBell({ userId, initial }: { userId: string; initial: Notif[] }) {
  const [items, setItems] = useState<Notif[]>(initial);
  const [open, setOpen] = useState(false);
  const unread = items.filter((n) => !n.is_read).length;

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase
      .channel(`notif-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (p) => setItems((prev) => [p.new as Notif, ...prev].slice(0, 20)))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId]);

  async function toggle() {
    setOpen(!open);
    if (!open && unread) {
      await markNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  }

  return (
    <div className="relative">
      <button onClick={toggle} className="relative rounded-xl p-2 text-stone-600 hover:bg-white/5" aria-label="الإشعارات">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
        {unread > 0 && (
          <span className="absolute -top-0.5 -left-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute left-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-white/10 bg-panel text-stone-800 shadow-2xl shadow-black/50">
          <div className="border-b border-white/10 px-4 py-3 font-semibold">الإشعارات</div>
          <ul className="max-h-96 overflow-y-auto">
            {items.length === 0 && <li className="p-4 text-sm text-stone-500">لا توجد إشعارات بعد</li>}
            {items.map((n) => (
              <li key={n.id} className="border-b border-white/5 last:border-0">
                <Link href={n.task_id ? `/tasks/${n.task_id}` : "/rewards"} onClick={() => setOpen(false)}
                  className="block px-4 py-3 text-sm hover:bg-white/5">
                  <p>{n.message}</p>
                  <p className="mt-1 text-xs text-stone-400">{timeAgo(n.created_at)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
