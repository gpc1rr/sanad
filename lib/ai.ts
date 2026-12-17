import "server-only";

// طبقة موحدة للذكاء الاصطناعي: تدعم Gemini و OpenAI (أو أي مزود متوافق مع OpenAI)
type Provider = "gemini" | "openai";
const provider = (process.env.AI_PROVIDER ?? "gemini") as Provider;

// نماذج Gemini تتقاعد مع الوقت، لذلك نجرب أكثر من نموذج بالترتيب إذا كان أحدها غير متاح أو مزدحم
const GEMINI_MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
].filter((m, i, a): m is string => !!m && a.indexOf(m) === i);

async function callGemini(system: string, user: string, json: boolean) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY غير مضبوط في .env.local");
  let lastError = "";
  for (const model of GEMINI_MODELS) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { temperature: 0.4, ...(json ? { responseMimeType: "application/json" } : {}) },
        }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      return (data.candidates?.[0]?.content?.parts ?? [])
        .filter((p: { thought?: boolean }) => !p.thought)
        .map((p: { text?: string }) => p.text ?? "")
        .join("");
    }
    lastError = `Gemini ${model} error ${res.status}: ${await res.text()}`;
    console.warn(lastError);
    // 404 = نموذج متقاعد، 429/503 = ضغط مؤقت → جرّب النموذج التالي. غير ذلك (مثل مفتاح خاطئ) نتوقف
    if (![404, 429, 500, 503].includes(res.status)) break;
  }
  throw new Error(lastError);
}

async function callOpenAI(system: string, user: string, json: boolean) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY غير مضبوط");
  const base = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      temperature: 0.4,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

export async function aiText(system: string, user: string) {
  return provider === "openai" ? callOpenAI(system, user, false) : callGemini(system, user, false);
}

export async function aiJSON<T>(system: string, user: string): Promise<T> {
  const raw = provider === "openai" ? await callOpenAI(system, user, true) : await callGemini(system, user, true);
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  return JSON.parse(cleaned) as T;
}
