/* ==========================================================================
   YASHWANT SINGH PORTFOLIO — REUSABLE SUPABASE DATABASE SERVICE
   ==========================================================================
   Exposes window.PortfolioDB for both the public site and /admin dashboard.
   Uses ONLY the public anon/publishable key; enforces RLS on every query.
   ========================================================================== */

(function () {
  'use strict';

  const EMAIL_REGEX = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

  function getConfig() {
    const cfg = window.__PORTFOLIO_CONFIG__ || {};
    const url = String(cfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const anonKey = String(cfg.SUPABASE_ANON_KEY || '').trim();
    const contactFunctionUrl = String(
      cfg.CONTACT_FUNCTION_URL || (url ? `${url}/functions/v1/submit-contact` : '')
    )
      .trim()
      .replace(/\/+$/, '');
    return { url, anonKey, contactFunctionUrl };
  }

  function isConfigured() {
    const { url, anonKey } = getConfig();
    if (!url || !anonKey) return false;
    if (url.includes('YOUR_PROJECT_REF') || anonKey.includes('YOUR_SUPABASE_ANON')) return false;
    if (!/^https?:\/\//i.test(url)) return false;
    return true;
  }

  let clientInstance = null;

  function getClient() {
    if (!isConfigured()) return null;
    if (clientInstance) return clientInstance;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      console.error('Supabase JS library failed to load.');
      return null;
    }
    const { url, anonKey } = getConfig();
    clientInstance = window.supabase.createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    return clientInstance;
  }

  /* ------------------------------------------------------------------------
     Security & Validation Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(value, { allowRelative = true } = {}) {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    if (allowRelative && (raw.startsWith('/') || raw.startsWith('./') || raw.startsWith('assets/') || raw.startsWith('../'))) {
      return raw;
    }
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch {
      return '';
    }
    return '';
  }

  function isValidEmail(email) {
    const val = String(email ?? '').trim();
    return val.length <= 254 && EMAIL_REGEX.test(val);
  }

  function validateContactInput({ sender_name, sender_email, subject, message, website }) {
    if (String(website || '').trim().length > 0) {
      return { valid: false, error: 'Spam check failed.' };
    }
    const name = String(sender_name || '').trim();
    const email = String(sender_email || '').trim().toLowerCase();
    const subj = String(subject || '').trim();
    const msg = String(message || '').trim();

    if (name.length < 2 || name.length > 120) {
      return { valid: false, error: 'Please enter your name (2–120 characters).' };
    }
    if (!isValidEmail(email)) {
      return { valid: false, error: 'Please enter a valid email address.' };
    }
    if (subj.length > 200) {
      return { valid: false, error: 'Subject must be 200 characters or fewer.' };
    }
    if (msg.length < 10 || msg.length > 4000) {
      return { valid: false, error: 'Message must be between 10 and 4,000 characters.' };
    }
    return {
      valid: true,
      data: { sender_name: name, sender_email: email, subject: subj, message: msg, website: '' },
    };
  }

  /* ------------------------------------------------------------------------
     Public Read Operations (RLS enforces published rows only)
     ------------------------------------------------------------------------ */
  function requireClient() {
    const client = getClient();
    if (!client) {
      throw new Error('Supabase is not configured. Add your URL and anon key to .env and run scripts/generate_config.py.');
    }
    return client;
  }

  async function fetchPersonalInfo(includeUnpublished = false) {
    const client = requireClient();
    let query = client.from('personal_info').select('*').order('created_at', { ascending: true }).limit(1);
    if (!includeUnpublished) query = query.eq('is_published', true);
    const { data, error } = await query;
    if (error) throw error;
    return data && data.length > 0 ? data[0] : null;
  }

  async function fetchEducation(includeUnpublished = false) {
    const client = requireClient();
    let query = client
      .from('education')
      .select('*')
      .order('display_order', { ascending: true })
      .order('start_year', { ascending: false });
    if (!includeUnpublished) query = query.eq('is_published', true);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function fetchSkillCategories() {
    const client = requireClient();
    const { data, error } = await client
      .from('skill_categories')
      .select('*')
      .order('display_order', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function fetchSkills(includeUnpublished = false) {
    const client = requireClient();
    let query = client
      .from('skills')
      .select('*')
      .order('display_order', { ascending: true })
      .order('skill_name', { ascending: true });
    if (!includeUnpublished) query = query.eq('is_published', true);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function fetchProjects(includeUnpublished = false) {
    const client = requireClient();
    let query = client
      .from('projects')
      .select('*')
      .order('featured', { ascending: false })
      .order('display_order', { ascending: true });
    if (!includeUnpublished) query = query.eq('is_published', true);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function fetchExperience(includeUnpublished = false) {
    const client = requireClient();
    let query = client
      .from('experience')
      .select('*')
      .order('display_order', { ascending: true })
      .order('start_date', { ascending: false });
    if (!includeUnpublished) query = query.eq('is_published', true);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function fetchCertifications(includeUnpublished = false) {
    const client = requireClient();
    let query = client
      .from('certifications')
      .select('*')
      .order('display_order', { ascending: true })
      .order('issue_date', { ascending: false });
    if (!includeUnpublished) query = query.eq('is_published', true);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function fetchAllPortfolioData() {
    const [personalInfo, education, skillCategories, skills, projects, experience, certifications] =
      await Promise.all([
        fetchPersonalInfo(),
        fetchEducation(),
        fetchSkillCategories().catch(() => []),
        fetchSkills(),
        fetchProjects(),
        fetchExperience(),
        fetchCertifications(),
      ]);
    return {
      personalInfo,
      education,
      skillCategories,
      skills,
      projects,
      experience,
      certifications,
    };
  }

  /* ------------------------------------------------------------------------
     Secure Contact Form Submission (via Edge Function w/ rate limiting)
     ------------------------------------------------------------------------ */
  const DUP_STORAGE_KEY = 'ys_portfolio_last_contact';
  const DUP_WINDOW_MS = 60 * 1000;

  function buildSubmissionSignature(data) {
    return `${data.sender_email}|${data.subject}|${data.message}`.toLowerCase();
  }

  function isClientDuplicate(data) {
    try {
      const raw = window.sessionStorage.getItem(DUP_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return (
        parsed.sig === buildSubmissionSignature(data) &&
        Date.now() - Number(parsed.at || 0) < DUP_WINDOW_MS
      );
    } catch {
      return false;
    }
  }

  function recordClientSubmission(data) {
    try {
      window.sessionStorage.setItem(
        DUP_STORAGE_KEY,
        JSON.stringify({ sig: buildSubmissionSignature(data), at: Date.now() })
      );
    } catch {
      /* ignore storage errors */
    }
  }

  async function submitContactMessage(rawInput) {
    if (!isConfigured()) {
      throw new Error('Database not configured yet. Please configure Supabase credentials to submit messages.');
    }
    const validation = validateContactInput(rawInput);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    if (isClientDuplicate(validation.data)) {
      throw new Error('You just submitted this exact message. Please wait a minute before sending again.');
    }

    const { contactFunctionUrl, anonKey } = getConfig();
    const response = await fetch(contactFunctionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify(validation.data),
    });

    let body = {};
    try {
      body = await response.json();
    } catch {
      body = {};
    }

    if (!response.ok) {
      const msg = body.error || `Submission failed (HTTP ${response.status}).`;
      throw new Error(msg);
    }

    recordClientSubmission(validation.data);
    return body;
  }

  /* ------------------------------------------------------------------------
     Supabase Storage Asset Upload (Admin-only via RLS)
     ------------------------------------------------------------------------ */
  const STORAGE_BUCKET = 'portfolio-assets';
  const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const RESUME_TYPES = ['application/pdf'];

  async function uploadAsset(folder, file) {
    const client = requireClient();
    if (!file) throw new Error('Please choose a file to upload.');

    const allowedFolders = ['profile', 'resume', 'projects'];
    if (!allowedFolders.includes(folder)) throw new Error('Invalid upload destination.');

    const isResume = folder === 'resume';
    const allowedTypes = isResume ? RESUME_TYPES : IMAGE_TYPES;
    const maxBytes = isResume ? 10 * 1024 * 1024 : 5 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
      throw new Error(
        isResume
          ? 'Resume must be a PDF file (.pdf).'
          : 'Image must be JPEG, PNG, WebP, or GIF.'
      );
    }
    if (file.size > maxBytes) {
      throw new Error(`File is too large. Max size is ${isResume ? '10 MB' : '5 MB'}.`);
    }

    const rawExt = (file.name.split('.').pop() || (isResume ? 'pdf' : 'jpg'))
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const safeExt = rawExt || (isResume ? 'pdf' : 'jpg');
    const objectPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

    const { error: uploadErr } = await client.storage
      .from(STORAGE_BUCKET)
      .upload(objectPath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type,
      });
    if (uploadErr) throw uploadErr;

    const { data: pubData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(objectPath);
    if (!pubData?.publicUrl) {
      throw new Error('Uploaded, but could not generate public URL.');
    }
    return { path: objectPath, publicUrl: pubData.publicUrl };
  }

  /* ------------------------------------------------------------------------
     Admin Authentication & Authorization
     ------------------------------------------------------------------------ */
  async function getSession() {
    const client = requireClient();
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return data.session;
  }

  async function verifyIsAdmin() {
    const client = requireClient();
    const { data: sessionData } = await client.auth.getSession();
    if (!sessionData?.session?.user) return false;

    const { data: isAdminFlag, error: rpcErr } = await client.rpc('is_admin');
    if (!rpcErr && typeof isAdminFlag === 'boolean') {
      return isAdminFlag;
    }

    const { data: row, error: selErr } = await client
      .from('admin_users')
      .select('user_id')
      .eq('user_id', sessionData.session.user.id)
      .maybeSingle();
    if (selErr) return false;
    return Boolean(row);
  }

  async function signInAdmin(email, password) {
    const client = requireClient();
    if (!isValidEmail(email)) {
      throw new Error('Please enter a valid administrator email.');
    }
    if (!password || String(password).length < 6) {
      throw new Error('Please enter your password.');
    }

    const { data, error } = await client.auth.signInWithPassword({
      email: String(email).trim(),
      password: String(password),
    });
    if (error) throw error;

    const allowed = await verifyIsAdmin();
    if (!allowed) {
      await client.auth.signOut();
      throw new Error('Access denied: This account is not registered in public.admin_users.');
    }
    return data;
  }

  async function signOut() {
    const client = getClient();
    if (!client) return;
    await client.auth.signOut();
  }

  /* ------------------------------------------------------------------------
     Admin CRUD Helpers (protected server-side by RLS is_admin())
     ------------------------------------------------------------------------ */
  async function upsertPersonalInfo(payload) {
    const client = requireClient();
    if (payload.id) {
      const { id, ...fields } = payload;
      const { data, error } = await client
        .from('personal_info')
        .update(fields)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    const { data, error } = await client
      .from('personal_info')
      .insert({ ...payload, is_primary: true })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function saveRecord(table, payload) {
    const client = requireClient();
    const allowedTables = ['projects', 'skills', 'education', 'experience', 'certifications'];
    if (!allowedTables.includes(table)) throw new Error('Invalid table name.');

    const clean = { ...payload };
    const id = clean.id;
    delete clean.id;
    delete clean.created_at;
    delete clean.updated_at;

    if (id) {
      const { data, error } = await client.from(table).update(clean).eq('id', id).select().single();
      if (error) throw error;
      return data;
    }
    const { data, error } = await client.from(table).insert(clean).select().single();
    if (error) throw error;
    return data;
  }

  async function deleteRecord(table, id) {
    const client = requireClient();
    const allowedTables = ['projects', 'skills', 'education', 'experience', 'certifications', 'contact_messages'];
    if (!allowedTables.includes(table)) throw new Error('Invalid table name.');
    const { error } = await client.from(table).delete().eq('id', id);
    if (error) throw error;
    return true;
  }

  async function fetchContactMessages(statusFilter = 'all') {
    const client = requireClient();
    let query = client
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false });
    if (statusFilter && statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function updateMessageStatus(id, status) {
    const client = requireClient();
    const allowed = ['new', 'read', 'replied', 'archived'];
    if (!allowed.includes(status)) throw new Error('Invalid message status.');
    const { data, error } = await client
      .from('contact_messages')
      .update({ status })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function testConnection() {
    if (!isConfigured()) {
      return { connected: false, reason: 'unconfigured' };
    }
    try {
      const client = requireClient();
      const { error } = await client.from('personal_info').select('id').limit(1);
      if (error) return { connected: false, reason: error.message };
      return { connected: true };
    } catch (err) {
      return { connected: false, reason: err.message || 'Unknown error' };
    }
  }

  window.PortfolioDB = {
    getConfig,
    isConfigured,
    getClient,
    escapeHtml,
    safeUrl,
    isValidEmail,
    validateContactInput,
    testConnection,
    // Public reads
    fetchPersonalInfo,
    fetchEducation,
    fetchSkillCategories,
    fetchSkills,
    fetchProjects,
    fetchExperience,
    fetchCertifications,
    fetchAllPortfolioData,
    // Contact
    submitContactMessage,
    // Auth
    getSession,
    verifyIsAdmin,
    signInAdmin,
    signOut,
    // Admin CRUD & Storage
    upsertPersonalInfo,
    saveRecord,
    deleteRecord,
    fetchContactMessages,
    updateMessageStatus,
    uploadAsset,
  };
})();
