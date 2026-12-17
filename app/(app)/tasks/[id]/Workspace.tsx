"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Task, TaskMessage } from "@/lib/types";

export default function Workspace({ task, me, names, initial }:
  { task: Task; me: string; names: Record<string, string>; initial: TaskMessage[] }) {
  const router = useRouter();
  const supabase = useRef(createClient()).current;
  const [messages, setMessages] = useState<TaskMessage[]>(initial);
  const [text, setText] = useState("");
  const [aiQ, setAiQ] = useState("");
  const [busy, setBusy] = useState<"send" | "ai" | "file" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const canWrite = task.status === "in_progress" || task.status === "review";

  useEffect(() => {
    const ch = supabase
      .channel(`task-${task.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "task_messages", filter: `task_id=eq.${task.id}` },
        (p) => setMessages((prev) => (prev.some((m) => m.id === (p.new as TaskMessage).id) ? prev : [...prev, p.new as TaskMessage])))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "tasks", filter: `id=eq.${task.id}` },
        () => router.refresh())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [task.id, supabase, router]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy("send");
    const { data, error } = await supabase.from("task_messages")
      .insert({ task_id: task.id, sender_id: me, message: text.trim() }).select().single();
    setBusy(null);
    if (error) return setError("تعذّر إرسال الرسالة");
    setText("");
    setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as TaskMessage]));
  }

  async function askAI(e: React.FormEvent) {
    e.preventDefault();
    if (!aiQ.trim()) return;
    setBusy("ai");
    setError(null);
    const res = await fetch("/api/ai/assist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: task.id, question: aiQ }),
    });
    setBusy(null);
    if (!res.ok) return setError((await res.json()).error);
    setAiQ("");
  }

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return setError("الحد الأقصى للملف 20MB");
    setBusy("file");
    const ext = file.name.includes(".") ? file.name.split(".").pop() : "bin";
    const path = `${task.id}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("task-files").upload(path, file);
    if (upErr) { setBusy(null); return setError("فشل رفع الملف"); }
    await supabase.from("task_messages").insert({ task_id: task.id, sender_id: me, message: `📎 ${file.name}`, attachment_url: path });
    setBusy(null);
    e.target.value = "";
  }

  async function openFile(path: string) {
    const { data } = await supabase.storage.from("task-files").createSignedUrl(path, 120);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }

  return (
    <div className="card flex flex-col p-0">
      <div className="border-b px-5 py-3 font-semibold">مساحة العمل</div>

      <div className="h-[420px] space-y-3 overflow-y-auto p-5">
        {messages.length === 0 && <p className="text-center text-sm text-stone-400">ابدأ المحادثة أو اسأل مساعد الذكاء الاصطناعي</p>}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          return (
            <div key={m.id} className={`flex ${m.is_ai ? "justify-center" : mine ? "justify-start" : "justify-end"}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                m.is_ai ? "w-full border border-cyan-400/20 bg-cyan-400/10" : mine ? "bg-brand-600 text-white" : "bg-stone-100"}`}>
                <p className={`mb-0.5 text-xs ${mine && !m.is_ai ? "text-brand-100" : "text-stone-500"}`}>
                  {m.is_ai ? "✨ مساعد سند" : mine ? "أنت" : names[m.sender_id ?? ""] ?? "زميل"}
                </p>
                {m.attachment_url ? (
                  <button onClick={() => openFile(m.attachment_url!)} className="underline">{m.message}</button>
                ) : (
                  <p className="whitespace-pre-line leading-6">{m.message}</p>
                )}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && <p className="mx-5 mb-2 rounded-xl bg-red-500/15 p-2 text-sm text-red-300">{error}</p>}

      {canWrite ? (
        <div className="space-y-3 border-t p-4">
          <form onSubmit={send} className="flex gap-2">
            <input className="input" placeholder="اكتب رسالة..." value={text} onChange={(e) => setText(e.target.value)} />
            <label className="btn-ghost cursor-pointer" title="إرفاق ملف">
              {busy === "file" ? "..." : "📎"}
              <input type="file" className="hidden" onChange={upload} disabled={busy !== null} />
            </label>
            <button className="btn-primary" disabled={busy !== null}>إرسال</button>
          </form>
          <form onSubmit={askAI} className="flex gap-2">
            <input className="input border-cyan-400/20 bg-cyan-400/10" placeholder="✨ اسأل مساعد الذكاء الاصطناعي عن المهمة..."
              value={aiQ} onChange={(e) => setAiQ(e.target.value)} />
            <button className="btn-ghost" disabled={busy !== null}>{busy === "ai" ? "يفكر..." : "اسأل"}</button>
          </form>
        </div>
      ) : (
        <p className="border-t p-4 text-center text-sm text-stone-400">المحادثة مغلقة</p>
      )}
    </div>
  );
}
