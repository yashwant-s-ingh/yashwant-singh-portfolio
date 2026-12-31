/* ==========================================================================
   YASHWANT SINGH PORTFOLIO — DYNAMIC SUPABASE HYDRATION
   ==========================================================================
   Syncs published Supabase records into the Twilight/Daylight glassmorphic
   layout when credentials are configured in js/env-config.js.
   ========================================================================== */

(function () {
  'use strict';

  const db = window.PortfolioDB;
  if (!db) return;

  const esc = db.escapeHtml;
  const safeUrl = db.safeUrl;

  function getStatusBar() {
    let bar = document.getElementById('db-status-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'db-status-bar';
      bar.className = 'db-status-bar';
      bar.setAttribute('role', 'status');
      bar.setAttribute('aria-live', 'polite');
      bar.hidden = true;
      document.body.appendChild(bar);
    }
    return bar;
  }

  function showStatus(text, type = 'loading') {
    const bar = getStatusBar();
    bar.dataset.state = type;
    bar.textContent = text;
    bar.hidden = false;
  }

  function hideStatus() {
    const bar = document.getElementById('db-status-bar');
    if (bar) bar.hidden = true;
  }

  function renderPersonalInfo(info) {
    if (!info) return;
    const fullName = info.full_name || 'Yashwant Singh';
    const firstName = fullName.trim().split(/\s+/)[0] || fullName;
    document.title = `${fullName} — ${info.professional_title || 'Portfolio'}`;

    const brandName = document.getElementById('brand-name-text');
    if (brandName) brandName.textContent = fullName;
    const footerName = document.getElementById('footer-name');
    if (footerName) footerName.textContent = fullName;

    const heroHeading = document.getElementById('hero-name-heading');
    if (heroHeading) {
      heroHeading.innerHTML = `Hi, I'm <span class="pastel-gradient-text hero-title-accent">${esc(firstName)}</span>`;
    }

    const heroRole = document.getElementById('hero-role-text');
    if (heroRole && info.professional_title) heroRole.textContent = info.professional_title;

    const heroTagline = document.getElementById('hero-tagline-text');
    if (heroTagline && info.tagline) heroTagline.textContent = info.tagline;

    const summaryEl = document.getElementById('about-summary-text');
    if (summaryEl && info.professional_summary) summaryEl.textContent = info.professional_summary;

    const introEl = document.getElementById('about-intro-text');
    if (introEl && info.about_intro) introEl.textContent = info.about_intro;

    const photoUrl = safeUrl(info.profile_image_url);
    if (photoUrl) {
      const p1 = document.getElementById('profile-photo');
      const p2 = document.getElementById('id-photo');
      if (p1) p1.src = photoUrl;
      if (p2) p2.src = photoUrl;
    }

    const resumeUrl = safeUrl(info.resume_url);
    const resumeBtn = document.getElementById('download-resume-btn');
    if (resumeBtn && resumeUrl) {
      resumeBtn.href = resumeUrl;
      resumeBtn.dataset.resumeUrl = resumeUrl;
    }

    if (info.email) {
      document.querySelectorAll('a[href^="mailto:"]').forEach((a) => { a.href = `mailto:${info.email}`; });
      const ev = document.getElementById('contact-email-val');
      if (ev) ev.textContent = info.email;
      const fe = document.getElementById('footnote-email');
      if (fe) fe.textContent = info.email;
      const ec = document.querySelector('[data-copy*="@"]');
      if (ec) ec.setAttribute('data-copy', info.email);
    }

    if (info.phone) {
      document.querySelectorAll('a[href^="tel:"]').forEach((a) => { a.href = `tel:${info.phone}`; });
      const pv = document.getElementById('contact-phone-val');
      if (pv) pv.textContent = info.phone;
      const pc = document.querySelector('.contact-links-col [data-copy]:not([data-copy*="@"])');
      if (pc) pc.setAttribute('data-copy', info.phone);
    }
  }

  function renderCertifications(items) {
    const grid = document.getElementById('certs-grid');
    if (!grid || !items || items.length === 0) return;

    const pillClasses = ['pill--sky', 'pill--iris', 'pill--lilac', 'pill--peach', 'pill--sage'];
    grid.innerHTML = items.map((cert, idx) => {
      const pill = pillClasses[idx % pillClasses.length];
      const link = safeUrl(cert.certificate_url, { allowRelative: false });
      const titleHtml = link
        ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" style="text-decoration: underline; text-underline-offset: 3px;">${esc(cert.certification_name)}</a>`
        : esc(cert.certification_name);
      return `
        <article class="powder-card cert-card reveal is-visible">
          <div class="cert-card-head">
            <span class="cert-issuer-pill ${pill}">${esc(cert.issuing_organization)}</span>
            <span class="font-mono" style="font-size: 0.6rem; color: var(--text-muted);">${String(idx + 1).padStart(2, '0')}</span>
          </div>
          <h3 class="cert-title">${titleHtml}</h3>
        </article>`;
    }).join('');
  }

  function renderProjects(projects) {
    const stage = document.getElementById('deck-stage');
    if (!stage || !projects || projects.length === 0) return;

    stage.innerHTML = projects.map((proj, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const techs = (proj.technologies || []).map((t) => `<span class="chip-neutral deck-tag">${esc(t)}</span>`).join('');
      const bullets = (proj.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('');
      const gh = safeUrl(proj.github_url, { allowRelative: false });
      const demo = safeUrl(proj.live_demo_url, { allowRelative: false });
      const imgUrl = safeUrl(proj.project_image_url);
      const visual = imgUrl
        ? `<img src="${esc(imgUrl)}" alt="${esc(proj.project_name)}" style="width:100%;height:100%;object-fit:cover;" loading="lazy" />`
        : `<div class="font-display" style="font-size:4rem;font-weight:800;color:rgba(92,225,230,0.22);">${num}</div>`;
      return `
        <article class="powder-card-strong card-grid-bg deck-card ${idx === 0 ? 'is-active' : ''}" data-index="${idx}">
          <div class="deck-card-grid">
            <div class="deck-visual">
              <div class="deck-badges">
                <span class="deck-badge deck-badge--code">${num}</span>
                <span class="deck-badge deck-badge--tag">${proj.featured ? 'Featured' : 'Project'}</span>
              </div>
              ${visual}
            </div>
            <div class="deck-content">
              <div>
                <div class="deck-meta-row">
                  <span class="deck-status">${proj.featured ? 'Featured Concept' : 'Project Build'}</span>
                  <span class="deck-year">#${num}</span>
                </div>
                <h3 class="deck-title">${esc(proj.project_name)}</h3>
                <p class="deck-desc">${esc(proj.description)}</p>
                ${bullets ? `<ul class="deck-bullets">${bullets}</ul>` : ''}
                ${proj.disclaimer ? `<div class="deck-note"><span>${esc(proj.disclaimer)}</span></div>` : ''}
              </div>
              <div class="deck-footer-row">
                <div class="deck-tags">${techs}</div>
                <div style="display:flex;gap:0.4rem;">
                  ${gh ? `<a href="${esc(gh)}" target="_blank" rel="noopener noreferrer" class="btn-glass btn-xs">GitHub</a>` : ''}
                  ${demo ? `<a href="${esc(demo)}" target="_blank" rel="noopener noreferrer" class="btn-primary btn-xs">Demo</a>` : ''}
                </div>
              </div>
            </div>
          </div>
        </article>`;
    }).join('');

    if (typeof window.initProjectDeck === 'function') window.initProjectDeck();
  }

  async function syncFromSupabase() {
    if (!db.isConfigured()) return;
    showStatus('Syncing live portfolio data...', 'loading');
    try {
      const data = await db.fetchAllPortfolioData();
      if (data.personalInfo) renderPersonalInfo(data.personalInfo);
      if (Array.isArray(data.projects)) renderProjects(data.projects);
      if (Array.isArray(data.certifications)) renderCertifications(data.certifications);
      hideStatus();
    } catch (error) {
      console.error('Supabase sync failed:', error);
      const bar = getStatusBar();
      bar.dataset.state = 'error';
      bar.innerHTML = 'Unable to reach Supabase database. Showing cached view. <button type="button" id="db-retry-btn" style="text-decoration:underline;margin-left:6px;color:#fff;">Retry</button>';
      bar.hidden = false;
      document.getElementById('db-retry-btn')?.addEventListener('click', () => syncFromSupabase());
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncFromSupabase);
  } else {
    syncFromSupabase();
  }
})();
