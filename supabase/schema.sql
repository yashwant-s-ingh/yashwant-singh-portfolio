-- ============================================================================
-- YASHWANT SINGH PORTFOLIO — SUPABASE / POSTGRESQL SCHEMA & RLS POLICIES
-- ============================================================================
-- Run this script FIRST in the Supabase SQL Editor.
-- Then run supabase/seed.sql to load initial portfolio data.
--
-- Security design:
--   - UUID primary keys + automatic updated_at triggers
--   - Strict CHECK constraints for email, URLs, years, scores, and lengths
--   - Admin authorization via public.admin_users + SECURITY DEFINER is_admin()
--   - Row Level Security (RLS) enabled on EVERY table
--   - Public (anon/authenticated) can ONLY read published portfolio content
--   - contact_messages is strictly protected from public reads AND public direct
--     inserts (submissions go through the rate-limited Edge Function)
--   - Never store admin passwords in tables; authentication uses Supabase Auth
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Helper Trigger: Keep updated_at current
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Admin Authorization Table
-- Insert your Supabase Auth user UUID here after creating the account in
-- Authentication -> Users (see DATABASE_SETUP.md).
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text unique not null,
  role text not null default 'admin' check (role in ('admin', 'super_admin')),
  created_at timestamptz not null default now()
);

comment on table public.admin_users is
  'Authorized portfolio administrators mapped to Supabase Auth users.';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- Table 1: personal_info (singleton profile row)
-- ----------------------------------------------------------------------------
create table if not exists public.personal_info (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  professional_title text not null check (char_length(trim(professional_title)) between 2 and 200),
  tagline text not null default '',
  email text not null check (email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'),
  phone text not null default '' check (char_length(phone) <= 30),
  professional_summary text not null check (char_length(trim(professional_summary)) >= 10),
  about_intro text not null default '',
  profile_image_url text default 'assets/profile.jpg' check (
    profile_image_url is null
    or profile_image_url = ''
    or profile_image_url ~* '^(https?://|/|\./|assets/)'
  ),
  resume_url text default 'assets/resume.pdf' check (
    resume_url is null
    or resume_url = ''
    or resume_url ~* '^(https?://|/|\./|assets/)'
  ),
  github_url text default '' check (
    github_url is null
    or github_url = ''
    or github_url ~* '^https?://'
  ),
  linkedin_url text default '' check (
    linkedin_url is null
    or linkedin_url = ''
    or linkedin_url ~* '^https?://'
  ),
  is_primary boolean not null default true,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enforce a single primary profile row
create unique index if not exists idx_personal_info_single_primary
  on public.personal_info (is_primary)
  where is_primary = true;

drop trigger if exists trg_personal_info_updated_at on public.personal_info;
create trigger trg_personal_info_updated_at
  before update on public.personal_info
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Table 2: education
-- ----------------------------------------------------------------------------
create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  degree text not null check (char_length(trim(degree)) between 2 and 120),
  institution text not null check (char_length(trim(institution)) between 2 and 200),
  specialization text not null default '' check (char_length(specialization) <= 150),
  start_year integer not null check (start_year between 1950 and 2100),
  end_year integer check (end_year is null or (end_year between 1950 and 2100 and end_year >= start_year)),
  cgpa numeric(4, 2) check (cgpa is null or (cgpa >= 0 and cgpa <= 10)),
  percentage numeric(5, 2) check (percentage is null or (percentage >= 0 and percentage <= 100)),
  coursework text[] not null default '{}',
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_education_order
  on public.education (is_published, display_order asc, start_year desc);

drop trigger if exists trg_education_updated_at on public.education;
create trigger trg_education_updated_at
  before update on public.education
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Normalized Helper: skill_categories (linked via FK from skills)
-- ----------------------------------------------------------------------------
create table if not exists public.skill_categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null check (char_length(trim(name)) between 2 and 100),
  kicker text not null default '',
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Table 3: skills
-- ----------------------------------------------------------------------------
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.skill_categories (id) on delete set null,
  category text not null check (char_length(trim(category)) between 2 and 100),
  skill_name text not null check (char_length(trim(skill_name)) between 1 and 100),
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_skills_category_name unique (category, skill_name)
);

create index if not exists idx_skills_category_order
  on public.skills (is_published, display_order asc, category asc);

drop trigger if exists trg_skills_updated_at on public.skills;
create trigger trg_skills_updated_at
  before update on public.skills
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Table 4: projects
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  project_name text not null check (char_length(trim(project_name)) between 2 and 180),
  description text not null check (char_length(trim(description)) >= 10),
  highlights text[] not null default '{}',
  technologies text[] not null default '{}',
  project_image_url text default '' check (
    project_image_url is null
    or project_image_url = ''
    or project_image_url ~* '^(https?://|/|\./|assets/)'
  ),
  github_url text default '' check (
    github_url is null
    or github_url = ''
    or github_url ~* '^https?://'
  ),
  live_demo_url text default '' check (
    live_demo_url is null
    or live_demo_url = ''
    or live_demo_url ~* '^https?://'
  ),
  disclaimer text default '',
  featured boolean not null default false,
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_projects_name unique (project_name)
);

create index if not exists idx_projects_display
  on public.projects (is_published, featured desc, display_order asc);

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Relational Join Table: project_skills (many-to-many FK relationship)
-- ----------------------------------------------------------------------------
create table if not exists public.project_skills (
  project_id uuid not null references public.projects (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  primary key (project_id, skill_id)
);

create index if not exists idx_project_skills_skill_id
  on public.project_skills (skill_id);

-- ----------------------------------------------------------------------------
-- Table 5: experience
-- ----------------------------------------------------------------------------
create table if not exists public.experience (
  id uuid primary key default gen_random_uuid(),
  organization text not null check (char_length(trim(organization)) between 2 and 160),
  position text not null check (char_length(trim(position)) between 2 and 140),
  description text not null default '',
  highlights text[] not null default '{}',
  start_date text not null default '' check (char_length(start_date) <= 40),
  end_date text default '' check (char_length(coalesce(end_date, '')) <= 40),
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_experience_org_pos_start unique (organization, position, start_date)
);

create index if not exists idx_experience_order
  on public.experience (is_published, display_order asc, start_date desc);

drop trigger if exists trg_experience_updated_at on public.experience;
create trigger trg_experience_updated_at
  before update on public.experience
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Table 6: certifications
-- ----------------------------------------------------------------------------
create table if not exists public.certifications (
  id uuid primary key default gen_random_uuid(),
  certification_name text not null check (char_length(trim(certification_name)) between 2 and 180),
  issuing_organization text not null check (char_length(trim(issuing_organization)) between 2 and 160),
  certificate_url text default '' check (
    certificate_url is null
    or certificate_url = ''
    or certificate_url ~* '^https?://'
  ),
  issue_date text default '' check (char_length(coalesce(issue_date, '')) <= 40),
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_certifications_name_org unique (certification_name, issuing_organization)
);

create index if not exists idx_certifications_order
  on public.certifications (is_published, display_order asc, issue_date desc);

drop trigger if exists trg_certifications_updated_at on public.certifications;
create trigger trg_certifications_updated_at
  before update on public.certifications
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Table 7: contact_messages (PRIVATE — admin read/manage only)
-- ----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  sender_name text not null check (char_length(trim(sender_name)) between 2 and 120),
  sender_email text not null check (sender_email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'),
  subject text not null default '' check (char_length(subject) <= 200),
  message text not null check (char_length(trim(message)) between 10 and 4000),
  created_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'read', 'replied', 'archived'))
);

create index if not exists idx_contact_messages_status_created
  on public.contact_messages (status, created_at desc);

-- ----------------------------------------------------------------------------
-- Internal Rate Limiting Table (Edge Function service_role ONLY)
-- Stores SHA-256 hashes (never raw IP addresses).
-- ----------------------------------------------------------------------------
create table if not exists public.contact_rate_limits (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  email_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_rate_limits_ip_created
  on public.contact_rate_limits (ip_hash, created_at desc);

create index if not exists idx_rate_limits_email_created
  on public.contact_rate_limits (email_hash, created_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.admin_users enable row level security;
alter table public.personal_info enable row level security;
alter table public.education enable row level security;
alter table public.skill_categories enable row level security;
alter table public.skills enable row level security;
alter table public.projects enable row level security;
alter table public.project_skills enable row level security;
alter table public.experience enable row level security;
alter table public.certifications enable row level security;
alter table public.contact_messages enable row level security;
alter table public.contact_rate_limits enable row level security;

-- admin_users: users may only check their own row; writes locked to service_role
drop policy if exists "admin_users_read_self" on public.admin_users;
create policy "admin_users_read_self"
  on public.admin_users for select
  to authenticated
  using (user_id = auth.uid());

-- personal_info
drop policy if exists "personal_info_public_read" on public.personal_info;
create policy "personal_info_public_read"
  on public.personal_info for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "personal_info_admin_all" on public.personal_info;
create policy "personal_info_admin_all"
  on public.personal_info for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- education
drop policy if exists "education_public_read" on public.education;
create policy "education_public_read"
  on public.education for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "education_admin_all" on public.education;
create policy "education_admin_all"
  on public.education for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- skill_categories
drop policy if exists "skill_categories_public_read" on public.skill_categories;
create policy "skill_categories_public_read"
  on public.skill_categories for select
  to anon, authenticated
  using (true);

drop policy if exists "skill_categories_admin_all" on public.skill_categories;
create policy "skill_categories_admin_all"
  on public.skill_categories for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- skills
drop policy if exists "skills_public_read" on public.skills;
create policy "skills_public_read"
  on public.skills for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "skills_admin_all" on public.skills;
create policy "skills_admin_all"
  on public.skills for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- projects
drop policy if exists "projects_public_read" on public.projects;
create policy "projects_public_read"
  on public.projects for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "projects_admin_all" on public.projects;
create policy "projects_admin_all"
  on public.projects for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- project_skills
drop policy if exists "project_skills_public_read" on public.project_skills;
create policy "project_skills_public_read"
  on public.project_skills for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_skills.project_id and p.is_published = true
    )
  );

drop policy if exists "project_skills_admin_all" on public.project_skills;
create policy "project_skills_admin_all"
  on public.project_skills for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- experience
drop policy if exists "experience_public_read" on public.experience;
create policy "experience_public_read"
  on public.experience for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "experience_admin_all" on public.experience;
create policy "experience_admin_all"
  on public.experience for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- certifications
drop policy if exists "certifications_public_read" on public.certifications;
create policy "certifications_public_read"
  on public.certifications for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "certifications_admin_all" on public.certifications;
create policy "certifications_admin_all"
  on public.certifications for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- contact_messages: STRICTLY NO public SELECT; writes go through submit-contact Edge Function
drop policy if exists "contact_messages_admin_select" on public.contact_messages;
create policy "contact_messages_admin_select"
  on public.contact_messages for select
  to authenticated
  using (public.is_admin());

drop policy if exists "contact_messages_admin_update" on public.contact_messages;
create policy "contact_messages_admin_update"
  on public.contact_messages for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "contact_messages_admin_delete" on public.contact_messages;
create policy "contact_messages_admin_delete"
  on public.contact_messages for delete
  to authenticated
  using (public.is_admin());

-- contact_rate_limits: NO policies for anon/authenticated (service_role bypasses RLS)

-- Tighten table-level privileges
revoke all on public.contact_rate_limits from anon, authenticated;
revoke all on public.contact_messages from anon;
revoke insert, update, delete on public.personal_info, public.education, public.skill_categories,
  public.skills, public.projects, public.project_skills, public.experience, public.certifications
  from anon;
revoke insert, update, delete on public.admin_users from anon, authenticated;

-- ============================================================================
-- SUPABASE STORAGE: portfolio-assets bucket (profile photo, resume, projects)
-- Public read for published portfolio assets; admin-only upload/update/delete.
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-assets',
  'portfolio-assets',
  true,
  10485760, -- 10 MB max per file
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
)
on conflict (id) do update
set public = true,
    file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];

drop policy if exists "portfolio_assets_public_read" on storage.objects;
create policy "portfolio_assets_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'portfolio-assets');

drop policy if exists "portfolio_assets_admin_insert" on storage.objects;
create policy "portfolio_assets_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'portfolio-assets' and public.is_admin());

drop policy if exists "portfolio_assets_admin_update" on storage.objects;
create policy "portfolio_assets_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'portfolio-assets' and public.is_admin())
  with check (bucket_id = 'portfolio-assets' and public.is_admin());

drop policy if exists "portfolio_assets_admin_delete" on storage.objects;
create policy "portfolio_assets_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'portfolio-assets' and public.is_admin());
