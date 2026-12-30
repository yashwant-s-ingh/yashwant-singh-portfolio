/* ==========================================================================
   YASHWANT SINGH PORTFOLIO — DYNAMIC SUPABASE HYDRATION
   ==========================================================================
   Preserves the exact existing UI, animations, SVG visuals, and responsive
   layouts while dynamically loading published records from Supabase when
   configured. Includes clean loading, error, and empty states.
   ========================================================================== */

(function () {
  'use strict';

  const db = window.PortfolioDB;
  if (!db) return;

  const esc = db.escapeHtml;
  const safeUrl = db.safeUrl;

  const CATEGORY_ICONS = {
    'Programming Languages': '<polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line>',
    'Core Computer Science': '<rect x="4" y="4" width="16" height="16" rx="2"></rect><rect x="9" y="9" width="6" height="6"></rect><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"></path>',
    'Data Science': '<circle cx="6" cy="18" r="2"></circle><circle cx="12" cy="10" r="2"></circle><circle cx="18" cy="14" r="2"></circle><circle cx="19" cy="6" r="2"></circle><path d="m7.5 16.5 3-5"></path><path d="m13.7 11.2 2.6 1.7"></path><path d="m18.3 12 .4-4"></path>',
    'Machine Learning': '<circle cx="5" cy="12" r="2"></circle><circle cx="12" cy="5" r="2"></circle><circle cx="12" cy="19" r="2"></circle><circle cx="19" cy="12" r="2"></circle><path d="M7 12h10"></path><path d="m6.5 10.5 4-4"></path><path d="m6.5 13.5 4 4"></path><path d="m13.5 6.5 4 4"></path><path d="m13.5 17.5 4-4"></path>',
    Databases: '<ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M3 5v14a9 3 0 0 0 18 0V5"></path><path d="M3 12a9 3 0 0 0 18 0"></path>',
    'Data Visualization': '<path d="M3 3v18h18"></path><rect x="7" y="13" width="3" height="5" rx="0.5"></rect><rect x="12" y="8" width="3" height="10" rx="0.5"></rect><rect x="17" y="11" width="3" height="7" rx="0.5"></rect>',
    Cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"></path>',
    'Development Tools': '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>',
  };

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
    document.title = `${fullName} — ${info.professional_title || 'Portfolio'}`;

    const nameParts = fullName.trim().split(/\s+/);
    const heroName = document.querySelector('.hero-name');
    if (heroName) {
      if (nameParts.length >= 2) {
        const first = esc(nameParts[0].toUpperCase());
        const rest = esc(nameParts.slice(1).join(' ').toUpperCase());
        heroName.innerHTML = `<span class="gradient-text">${first}</span><br /><span>${rest}</span>`;
      } else {
        heroName.innerHTML = `<span class="gradient-text">${esc(fullName.toUpperCase())}</span>`;
      }
    }

    const heroRole = document.querySelector('.hero-role');
    if (heroRole && info.professional_title) {
      const segments = info.professional_title.split('|').map((s) => s.trim()).filter(Boolean);
      heroRole.innerHTML = segments
        .map((seg, idx) =>
          idx === 0
            ? `<span>${esc(seg)}</span>`
            : `<span class="hero-role-sep" aria-hidden="true">|</span><span>${esc(seg)}</span>`
        )
        .join('');
    }

    const taglineEl = document.querySelector('.hero-tagline');
    if (taglineEl && info.tagline) {
      taglineEl.textContent = `“${info.tagline}”`;
    }

    // Sync Footer brand text & role line
    const footerRole = document.querySelector('.footer-brand p');
    if (footerRole && info.professional_title) {
      footerRole.textContent = info.professional_title;
    }
    const navBrandSpans = document.querySelectorAll('.brand span:last-child');
    navBrandSpans.forEach((span) => {
      if (span.textContent.trim().toUpperCase() === 'YASHWANT SINGH' || info.full_name) {
        span.textContent = fullName.toUpperCase();
      }
    });

    const summaryEl = document.querySelector('.about-summary');
    if (summaryEl && info.professional_summary) {
      summaryEl.textContent = `“${info.professional_summary}”`;
    }

    const introEl = document.querySelector('.about-intro');
    if (introEl && info.about_intro) {
      introEl.textContent = info.about_intro;
    }

    const photoEl = document.getElementById('profile-photo');
    const photoUrl = safeUrl(info.profile_image_url);
    if (photoEl && photoUrl) {
      photoEl.src = photoUrl;
      photoEl.alt = `${fullName} — Profile Photo`;
    }

    const resumeBtn = document.getElementById('download-resume-btn');
    const resumeUrl = safeUrl(info.resume_url);
    if (resumeBtn && resumeUrl) {
      resumeBtn.href = resumeUrl;
      resumeBtn.dataset.resumeUrl = resumeUrl;
    }

    // Update email, phone, GitHub, LinkedIn across Hero & Contact
    const ghUrl = safeUrl(info.github_url, { allowRelative: false });
    const liUrl = safeUrl(info.linkedin_url, { allowRelative: false });
    if (ghUrl) {
      document.querySelectorAll('a[href*="github.com/"]').forEach((a) => {
        a.href = ghUrl;
        const val = a.querySelector('.contact-value');
        if (val) val.textContent = ghUrl.replace(/^https?:\/\//, '');
      });
    }
    if (liUrl) {
      document.querySelectorAll('a[href*="linkedin.com/"]').forEach((a) => {
        a.href = liUrl;
        const val = a.querySelector('.contact-value');
        if (val) val.textContent = liUrl.replace(/^https?:\/\//, '');
      });
    }
    if (info.email) {
      document.querySelectorAll('a[href^="mailto:"]').forEach((a) => {
        a.href = `mailto:${info.email}`;
        const val = a.querySelector('.contact-value');
        if (val) val.textContent = info.email;
      });
      const emailCopy = document.querySelector('.copy-btn[data-copy*="@"]');
      if (emailCopy) emailCopy.setAttribute('data-copy', info.email);
      const footnote = document.querySelector('.form-footnote strong');
      if (footnote) footnote.textContent = info.email;
    }
    if (info.phone) {
      document.querySelectorAll('a[href^="tel:"]').forEach((a) => {
        a.href = `tel:${info.phone}`;
        const val = a.querySelector('.contact-value');
        if (val) val.textContent = info.phone;
      });
      const phoneCopy = document.querySelector('.contact-cards .copy-btn:not([data-copy*="@"])');
      if (phoneCopy) phoneCopy.setAttribute('data-copy', info.phone);
    }
  }

  function renderSkills(skills, categories) {
    const grid = document.querySelector('.skills-grid');
    if (!grid) return;

    if (!skills || skills.length === 0) {
      grid.innerHTML = `<div class="glass-card db-empty-state" style="grid-column: 1 / -1;">No technical skills published yet. Add skills from the admin dashboard.</div>`;
      return;
    }

    const catMeta = new Map((categories || []).map((c) => [c.name, c]));
    const grouped = new Map();
    skills.forEach((skill) => {
      const cat = skill.category || 'Other';
      if (!grouped.has(cat)) grouped.set(cat, []);
      grouped.get(cat).push(skill);
    });

    const sortedGroups = Array.from(grouped.entries()).sort((a, b) => {
      const orderA = catMeta.get(a[0])?.display_order ?? 99;
      const orderB = catMeta.get(b[0])?.display_order ?? 99;
      return orderA - orderB;
    });

    grid.innerHTML = sortedGroups
      .map(([catName, items], idx) => {
        const meta = catMeta.get(catName);
        const kicker = meta?.kicker || 'Skills';
        const iconPath =
          CATEGORY_ICONS[catName] ||
          '<circle cx="12" cy="12" r="9"></circle><path d="m9 12 2 2 4-4"></path>';
        const spanClass = items.length >= 3 ? ' skill-card--span-2' : '';
        const tagsHtml = items
          .map((item) => `<span class="skill-tag">${esc(item.skill_name)}</span>`)
          .join('');
        return `
          <article class="glass-card skill-card${spanClass} reveal is-visible" style="--delay: ${Math.min(idx * 45, 320)}ms;">
            <div class="skill-card-head">
              <div class="icon-box" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${iconPath}</svg>
              </div>
              <div>
                <span class="skill-card-kicker">${esc(kicker)}</span>
                <h3 class="skill-card-title">${esc(catName)}</h3>
              </div>
            </div>
            <div class="skill-tags">${tagsHtml}</div>
          </article>`;
      })
      .join('');
  }

  function renderProjectLinksHtml(project) {
    const gh = safeUrl(project.github_url, { allowRelative: false });
    const demo = safeUrl(project.live_demo_url, { allowRelative: false });
    if (!gh && !demo) return '';
    return `<div class="project-links">
      ${gh ? `<a href="${esc(gh)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-nav">View on GitHub</a>` : ''}
      ${demo ? `<a href="${esc(demo)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-nav">Live Demo</a>` : ''}
    </div>`;
  }

  function getProjectVisualSvg(project) {
    const imgUrl = safeUrl(project.project_image_url);
    if (imgUrl) {
      return `<img src="${esc(imgUrl)}" alt="${esc(project.project_name)}" style="width:100%;height:100%;max-height:160px;object-fit:cover;border-radius:10px;" loading="lazy" />`;
    }
    const lower = String(project.project_name || '').toLowerCase();
    if (lower.includes('power bi') || lower.includes('analytics')) {
      return `<svg viewBox="0 0 380 150" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="10" y="10" width="360" height="130" rx="12" fill="rgba(12,18,36,0.75)" stroke="rgba(148,163,184,0.16)" />
        <line x1="28" y1="42" x2="352" y2="42" stroke="rgba(148,163,184,0.08)" />
        <line x1="28" y1="74" x2="352" y2="74" stroke="rgba(148,163,184,0.08)" />
        <line x1="28" y1="106" x2="352" y2="106" stroke="rgba(148,163,184,0.08)" />
        <rect x="34" y="88" width="22" height="34" rx="5" fill="#8b5cf6" opacity="0.65" />
        <rect x="68" y="68" width="22" height="54" rx="5" fill="#6366f1" opacity="0.78" />
        <rect x="102" y="78" width="22" height="44" rx="5" fill="#3b82f6" opacity="0.7" />
        <rect x="136" y="48" width="22" height="74" rx="5" fill="#a78bfa" opacity="0.92" />
        <rect x="170" y="60" width="22" height="62" rx="5" fill="#38bdf8" opacity="0.82" />
        <path d="M214 102 L248 80 L282 86 L316 56 L348 44" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="348" cy="44" r="4" fill="#38bdf8" />
      </svg>`;
    }
    if (lower.includes('mongo') || lower.includes('database') || lower.includes('nosql')) {
      return `<svg viewBox="0 0 380 150" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M124 75 H176 M176 40 V110 M176 40 H208 M176 75 H208 M176 110 H208" stroke="#34d399" stroke-width="2" stroke-opacity="0.7" />
        <rect x="24" y="34" width="100" height="82" rx="14" fill="rgba(12,18,36,0.9)" stroke="rgba(52,211,153,0.42)" stroke-width="1.5" />
        <ellipse cx="74" cy="58" rx="22" ry="7" stroke="#34d399" stroke-width="1.8" />
        <path d="M52 58v16c0 4 10 7 22 7s22-3 22-7V58" stroke="#34d399" stroke-width="1.8" />
        <path d="M52 74v16c0 4 10 7 22 7s22-3 22-7V74" stroke="#38bdf8" stroke-width="1.8" />
        <rect x="208" y="22" width="148" height="32" rx="8" fill="rgba(12,18,36,0.88)" stroke="rgba(148,163,184,0.22)" />
        <circle cx="224" cy="38" r="4" fill="#34d399" />
        <rect x="208" y="59" width="148" height="32" rx="8" fill="rgba(12,18,36,0.88)" stroke="rgba(139,92,246,0.36)" />
        <circle cx="224" cy="75" r="4" fill="#38bdf8" />
        <rect x="208" y="96" width="148" height="32" rx="8" fill="rgba(12,18,36,0.88)" stroke="rgba(148,163,184,0.22)" />
        <circle cx="224" cy="112" r="4" fill="#a78bfa" />
      </svg>`;
    }
    return `<svg viewBox="0 0 380 150" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="18" width="340" height="114" rx="14" fill="rgba(12,18,36,0.85)" stroke="rgba(139,92,246,0.28)" />
      <circle cx="95" cy="75" r="28" stroke="#8b5cf6" stroke-width="2" stroke-dasharray="6 4" />
      <circle cx="95" cy="75" r="10" fill="#38bdf8" />
      <rect x="150" y="48" width="176" height="12" rx="6" fill="rgba(167,139,250,0.35)" />
      <rect x="150" y="72" width="138" height="10" rx="5" fill="rgba(148,163,184,0.28)" />
      <rect x="150" y="94" width="102" height="10" rx="5" fill="rgba(56,189,248,0.28)" />
    </svg>`;
  }

  function renderProjects(projects) {
    const stack = document.querySelector('.projects-stack');
    if (!stack) return;

    if (!projects || projects.length === 0) {
      stack.innerHTML = `<div class="glass-card db-empty-state">No projects published yet. Add projects from the admin dashboard.</div>`;
      return;
    }

    const featured = projects.filter((p) => p.featured);
    const secondary = projects.filter((p) => !p.featured);
    const existingSviPanel = document.querySelector('.svi-visual');
    const sviPanelHtml = existingSviPanel ? existingSviPanel.outerHTML : '';

    const featuredHtml = featured
      .map((proj, idx) => {
        const techs = (proj.technologies || []).map((t) => `<span class="tech-badge">${esc(t)}</span>`).join('');
        const bullets = (proj.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('');
        const isStressProject = String(proj.project_name || '').toLowerCase().includes('stress');
        const rightVisual =
          isStressProject && sviPanelHtml
            ? sviPanelHtml
            : `<div class="project-card-visual" style="min-height:240px;">${getProjectVisualSvg(proj)}</div>`;
        const disclaimerHtml = proj.disclaimer
          ? `<div class="project-disclaimer" role="note">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
              <span>${esc(proj.disclaimer)}</span>
            </div>`
          : '';
        return `
          <article class="glass-card project-featured reveal is-visible">
            <div class="project-featured-content">
              <div class="project-meta-top">
                <span class="project-index">Project ${String(idx + 1).padStart(2, '0')}</span>
                <span class="featured-badge">Featured</span>
              </div>
              <h3 class="project-title">${esc(proj.project_name)}</h3>
              <div class="project-tech">${techs}</div>
              <p class="project-desc">${esc(proj.description)}</p>
              ${bullets ? `<ul class="project-highlights">${bullets}</ul>` : ''}
              ${disclaimerHtml}
              ${renderProjectLinksHtml(proj)}
            </div>
            ${rightVisual}
          </article>`;
      })
      .join('');

    const secondaryHtml =
      secondary.length > 0
        ? `<div class="projects-secondary-grid">
            ${secondary
              .map((proj, idx) => {
                const num = featured.length + idx + 1;
                const techs = (proj.technologies || []).map((t) => `<span class="tech-badge">${esc(t)}</span>`).join('');
                const bullets = (proj.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('');
                return `
                  <article class="glass-card project-card reveal is-visible">
                    <div class="project-card-visual" aria-hidden="true">${getProjectVisualSvg(proj)}</div>
                    <div>
                      <div class="project-meta-top">
                        <span class="project-index">Project ${String(num).padStart(2, '0')}</span>
                      </div>
                      <h3 class="project-title">${esc(proj.project_name)}</h3>
                      <div class="project-tech">${techs}</div>
                      ${bullets ? `<ul class="project-highlights">${bullets}</ul>` : `<p class="project-desc">${esc(proj.description)}</p>`}
                      ${renderProjectLinksHtml(proj)}
                    </div>
                  </article>`;
              })
              .join('')}
          </div>`
        : '';

    stack.innerHTML = featuredHtml + secondaryHtml;
    if (typeof window.initSviPreview === 'function') {
      window.initSviPreview();
    }
  }

  function renderExperience(items) {
    const timeline = document.querySelector('.timeline');
    if (!timeline) return;

    if (!items || items.length === 0) {
      timeline.innerHTML = `<div class="glass-card db-empty-state">No experience records published yet.</div>`;
      return;
    }

    timeline.innerHTML = items
      .map((item) => {
        const range = item.start_date
          ? item.end_date && item.end_date !== item.start_date
            ? `${item.start_date} – ${item.end_date}`
            : item.start_date
          : '';
        const bullets =
          item.highlights && item.highlights.length > 0
            ? item.highlights.map((h) => `<li>${esc(h)}</li>`).join('')
            : item.description
            ? `<li>${esc(item.description)}</li>`
            : '';
        return `
          <article class="timeline-item reveal is-visible">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="glass-card timeline-card">
              <div class="timeline-top">
                <h3 class="timeline-role">${esc(item.organization)}</h3>
                ${range ? `<span class="timeline-year">${esc(range)}</span>` : ''}
              </div>
              <p class="timeline-org">${esc(item.position)}</p>
              ${bullets ? `<ul class="project-highlights">${bullets}</ul>` : ''}
            </div>
          </article>`;
      })
      .join('');
  }

  function renderCertifications(items) {
    const container = document.getElementById('certifications');
    if (!container) return;

    const header = container.querySelector('.section-header')?.outerHTML || '';
    if (!items || items.length === 0) {
      container.innerHTML = `${header}
        <article class="glass-card credential-card">
          <div class="credential-head">
            <div class="icon-box" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"></circle><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"></path></svg>
            </div>
            <span class="credential-status credential-status--pending">No Records Yet</span>
          </div>
          <div>
            <h3 class="credential-title">Verified Certifications Showcase</h3>
            <p class="credential-subtitle">No published certifications yet. Add verified credentials from <code>/admin</code>.</p>
          </div>
        </article>`;
      return;
    }

    const listHtml = items
      .map((cert) => {
        const link = safeUrl(cert.certificate_url, { allowRelative: false });
        const meta = cert.issue_date
          ? `${cert.issuing_organization} · ${cert.issue_date}`
          : cert.issuing_organization;
        const nameEl = link
          ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="cert-name" style="text-decoration:underline;text-underline-offset:3px;">${esc(cert.certification_name)}</a>`
          : `<span class="cert-name">${esc(cert.certification_name)}</span>`;
        return `
          <li class="cert-item">
            ${nameEl}
            <span class="cert-issuer">${esc(meta)}</span>
          </li>`;
      })
      .join('');

    container.innerHTML = `${header}
      <article class="glass-card credential-card">
        <div class="credential-head">
          <div class="icon-box" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"></circle><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"></path></svg>
          </div>
          <span class="credential-status">${items.length} Credential${items.length === 1 ? '' : 's'}</span>
        </div>
        <ul class="cert-list">${listHtml}</ul>
      </article>`;
  }

  function renderEducation(items) {
    const container = document.getElementById('education');
    if (!container) return;

    const header = container.querySelector('.section-header')?.outerHTML || '';
    if (!items || items.length === 0) {
      container.innerHTML = `${header}
        <article class="glass-card credential-card">
          <div class="db-empty-state">No education records published yet.</div>
        </article>`;
      return;
    }

    const cards = items
      .map((edu) => {
        const years = edu.end_year ? `${edu.start_year}–${edu.end_year}` : `${edu.start_year}–Present`;
        const score =
          edu.cgpa != null
            ? `CGPA: ${Number(edu.cgpa).toFixed(2)}/10`
            : edu.percentage != null
            ? `${Number(edu.percentage)}%`
            : '';
        const tags = (edu.coursework || [])
          .map((c) => `<span class="credential-tag">${esc(c)}</span>`)
          .join('');
        const degreeTitle = edu.specialization ? `${edu.degree} in ${edu.specialization}` : edu.degree;
        return `
          <article class="glass-card credential-card">
            <div class="credential-head">
              <div class="icon-box" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>
              </div>
              <span class="credential-status">${esc(years)}</span>
            </div>
            <div>
              <h3 class="credential-title">${esc(degreeTitle)}</h3>
              <p class="credential-subtitle">${esc(edu.institution)}${score ? ` • ${esc(score)}` : ''}</p>
            </div>
            ${tags ? `<div class="credential-tags">${tags}</div>` : ''}
          </article>`;
      })
      .join('');
    container.innerHTML = `${header}<div class="education-stack">${cards}</div>`;
  }

  async function syncFromSupabase() {
    if (!db.isConfigured()) {
      return; // Gracefully preserve existing static portfolio until credentials are configured
    }

    showStatus('Syncing live portfolio data...', 'loading');
    try {
      const data = await db.fetchAllPortfolioData();
      if (data.personalInfo) renderPersonalInfo(data.personalInfo);
      if (Array.isArray(data.skills)) renderSkills(data.skills, data.skillCategories);
      if (Array.isArray(data.projects)) renderProjects(data.projects);
      if (Array.isArray(data.experience)) renderExperience(data.experience);
      if (Array.isArray(data.certifications)) renderCertifications(data.certifications);
      if (Array.isArray(data.education)) renderEducation(data.education);
      hideStatus();
    } catch (error) {
      console.error('Supabase sync failed:', error);
      const bar = getStatusBar();
      bar.dataset.state = 'error';
      bar.innerHTML =
        'Unable to reach Supabase database. Showing cached view. ' +
        '<button type="button" id="db-retry-btn" style="text-decoration:underline;margin-left:6px;color:#fff;">Retry</button>';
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
