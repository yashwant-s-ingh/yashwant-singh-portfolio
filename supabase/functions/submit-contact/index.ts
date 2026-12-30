// ============================================================================
// Supabase Edge Function: submit-contact
// ============================================================================
// Validates contact form submissions server-side, blocks spam bots via a
// hidden honeypot field, applies privacy-preserving SHA-256 rate limiting via
// public.contact_rate_limits, and inserts into public.contact_messages using
// the server-side SUPABASE_SERVICE_ROLE_KEY (never exposed to the frontend).
//
// Deploy:
//   supabase functions deploy submit-contact --no-verify-jwt
//
// Optional Secrets:
//   supabase secrets set ALLOWED_ORIGIN="https://your-portfolio-domain.com"
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const MAX_PER_IP_15M = 3;
const MAX_PER_EMAIL_1H = 3;
const EMAIL_REGEX = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

function getCorsHeaders(req: Request): Record<string, string> {
  const configuredOrigin = Deno.env.get('ALLOWED_ORIGIN') || '*';
  const requestOrigin = req.headers.get('origin') || '';
  const allowOrigin =
    configuredOrigin === '*'
      ? '*'
      : configuredOrigin
          .split(',')
          .map((s) => s.trim())
          .includes(requestOrigin)
      ? requestOrigin
      : configuredOrigin.split(',')[0].trim();

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      ...extraHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getClientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  return 'unknown';
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY secret.');
    return jsonResponse({ error: 'Contact service is not configured.' }, 500, corsHeaders);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
  }

  // Honeypot spam protection: real users never fill this hidden input
  const honeypot = String(payload.website ?? '').trim();
  if (honeypot.length > 0) {
    return jsonResponse({ error: 'Spam check failed.' }, 400, corsHeaders);
  }

  const senderName = String(payload.sender_name ?? '').trim();
  const senderEmail = String(payload.sender_email ?? '').trim().toLowerCase();
  const subject = String(payload.subject ?? '').trim();
  const message = String(payload.message ?? '').trim();

  // Strict server-side validation
  if (senderName.length < 2 || senderName.length > 120) {
    return jsonResponse({ error: 'Please enter a valid name (2–120 characters).' }, 400, corsHeaders);
  }
  if (!EMAIL_REGEX.test(senderEmail) || senderEmail.length > 254) {
    return jsonResponse({ error: 'Please enter a valid email address.' }, 400, corsHeaders);
  }
  if (subject.length > 200) {
    return jsonResponse({ error: 'Subject must be 200 characters or fewer.' }, 400, corsHeaders);
  }
  if (message.length < 10 || message.length > 4000) {
    return jsonResponse({ error: 'Message must be between 10 and 4,000 characters.' }, 400, corsHeaders);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Hash IP & email so raw IP addresses are never stored
  const salt = Deno.env.get('RATE_LIMIT_SALT') || 'yashwant-portfolio-contact-v1';
  const ipHash = await sha256Hex(`${salt}:ip:${getClientIp(req)}`);
  const emailHash = await sha256Hex(`${salt}:email:${senderEmail}`);

  const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  // Check per-IP rate limit (15 min window)
  const { count: ipCount, error: ipErr } = await supabase
    .from('contact_rate_limits')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ipHash)
    .gte('created_at', fifteenMinAgo);

  if (ipErr) {
    console.error('Rate limit IP check error:', ipErr.message);
    return jsonResponse({ error: 'Could not verify submission rate limit.' }, 500, corsHeaders);
  }
  if ((ipCount ?? 0) >= MAX_PER_IP_15M) {
    return jsonResponse(
      { error: 'Too many messages sent recently. Please wait 15 minutes and try again.' },
      429,
      corsHeaders,
      { 'Retry-After': '900' }
    );
  }

  // Check per-email rate limit (1 hour window)
  const { count: emailCount, error: emailErr } = await supabase
    .from('contact_rate_limits')
    .select('id', { count: 'exact', head: true })
    .eq('email_hash', emailHash)
    .gte('created_at', oneHourAgo);

  if (emailErr) {
    console.error('Rate limit email check error:', emailErr.message);
    return jsonResponse({ error: 'Could not verify submission rate limit.' }, 500, corsHeaders);
  }
  if ((emailCount ?? 0) >= MAX_PER_EMAIL_1H) {
    return jsonResponse(
      { error: 'Message limit reached for this email address. Please try again later.' },
      429,
      corsHeaders,
      { 'Retry-After': '3600' }
    );
  }

  // Prevent duplicate identical submissions from the same email within 5 minutes
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const { data: dupRows, error: dupErr } = await supabase
    .from('contact_messages')
    .select('id')
    .eq('sender_email', senderEmail)
    .eq('message', message)
    .gte('created_at', fiveMinAgo)
    .limit(1);

  if (dupErr) {
    console.error('Duplicate check error:', dupErr.message);
    return jsonResponse({ error: 'Could not verify submission.' }, 500, corsHeaders);
  }
  if (dupRows && dupRows.length > 0) {
    return jsonResponse(
      { error: 'This exact message was already received recently. Please avoid duplicate submissions.' },
      409,
      corsHeaders
    );
  }

  // Insert validated contact message
  const { data: inserted, error: insertErr } = await supabase
    .from('contact_messages')
    .insert({
      sender_name: senderName,
      sender_email: senderEmail,
      subject,
      message,
      status: 'new',
    })
    .select('id, created_at')
    .single();

  if (insertErr) {
    console.error('Contact insert error:', insertErr.message);
    return jsonResponse({ error: 'Failed to save your message. Please try again.' }, 500, corsHeaders);
  }

  // Record rate-limit hit (best effort; non-blocking after insert succeeds)
  await supabase.from('contact_rate_limits').insert({ ip_hash: ipHash, email_hash: emailHash });

  // Opportunistic cleanup of stale rate-limit records older than 24 hours
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await supabase.from('contact_rate_limits').delete().lt('created_at', dayAgo);

  return jsonResponse(
    {
      ok: true,
      id: inserted.id,
      created_at: inserted.created_at,
      message: 'Your message has been sent successfully. Thank you for reaching out!',
    },
    201,
    corsHeaders
  );
});
