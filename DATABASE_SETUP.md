# Supabase PostgreSQL Setup Guide — Yashwant Singh Portfolio

This guide walks you through connecting your portfolio website and protected `/admin` dashboard to a live **Supabase PostgreSQL** database.

---

## 1. Create a Supabase Project & Obtain Credentials

1. Go to [https://supabase.com/dashboard](https://supabase.com/dashboard) and sign in.
2. Click **New Project**, choose a name (e.g., `yashwant-portfolio`), set a strong database password, and pick your closest region.
3. Wait ~1–2 minutes for provisioning to finish.
4. Go to **Project Settings → API** (or **API Keys**):
   - Copy **Project URL** (`https://<project-ref>.supabase.co`) → this is your `SUPABASE_URL`.
   - Copy the **anon / publishable** key → this is your `SUPABASE_ANON_KEY` (safe in browser code because RLS protects every table).
   - **NEVER** copy `service_role` / `sb_secret_...` keys into frontend code or `.env` files committed to Git.

---

## 2. Create Tables, Indexes, Foreign Keys & RLS Policies

1. Open **SQL Editor** in your Supabase Dashboard.
2. Paste the full contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   - Creates the 7 core tables: `personal_info`, `education`, `skills`, `projects`, `experience`, `certifications`, `contact_messages`.
   - Creates supporting relational & security tables: `admin_users`, `skill_categories`, `project_skills`, and `contact_rate_limits`.
   - Creates the **`portfolio-assets` Supabase Storage bucket** (public read, admin-only upload/update/delete, max 10 MB, JPEG/PNG/WebP/GIF/PDF only).
   - Enables **Row Level Security (RLS)** on every table and `storage.objects`.
   - Creates `public.is_admin()` (`SECURITY DEFINER`) so only authorized administrators can modify data, upload assets, or read `contact_messages`.
   - *(Already ran an earlier `schema.sql`? Run [`supabase/migrations/20261230_storage_and_updates.sql`](supabase/migrations/20261230_storage_and_updates.sql) instead.)*
3. Next, paste the full contents of [`supabase/seed.sql`](supabase/seed.sql) and click **Run**.
   - Idempotently populates your personal info, both education records (`Oriental College of Technology, Bhopal` `8.41/10` + `Umadutta Smariti H.S. School` `86%`), all 17 skills, 3 projects, all 4 experience entries, and all 9 certifications.

---

## 3. Create Your First Protected Admin Account

Never store plaintext admin passwords in SQL or JavaScript. Use **Supabase Auth**:

1. In Supabase Dashboard, go to **Authentication → Users → Add user → Create new user**.
2. Enter your email and a strong password, check **Auto Confirm User**, and create the user.
3. Copy the newly created user's **UUID** from the Users table.
4. In **SQL Editor**, run (replace the placeholders):

```sql
insert into public.admin_users (user_id, email, role)
values ('YOUR_AUTH_USER_UUID', 'your-admin-email@example.com', 'super_admin');
```

5. Optional hardening: under **Authentication → Providers → Email**, disable **Allow new users to sign up** if you only want yourself to hold an account (even if someone else signs up, `public.is_admin()` still blocks them from `/admin` and all writes).

---

## 4. Deploy the Secure Contact Edge Function (Spam Protection + Rate Limiting)

The contact form submits to `supabase/functions/submit-contact/index.ts` instead of inserting directly from the browser. It provides:
- Server-side input & email validation
- Hidden honeypot spam rejection (`website` field)
- Privacy-preserving SHA-256 rate limiting (**3 submissions / 15 min per IP**, **3 submissions / hour per email**)
- Server-side insertion using `SUPABASE_SERVICE_ROLE_KEY` (kept strictly inside Supabase Edge Functions)

Deploy using the Supabase CLI:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy submit-contact --no-verify-jwt
```

Set recommended Edge Function secrets:

```bash
supabase secrets set ALLOWED_ORIGIN="https://your-portfolio-domain.com"
supabase secrets set RATE_LIMIT_SALT="replace-with-a-long-random-secret"
```

*(For local testing with `python -m http.server 8000`, include `http://localhost:8000` in comma-separated `ALLOWED_ORIGIN`.)*

---

## 5. Configure Environment Variables & Generate Public Config

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Edit `.env` with your real `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (both `VITE_SUPABASE_*` and `SUPABASE_*` names are supported).
3. Generate the browser-safe `js/env-config.js` (gitignored automatically):
   ```powershell
   python scripts/generate_config.py
   ```
   The script automatically **blocks** any key that looks like a `service_role` or `sb_secret_` key.

### Supabase Storage Uploads (from `/admin/`)
Once signed in at `/admin/`:
- **Personal Info → Upload Photo** stores images under `portfolio-assets/profile/` (JPEG/PNG/WebP/GIF, max 5 MB).
- **Personal Info → Upload Resume PDF** stores PDFs under `portfolio-assets/resume/` (PDF, max 10 MB).
- **Projects → Add/Edit → Upload Image** stores images under `portfolio-assets/projects/` (JPEG/PNG/WebP/GIF, max 5 MB).
- Always click **Save Personal Info** / **Save Changes** after uploading to persist the generated public URL in PostgreSQL.

---

## 6. Run Locally & Verify

```powershell
python -m http.server 8000
```

- **Public Portfolio:** `http://localhost:8000/`
- **Protected Admin Dashboard:** `http://localhost:8000/admin/`

### Manual Verification Checklist (After Adding Live Credentials)
- [ ] **Connectivity:** Public site loads with no console errors and hydrates live Supabase rows.
- [ ] **Public Read Isolation:** Opening DevTools / querying `contact_messages` with the anon key returns **empty / 401/403 permission denied**.
- [ ] **Direct Write Block:** Attempting `supabase.from('projects').insert(...)` without signing in as admin fails with RLS violation.
- [ ] **Contact Form:** Submitting empty/invalid email shows validation error; valid submission returns HTTP `201` from `submit-contact` and appears inside `/admin → Contact Messages`.
- [ ] **Rate Limit:** Submitting 4 messages quickly from the same IP returns HTTP `429 Too Many Requests`.
- [ ] **Honeypot:** Sending a non-empty `website` field to `submit-contact` returns HTTP `400`.
- [ ] **Admin Auth & CRUD:** Sign in at `/admin/`, verify non-admin accounts are denied, then test creating/editing/deleting a Project, Skill, Education, Experience, Certification, and updating Personal Info.
- [ ] **Live Reflection:** Refresh `/` and confirm changes appear immediately.
