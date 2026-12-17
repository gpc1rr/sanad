-- =====================================================================
-- منصة سند — المخطط الكامل لقاعدة البيانات (Supabase / PostgreSQL)
-- يشمل: الجداول، الصلاحيات (RLS)، ومنطق النقاط داخل قاعدة البيانات
-- كل العمليات الحساسة (النقاط، الرصيد، الحالات) تتم عبر دوال RPC
-- حتى لا يستطيع أي مستخدم التلاعب بها من المتصفح.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 0) الشركات (Multi-tenant): كل شركة معزولة تماماً عن غيرها
-- ---------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name varchar(150) not null,
  email_domain varchar(150) unique not null,      -- مثال: company.com (أو البريد كاملاً للحسابات الشخصية)
  invite_code varchar(12) unique not null default upper(substr(md5(random()::text), 1, 8)), -- رمز دعوة الموظفين
  monthly_help_quota int not null default 3,      -- رصيد طلبات المساعدة الشهري الافتراضي
  freelancer_hourly_rate numeric(10,2) not null default 150, -- لحساب التوفير (ريال/ساعة)
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 1) الموظفون (مرتبطون بحسابات auth.users)
-- ---------------------------------------------------------------------
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  full_name varchar(100) not null,
  email varchar(150) unique not null,
  department varchar(100),
  job_title varchar(100),
  manager_id uuid references public.users(id),
  role varchar(20) not null default 'employee'
    check (role in ('employee','manager','hr_admin')),
  availability_status varchar(20) not null default 'available'
    check (availability_status in ('available','busy_light','unavailable')),
  avatar_url text,
  help_requests_quota int not null default 3 check (help_requests_quota >= 0),
  points_balance int not null default 0 check (points_balance >= 0),
  total_xp int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.users (org_id);

-- ---------------------------------------------------------------------
-- 2) المهارات
-- ---------------------------------------------------------------------
create table public.user_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  skill_name varchar(50) not null,
  skill_type varchar(20) not null default 'core' check (skill_type in ('core','hidden')),
  proficiency varchar(20) not null default 'intermediate'
    check (proficiency in ('beginner','intermediate','expert')),
  unique (user_id, skill_name)
);
create index on public.user_skills (lower(skill_name));

-- ---------------------------------------------------------------------
-- 3) المهام المتعثرة
-- ---------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  creator_id uuid not null references public.users(id),
  helper_id uuid references public.users(id),
  title varchar(200) not null,
  original_description text not null,
  ai_refined_description text,
  ai_draft_solution text,
  required_skills text[] not null default '{}',
  estimated_minutes int not null default 30,
  urgency varchar(20) not null default 'normal' check (urgency in ('normal','urgent','critical')),
  points_reward int not null default 50,
  status varchar(20) not null default 'open'
    check (status in ('open','in_progress','review','completed','cancelled')),
  ai_handover_summary text,
  final_file_url text,
  rating int check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  completed_at timestamptz
);
create index on public.tasks (org_id, status);
create index on public.tasks (creator_id);
create index on public.tasks (helper_id);

-- ---------------------------------------------------------------------
-- 4) رسائل مساحة العمل المصغرة
-- ---------------------------------------------------------------------
create table public.task_messages (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  sender_id uuid references public.users(id),   -- NULL إذا كانت من مساعد الـ AI
  is_ai boolean not null default false,
  message text not null,
  attachment_url text,
  created_at timestamptz not null default now()
);
create index on public.task_messages (task_id, created_at);

-- ---------------------------------------------------------------------
-- 5) كتالوج المكافآت (يديره الـ HR لكل شركة)
-- ---------------------------------------------------------------------
create table public.rewards_catalog (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  title varchar(150) not null,
  description text,
  points_cost int not null check (points_cost > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 6) سجل عمليات النقاط
-- ---------------------------------------------------------------------
create table public.point_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id),
  task_id uuid references public.tasks(id),
  reward_id uuid references public.rewards_catalog(id),
  amount int not null,
  transaction_type varchar(30) not null
    check (transaction_type in ('task_completed','quality_bonus','reward_redeemed','reward_refund','quota_purchase')),
  status varchar(20) not null default 'approved'
    check (status in ('pending_hr','approved','rejected')),
  created_at timestamptz not null default now()
);
create index on public.point_transactions (user_id, created_at);

-- ---------------------------------------------------------------------
-- 7) الإشعارات
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  type varchar(30) not null,  -- 'match','accepted','submitted','completed','reward'
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, is_read, created_at desc);

-- =====================================================================
-- دوال مساعدة
-- =====================================================================
create or replace function public.my_org_id() returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from public.users where id = auth.uid()
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.users where id = auth.uid()
$$;

-- حساب نقاط المهمة: <30د=50 | 30-60د=100 | >60د=200 ، عاجلة ×1.5 ، حرجة ×2
create or replace function public.calc_task_points(p_minutes int, p_urgency text)
returns int language sql immutable as $$
  select (
    case when p_minutes < 30 then 50 when p_minutes <= 60 then 100 else 200 end
    * case p_urgency when 'critical' then 2.0 when 'urgent' then 1.5 else 1.0 end
  )::int
$$;

-- =====================================================================
-- إنشاء بروفايل تلقائياً عند التسجيل
-- أول موظف من نطاق بريد جديد ينشئ الشركة ويصبح hr_admin
-- =====================================================================
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_domain text := lower(split_part(new.email, '@', 2));
  v_org public.organizations;
  v_role text := 'employee';
begin
  -- 1) الانضمام برمز دعوة (يناسب الشركات التي تستخدم بريداً عاماً مثل Gmail)
  if coalesce(new.raw_user_meta_data->>'invite_code', '') <> '' then
    select * into v_org from public.organizations
    where invite_code = upper(trim(new.raw_user_meta_data->>'invite_code'));
    if not found then raise exception 'INVALID_INVITE_CODE'; end if;
    insert into public.users (id, org_id, full_name, email, role, help_requests_quota)
    values (new.id, v_org.id,
            coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)),
            new.email, 'employee', v_org.monthly_help_quota);
    return new;
  end if;

  -- 2) البريد الشخصي لا يجمع الغرباء في شركة واحدة: كل حساب شخصي ينشئ مساحة مستقلة
  if v_domain in ('gmail.com','hotmail.com','outlook.com','yahoo.com','icloud.com','live.com',
                  'msn.com','aol.com','proton.me','protonmail.com','me.com','mail.com') then
    v_domain := lower(new.email);
  end if;

  select * into v_org from public.organizations where email_domain = v_domain;
  if not found then
    insert into public.organizations (name, email_domain)
    values (coalesce(new.raw_user_meta_data->>'company_name', v_domain), v_domain)
    returning * into v_org;
    v_role := 'hr_admin';
    -- مكافآت افتراضية يقدر الـ HR يعدلها لاحقاً
    insert into public.rewards_catalog (org_id, title, description, points_cost) values
      (v_org.id, 'قسيمة قهوة', 'قهوتك علينا ☕', 100),
      (v_org.id, 'خروج مبكر ساعتين', 'مرة واحدة خلال الشهر بعد تنسيق المدير', 300),
      (v_org.id, 'يوم عمل عن بُعد', 'يوم كامل من المنزل', 500),
      (v_org.id, 'إجازة نصف يوم', 'نصف يوم إجازة مدفوعة', 800);
  end if;

  insert into public.users (id, org_id, full_name, email, role, help_requests_quota)
  values (
    new.id, v_org.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)),
    new.email, v_role, v_org.monthly_help_quota
  );
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- =====================================================================
-- المطابقة الذكية: أفضل 3 موظفين متاحين لمهمة
-- =====================================================================
create or replace function public.match_helpers(p_task_id uuid, p_limit int default 3)
returns table (user_id uuid, full_name text, department text, job_title text,
               availability_status text, avatar_url text, score numeric, matched_skills text[])
language plpgsql stable security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_task_id and org_id = public.my_org_id();
  if not found then return; end if;

  return query
  with req as (select distinct lower(trim(s)) as skill from unnest(t.required_skills) s),
  hits as (
    select us.user_id, r.skill,
           max(case us.proficiency when 'expert' then 3 when 'intermediate' then 2 else 1 end) as w
    from public.user_skills us
    join req r on lower(us.skill_name) = r.skill
              or position(r.skill in lower(us.skill_name)) > 0
              or position(lower(us.skill_name) in r.skill) > 0
    group by us.user_id, r.skill
  ),
  load as (
    select helper_id, count(*) as active from public.tasks
    where status in ('in_progress','review') and helper_id is not null group by helper_id
  )
  select u.id, u.full_name::text, u.department::text, u.job_title::text,
         u.availability_status::text, u.avatar_url,
         (sum(h.w) + case when u.availability_status = 'available' then 1 else 0 end
                   - coalesce(l.active,0) * 0.5)::numeric as score,
         array_agg(h.skill order by h.w desc) as matched_skills
  from hits h
  join public.users u on u.id = h.user_id
  left join load l on l.helper_id = u.id
  where u.org_id = t.org_id and u.id <> t.creator_id and u.availability_status <> 'unavailable'
  group by u.id, l.active
  order by score desc, u.total_xp desc
  limit p_limit;
end $$;

-- =====================================================================
-- إنشاء مهمة مع قاعدة "أعطِ وخذ"
-- =====================================================================
create or replace function public.create_task(
  p_title text, p_original_description text, p_ai_refined_description text,
  p_ai_draft_solution text, p_required_skills text[], p_estimated_minutes int,
  p_urgency text default 'normal', p_pay_with_points boolean default false
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me public.users;
  v_task_id uuid;
  m record;
  v_minutes int := greatest(5, least(coalesce(p_estimated_minutes,30), 480));
begin
  select * into me from public.users where id = auth.uid() for update;
  if not found then raise exception 'NOT_AUTHENTICATED'; end if;

  if me.help_requests_quota > 0 then
    update public.users set help_requests_quota = help_requests_quota - 1 where id = me.id;
  elsif p_pay_with_points then
    if me.points_balance < 100 then raise exception 'INSUFFICIENT_POINTS'; end if;
    update public.users set points_balance = points_balance - 100 where id = me.id;
    insert into public.point_transactions (user_id, amount, transaction_type)
    values (me.id, -100, 'quota_purchase');
  else
    raise exception 'QUOTA_EXHAUSTED';
  end if;

  insert into public.tasks (org_id, creator_id, title, original_description, ai_refined_description,
                            ai_draft_solution, required_skills, estimated_minutes, urgency, points_reward)
  values (me.org_id, me.id, p_title, p_original_description, p_ai_refined_description,
          p_ai_draft_solution, coalesce(p_required_skills,'{}'), v_minutes, p_urgency,
          public.calc_task_points(v_minutes, p_urgency))
  returning id into v_task_id;

  for m in select * from public.match_helpers(v_task_id, 3) loop
    insert into public.notifications (user_id, task_id, type, message)
    values (m.user_id, v_task_id, 'match', 'زميلك يحتاج مهارتك: ' || p_title);
  end loop;

  return v_task_id;
end $$;

-- قبول المهمة (المتعاون)
create or replace function public.accept_task(p_task_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_task_id and org_id = public.my_org_id() for update;
  if not found then raise exception 'TASK_NOT_FOUND'; end if;
  if t.status <> 'open' then raise exception 'TASK_NOT_OPEN'; end if;
  if t.creator_id = auth.uid() then raise exception 'CANNOT_HELP_YOURSELF'; end if;

  update public.tasks set helper_id = auth.uid(), status = 'in_progress', accepted_at = now()
  where id = p_task_id;
  insert into public.notifications (user_id, task_id, type, message)
  values (t.creator_id, p_task_id, 'accepted', 'تم قبول مهمتك: ' || t.title);
end $$;

-- تسليم المهمة (المتعاون) مع ملخص الـ AI
create or replace function public.submit_task(p_task_id uuid, p_summary text, p_file_url text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_task_id for update;
  if not found or t.helper_id is distinct from auth.uid() then raise exception 'NOT_HELPER'; end if;
  if t.status <> 'in_progress' then raise exception 'INVALID_STATUS'; end if;

  update public.tasks set status = 'review', ai_handover_summary = p_summary,
         final_file_url = coalesce(p_file_url, final_file_url)
  where id = p_task_id;
  insert into public.notifications (user_id, task_id, type, message)
  values (t.creator_id, p_task_id, 'submitted', 'تم تسليم الحل، راجعه واعتمده: ' || t.title);
end $$;

-- إرجاع المهمة للمتعاون لتعديلها
create or replace function public.request_changes(p_task_id uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_task_id for update;
  if not found or t.creator_id <> auth.uid() or t.status <> 'review' then raise exception 'NOT_ALLOWED'; end if;
  update public.tasks set status = 'in_progress' where id = p_task_id;
  insert into public.task_messages (task_id, sender_id, message)
  values (p_task_id, auth.uid(), '🔁 طلب تعديل: ' || p_note);
  insert into public.notifications (user_id, task_id, type, message)
  values (t.helper_id, p_task_id, 'changes', 'صاحب المهمة طلب تعديلاً: ' || t.title);
end $$;

-- اعتماد المهمة + التقييم + صرف النقاط (صاحب المهمة)
create or replace function public.approve_task(p_task_id uuid, p_rating int)
returns void language plpgsql security definer set search_path = public as $$
declare
  t public.tasks;
  v_bonus int := case when p_rating = 5 then 20 else 0 end;
begin
  if p_rating not between 1 and 5 then raise exception 'INVALID_RATING'; end if;
  select * into t from public.tasks where id = p_task_id for update;
  if not found or t.creator_id <> auth.uid() then raise exception 'NOT_CREATOR'; end if;
  if t.status <> 'review' then raise exception 'INVALID_STATUS'; end if;

  update public.tasks set status = 'completed', rating = p_rating, completed_at = now() where id = p_task_id;

  -- المتعاون يحصل على النقاط + الخبرة + طلب مساعدة إضافي (أعطِ وخذ)
  update public.users
     set points_balance = points_balance + t.points_reward + v_bonus,
         total_xp = total_xp + t.points_reward + v_bonus,
         help_requests_quota = help_requests_quota + 1
   where id = t.helper_id;

  insert into public.point_transactions (user_id, task_id, amount, transaction_type)
  values (t.helper_id, t.id, t.points_reward, 'task_completed');
  if v_bonus > 0 then
    insert into public.point_transactions (user_id, task_id, amount, transaction_type)
    values (t.helper_id, t.id, v_bonus, 'quality_bonus');
  end if;

  insert into public.notifications (user_id, task_id, type, message)
  values (t.helper_id, t.id, 'completed',
          'تم اعتماد مساعدتك وحصلت على ' || (t.points_reward + v_bonus) || ' نقطة 🎉');
end $$;

-- إلغاء مهمة مفتوحة (يُعاد رصيد الطلب)
create or replace function public.cancel_task(p_task_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_task_id for update;
  if not found or t.creator_id <> auth.uid() or t.status <> 'open' then raise exception 'NOT_ALLOWED'; end if;
  update public.tasks set status = 'cancelled' where id = p_task_id;
  update public.users set help_requests_quota = help_requests_quota + 1 where id = t.creator_id;
end $$;

-- رسالة من مساعد الـ AI داخل مساحة العمل
create or replace function public.post_ai_message(p_task_id uuid, p_message text)
returns void language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_task_id;
  if not found or auth.uid() not in (t.creator_id, coalesce(t.helper_id, t.creator_id)) then
    raise exception 'NOT_PARTICIPANT';
  end if;
  insert into public.task_messages (task_id, sender_id, is_ai, message) values (p_task_id, null, true, p_message);
end $$;

-- =====================================================================
-- المكافآت
-- =====================================================================
create or replace function public.redeem_reward(p_reward_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me public.users; r public.rewards_catalog;
begin
  select * into me from public.users where id = auth.uid() for update;
  select * into r from public.rewards_catalog where id = p_reward_id and org_id = me.org_id and is_active;
  if not found then raise exception 'REWARD_NOT_FOUND'; end if;
  if me.points_balance < r.points_cost then raise exception 'INSUFFICIENT_POINTS'; end if;

  update public.users set points_balance = points_balance - r.points_cost where id = me.id;
  insert into public.point_transactions (user_id, reward_id, amount, transaction_type, status)
  values (me.id, r.id, -r.points_cost, 'reward_redeemed', 'pending_hr');
end $$;

create or replace function public.review_redemption(p_transaction_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare tx public.point_transactions; owner public.users;
begin
  if public.my_role() <> 'hr_admin' then raise exception 'HR_ONLY'; end if;
  select * into tx from public.point_transactions where id = p_transaction_id for update;
  select * into owner from public.users where id = tx.user_id;
  if tx.status <> 'pending_hr' or owner.org_id <> public.my_org_id() then raise exception 'NOT_ALLOWED'; end if;

  if p_approve then
    update public.point_transactions set status = 'approved' where id = tx.id;
    insert into public.notifications (user_id, type, message) values (tx.user_id, 'reward', 'تمت الموافقة على مكافأتك ✅');
  else
    update public.point_transactions set status = 'rejected' where id = tx.id;
    update public.users set points_balance = points_balance + abs(tx.amount) where id = tx.user_id;
    insert into public.point_transactions (user_id, reward_id, amount, transaction_type)
    values (tx.user_id, tx.reward_id, abs(tx.amount), 'reward_refund');
    insert into public.notifications (user_id, type, message) values (tx.user_id, 'reward', 'تم رفض طلب المكافأة وإعادة النقاط لمحفظتك');
  end if;
end $$;

create or replace function public.set_user_role(p_user_id uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'hr_admin' then raise exception 'HR_ONLY'; end if;
  update public.users set role = p_role where id = p_user_id and org_id = public.my_org_id();
end $$;

-- =====================================================================
-- لوحة الشرف وإحصاءات الـ HR
-- =====================================================================
create or replace function public.leaderboard(p_since timestamptz default date_trunc('month', now()))
returns table (user_id uuid, full_name text, department text, avatar_url text,
               points bigint, tasks_done bigint, avg_rating numeric)
language sql stable security definer set search_path = public as $$
  select u.id, u.full_name::text, u.department::text, u.avatar_url,
         coalesce(sum(pt.amount) filter (where pt.transaction_type in ('task_completed','quality_bonus')),0),
         count(distinct t.id),
         round(avg(t.rating),1)
  from public.users u
  left join public.tasks t on t.helper_id = u.id and t.status = 'completed' and t.completed_at >= p_since
  left join public.point_transactions pt on pt.task_id = t.id and pt.user_id = u.id
  where u.org_id = public.my_org_id()
  group by u.id
  having count(distinct t.id) > 0
  order by 5 desc, 6 desc
  limit 20
$$;

create or replace function public.hr_stats(p_days int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.my_org_id(); v_since timestamptz := now() - make_interval(days => p_days); res json;
begin
  if public.my_role() not in ('hr_admin','manager') then raise exception 'HR_ONLY'; end if;
  select json_build_object(
    'totals', (select json_build_object(
        'tasks', count(*),
        'completed', count(*) filter (where status='completed'),
        'open', count(*) filter (where status='open'),
        'minutes_saved', coalesce(sum(estimated_minutes) filter (where status='completed'),0),
        'avg_resolution_hours', round(extract(epoch from avg(completed_at - created_at) filter (where status='completed'))/3600.0, 1),
        'avg_rating', round(avg(rating),1),
        'hourly_rate', (select freelancer_hourly_rate from public.organizations where id = v_org))
      from public.tasks where org_id = v_org and created_at >= v_since),
    'stuck_departments', (select coalesce(json_agg(x order by x.tasks desc),'[]'::json) from (
        select coalesce(u.department,'غير محدد') as department, count(*) as tasks,
               count(*) filter (where t.status='open') as still_open
        from public.tasks t join public.users u on u.id = t.creator_id
        where t.org_id = v_org and t.created_at >= v_since group by 1 limit 10) x),
    'top_helpers', (select coalesce(json_agg(x order by x.tasks desc),'[]'::json) from (
        select u.full_name, coalesce(u.department,'—') as department, count(*) as tasks, round(avg(t.rating),1) as rating
        from public.tasks t join public.users u on u.id = t.helper_id
        where t.org_id = v_org and t.status='completed' and t.completed_at >= v_since
        group by u.id limit 10) x),
    'rare_skills', (select coalesce(json_agg(x order by x.demand desc, x.holders asc),'[]'::json) from (
        select s as skill, count(*) as demand,
               (select count(distinct us.user_id) from public.user_skills us join public.users uu on uu.id = us.user_id
                 where uu.org_id = v_org and lower(us.skill_name) = lower(s)) as holders
        from public.tasks t, unnest(t.required_skills) s
        where t.org_id = v_org and t.created_at >= v_since group by s limit 10) x)
  ) into res;
  return res;
end $$;

-- إعادة تعبئة الرصيد الشهري (تُجدول بـ pg_cron — انظر الأسفل)
create or replace function public.reset_monthly_quotas() returns void
language sql security definer set search_path = public as $$
  update public.users u set help_requests_quota = greatest(u.help_requests_quota, o.monthly_help_quota)
  from public.organizations o where o.id = u.org_id
$$;
revoke execute on function public.reset_monthly_quotas() from public, anon, authenticated;

-- =====================================================================
-- صلاحيات الوصول للجداول عبر الـ API (RLS بالأسفل يحدد أي صفوف)
-- =====================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.reset_monthly_quotas() from public, anon, authenticated;

-- =====================================================================
-- الصلاحيات (Row Level Security)
-- =====================================================================
alter table public.organizations enable row level security;
alter table public.users enable row level security;
alter table public.user_skills enable row level security;
alter table public.tasks enable row level security;
alter table public.task_messages enable row level security;
alter table public.rewards_catalog enable row level security;
alter table public.point_transactions enable row level security;
alter table public.notifications enable row level security;

create policy org_read on public.organizations for select using (id = public.my_org_id());
create policy org_hr_update on public.organizations for update using (id = public.my_org_id() and public.my_role() = 'hr_admin');

create policy users_read on public.users for select using (org_id = public.my_org_id());
create policy users_update_self on public.users for update using (id = auth.uid());
-- الموظف يعدّل بياناته الشخصية فقط، وليس النقاط أو الرصيد أو الدور
revoke update on public.users from authenticated;
grant update (full_name, department, job_title, availability_status, avatar_url, manager_id) on public.users to authenticated;

create policy skills_read on public.user_skills for select
  using (exists (select 1 from public.users u where u.id = user_id and u.org_id = public.my_org_id()));
create policy skills_write on public.user_skills for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- المهام مرئية لكل موظفي الشركة (سوق داخلي)، والتعديل عبر الدوال فقط
create policy tasks_read on public.tasks for select using (org_id = public.my_org_id());

create policy msgs_read on public.task_messages for select using (
  exists (select 1 from public.tasks t where t.id = task_id
          and (auth.uid() in (t.creator_id, t.helper_id) or (t.org_id = public.my_org_id() and public.my_role() = 'hr_admin'))));
create policy msgs_insert on public.task_messages for insert with check (
  sender_id = auth.uid() and is_ai = false and
  exists (select 1 from public.tasks t where t.id = task_id and auth.uid() in (t.creator_id, t.helper_id)
          and t.status in ('in_progress','review')));

create policy rewards_read on public.rewards_catalog for select using (org_id = public.my_org_id());
create policy rewards_hr on public.rewards_catalog for all
  using (org_id = public.my_org_id() and public.my_role() = 'hr_admin')
  with check (org_id = public.my_org_id() and public.my_role() = 'hr_admin');

create policy tx_read on public.point_transactions for select using (
  user_id = auth.uid() or (public.my_role() = 'hr_admin'
    and exists (select 1 from public.users u where u.id = user_id and u.org_id = public.my_org_id())));

create policy notif_read on public.notifications for select using (user_id = auth.uid());
create policy notif_update on public.notifications for update using (user_id = auth.uid());

-- =====================================================================
-- التخزين: ملفات المهام (المسار: <task_id>/<file>)
-- =====================================================================
insert into storage.buckets (id, name, public) values ('task-files', 'task-files', false)
on conflict (id) do nothing;

create policy task_files_rw on storage.objects for all to authenticated
using (bucket_id = 'task-files' and exists (
  select 1 from public.tasks t where t.id::text = (storage.foldername(name))[1]
    and auth.uid() in (t.creator_id, t.helper_id)))
with check (bucket_id = 'task-files' and exists (
  select 1 from public.tasks t where t.id::text = (storage.foldername(name))[1]
    and auth.uid() in (t.creator_id, t.helper_id)));

-- =====================================================================
-- التحديث اللحظي (Realtime) للمحادثة والإشعارات
-- =====================================================================
alter publication supabase_realtime add table public.task_messages;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.tasks;

-- =====================================================================
-- جدولة إعادة الرصيد أول كل شهر (فعّل إضافة pg_cron من لوحة Supabase أولاً)
-- select cron.schedule('reset-quotas', '0 0 1 * *', $$select public.reset_monthly_quotas()$$);
-- =====================================================================
