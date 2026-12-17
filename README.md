<div align="center">

# سند · SANAD AI

**The AI-powered internal talent marketplace:** a stuck employee finds the colleague who can help, in seconds.

**سوق المواهب الداخلي الذكي:** الموظف العالق في مهمة يلقى زميله القادر على حلها خلال ثوانٍ

**[English](#english) · [العربية](#arabic)**

![Next.js](https://img.shields.io/badge/Next.js_15-000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-06B6D4?logo=tailwindcss&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_AI-8E75B2?logo=googlegemini&logoColor=white)

<img src="docs/screenshots/dashboard.jpg" alt="لوحة المهام في سند" width="900" />

</div>

---

## 📸 Screenshots · لقطات من المنصة

| Workspace · مساحة العمل | Talent · سوق المواهب |
|---|---|
| <img src="docs/screenshots/workspace.jpg" width="430" /> | <img src="docs/screenshots/talent.jpg" width="430" /> |
| **Analytics (HR) · لوحة التحليلات** | **Rewards · متجر المكافآت** |
| <img src="docs/screenshots/analytics.jpg" width="430" /> | <img src="docs/screenshots/rewards.jpg" width="430" /> |

<a name="english"></a>
## 🇬🇧 English

### 🎯 The problem
- **Project bottlenecks:** a whole project stalls on a small task one employee is stuck on, while a colleague in another department could solve it in 20 minutes, and neither knows the other exists.
- **Wasted budget:** companies hire expensive freelancers for tasks that could be solved in-house.
- **Department silos:** employees focus on their own work with no incentive to help other teams.

### 💡 The solution
A platform that matches the stuck employee with the best-fit colleague, where AI handles much of the helping effort and a points-and-rewards system makes collaboration a daily habit.

| Step | What happens |
|---|---|
| **1. Post the problem** | The employee describes the problem in their own words; AI rewrites it, identifies the required skills and estimates the time |
| **2. Smart matching** | The system recommends the top 3 available colleagues based on skills, proficiency and current workload, and notifies them |
| **3. AI-assisted help** | The helper gets a ready draft solution and works with the requester in a workspace with real-time chat, an AI assistant and file sharing |
| **4. Handover & reward** | AI writes the handover summary, the requester rates the help, and the helper earns points redeemable for real perks |

### ✨ Features
- **Employees:** skills matrix (core and hidden skills) with proficiency, availability status 🟢🟡🔴, a bounty board of tasks matching your skills, real-time task workspace, points wallet, rewards store, monthly leaderboard and a printable impact report
- **HR & managers:** analytics on the most-blocked departments, top collaborators and rare skills; estimated hours and money saved vs. freelancers; rewards catalog, redemption approvals, roles; a company invite code

### ⚖️ Points logic
All sensitive operations run inside the database as PostgreSQL functions, so nobody can tamper with points from the browser.
- Task points: under 30 min = 50 · 30–60 min = 100 · over 1 hour = 200 · urgent ×1.5 · critical ×2 · 5-star rating = +20
- **Give & take:** 3 help requests per month; every approved help earns an extra request, or you can spend 100 points
- Rewards: points are deducted immediately and await HR approval; rejected requests are refunded automatically

### 🏗️ Architecture
Next.js 15 (React 19, Tailwind 4) with Server Actions and API routes calling the Gemini API; Supabase for PostgreSQL with Row Level Security (full multi-tenant isolation), RPC functions for points and matching, Auth (email or company invite code), Realtime (chat and notifications) and Storage (task files). AI is optional: if it fails, users can fill in tasks manually, and the code automatically falls back to another Gemini model if one is retired or overloaded.

### 🚀 Run locally
1. Create a [Supabase](https://supabase.com) project and run `supabase/migrations/0001_sanad_schema.sql` in the **SQL Editor**.
2. Add `http://localhost:3000/**` to **Authentication → URL Configuration → Redirect URLs**.
3. Create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `GEMINI_API_KEY`.
4. Run `npm install` then `npm run dev`, and open `http://localhost:3000`. The first account in a company becomes its HR admin and shares the invite code from the Analytics page.

---

<a name="arabic"></a>
## 🇸🇦 العربية

### 🎯 المشكلة

- **اختناق المشاريع:** مشروع كامل يتعطل بسبب مهمة صغيرة عالق فيها موظف، وفي قسم ثاني زميل يقدر يحلها في 20 دقيقة، بس ما يدرون عن بعض.
- **هدر الميزانية:** الشركات تستعين بمستقلين من برا بتكلفة عالية لمهام ممكن تنحل داخلياً.
- **عزلة الأقسام:** كل موظف يركز على مهامه، وما عنده دافع يساعد الأقسام الثانية.

### 💡 الحل

منصة تربط الموظف المتعثر بأنسب زميل، والذكاء الاصطناعي يختصر جزءاً كبيراً من جهد المساعدة، ونظام نقاط ومكافآت يخلي التعاون عادة يومية.

| الخطوة | وش يصير |
|---|---|
| **1. اطرح المشكلة** | الموظف يكتب مشكلته بكلامه، والـ AI يعيد صياغتها ويحدد المهارات المطلوبة والوقت المتوقع |
| **2. المطابقة الذكية** | النظام يرشّح أفضل 3 زملاء متاحين حسب مهاراتهم ومستوى إتقانهم وضغط شغلهم، ويرسل لهم إشعاراً |
| **3. المساعدة بالـ AI** | المتعاون يلقى مسودة حل جاهزة، ويشتغل مع صاحب المهمة في مساحة عمل فيها محادثة لحظية ومساعد ذكي ورفع ملفات |
| **4. التسليم والمكافأة** | الـ AI يكتب ملخص التسليم، وصاحب المهمة يقيّم، والمتعاون يكسب نقاطاً يستبدلها بامتيازات حقيقية |

### ✨ المميزات

**للموظف**
- بروفايل فيه مصفوفة مهارات (أساسية وخفية) ومستوى الإتقان، ومؤشر توفر 🟢🟡🔴
- لوحة مهام فيها المهام اللي تناسب مهاراتك، مع تصفية حسب العاجل والمكافآت المضاعفة
- مساحة عمل لحظية (Realtime) لكل مهمة: محادثة، ومساعد AI، وملفات خاصة بطرفي المهمة فقط
- محفظة نقاط، ومتجر مكافآت، ولوحة شرف شهرية، وتقرير أثر شخصي يُحفظ PDF

**للموارد البشرية والمدراء**
- لوحة تحليلات: الأقسام الأكثر تعثراً، والأكثر تعاوناً، والمهارات النادرة (طلب عالٍ وقلة من يملكها)
- تقدير الساعات والمبالغ اللي وفّرتها الشركة مقارنة بالاستعانة بمستقلين
- إدارة كتالوج المكافآت، والموافقة على طلبات الاستبدال، وصلاحيات الموظفين
- رمز دعوة لكل شركة

### ⚖️ منطق النقاط والتحفيز

كل العمليات الحساسة تتم داخل قاعدة البيانات عبر دوال PostgreSQL، فما يقدر أي مستخدم يتلاعب بالنقاط من المتصفح.

| القاعدة | التطبيق |
|---|---|
| نقاط المهمة | أقل من 30 دقيقة = 50 · من 30 إلى 60 = 100 · أكثر من ساعة = 200 |
| الأولوية | عاجلة ×1.5 · حرجة ×2 |
| مكافأة الجودة | تقييم 5 نجوم = +20 نقطة |
| أعطِ وخذ | 3 طلبات مساعدة شهرياً، وكل مساعدة معتمدة = طلب إضافي، أو تدفع 100 نقطة |
| المكافآت | النقاط تنخصم فوراً وتنتظر موافقة الـ HR، وعند الرفض ترجع تلقائياً |

### 🏗️ البنية التقنية

```
 المتصفح (Next.js 15 · React 19 · Tailwind 4)
        │
        ├── Server Actions + API Routes ──► Gemini API (صياغة المهام · المساعد · ملخص التسليم)
        │
        └── Supabase
              ├── PostgreSQL + Row Level Security (عزل كامل بين الشركات)
              ├── دوال RPC لمنطق النقاط والمطابقة
              ├── Auth (البريد أو رمز دعوة الشركة)
              ├── Realtime (المحادثة والإشعارات)
              └── Storage (ملفات المهام)
```

**قرارات تصميم مهمة:**
- **Multi-tenant:** كل شركة معزولة تماماً بسياسات RLS على مستوى الصفوف.
- **المطابقة داخل قاعدة البيانات:** دالة `match_helpers` تقيس تطابق المهارات × الإتقان + التوفر − ضغط العمل.
- **الذكاء الاصطناعي اختياري:** إذا تعطل الـ AI، المستخدم يقدر يعبي المهمة يدوياً والمنصة تكمل شغلها.
- **مقاومة تقاعد النماذج:** الكود يجرب أكثر من نموذج Gemini بالترتيب إذا كان واحد منها متوقف أو مزدحم.

### 🚀 التشغيل محلياً

**المتطلبات:** Node.js 18 أو أحدث، ومشروع Supabase، ومفتاح Gemini.

1. أنشئ مشروعاً في [Supabase](https://supabase.com) وشغّل الملف `supabase/migrations/0001_sanad_schema.sql` كاملاً في **SQL Editor**.
2. من **Authentication → URL Configuration** أضف `http://localhost:3000/**` في Redirect URLs.
3. أنشئ ملف `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   GEMINI_API_KEY=...
   ```
4. شغّل:
   ```bash
   npm install
   npm run dev
   ```
5. افتح `http://localhost:3000`. أول حساب في أي شركة يصير مسؤول الموارد البشرية، ويعطي زملاءه رمز الدعوة من صفحة التحليلات.

### 📁 هيكلية المشروع

```
supabase/migrations/   الجداول + الصلاحيات + منطق النقاط والمطابقة
lib/ai.ts              طبقة موحدة لـ Gemini / OpenAI
lib/prompts.ts         أوامر الذكاء الاصطناعي
app/(app)/             صفحات المنصة: المهام، المواهب، المكافآت، لوحة الشرف، التحليلات، التقرير
app/api/               نقاط اتصال الذكاء الاصطناعي والتسليم
components/            المكونات المشتركة
```

### 🗺️ الخطوات القادمة

- [ ] إشعارات بالبريد وتكامل مع Slack / Microsoft Teams
- [ ] الدخول الموحد (SSO) للشركات
- [ ] حد لاستخدام الذكاء الاصطناعي لكل مستخدم
- [ ] اختبارات آلية للدورة الكاملة
- [ ] الاشتراكات والفوترة (نموذج SaaS)

---

<div align="center">

Idea & development by **Raghad Bandar** · Built with AI assistance (Claude)

فكرة وتطوير **رغد بندر** · بُني بمساعدة الذكاء الاصطناعي (Claude) · [GitHub](https://github.com/gpc1rr)

</div>
