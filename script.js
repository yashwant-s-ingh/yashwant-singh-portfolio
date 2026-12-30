/* ==========================================================================
   YASHWANT SINGH — PORTFOLIO INTERACTIONS & CONFIGURATION
   ========================================================================== */

/**
 * Optional Project Links Config
 * Leave blank ('') until you have a real repository or live demo URL.
 * Buttons are only rendered when a non-empty URL is provided.
 */
const PROJECT_LINKS = {
  'project-01-links': {
    github: '',
    demo: '',
  },
  'project-02-links': {
    github: '',
    demo: '',
  },
  'project-03-links': {
    github: '',
    demo: '',
  },
};

const CONTACT_EMAIL = 'Yashwant.singh.btech@gmail.com';
const RESUME_PATH = 'assets/resume.pdf';

/* --------------------------------------------------------------------------
   Helpers: Toast Notifications
   -------------------------------------------------------------------------- */
const toastEl = document.getElementById('toast');
const toastMsgEl = document.getElementById('toast-message');
let toastTimer = null;

function showToast(message, duration = 3400) {
  if (!toastEl || !toastMsgEl) return;
  toastMsgEl.textContent = message;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove('show');
  }, duration);
}

/* --------------------------------------------------------------------------
   Footer Year
   -------------------------------------------------------------------------- */
const yearEl = document.getElementById('current-year');
if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}

/* --------------------------------------------------------------------------
   Profile Photo Fallback Handler
   Automatically displays assets/profile.jpg once uploaded; shows clean
   monogram slot without fabricating a person if the file is missing.
   -------------------------------------------------------------------------- */
const profilePhoto = document.getElementById('profile-photo');
const profileFallback = document.getElementById('profile-fallback');

if (profilePhoto && profileFallback) {
  const showFallback = () => {
    profilePhoto.style.display = 'none';
    profileFallback.hidden = false;
  };
  const showPhoto = () => {
    profilePhoto.style.display = 'block';
    profileFallback.hidden = true;
  };

  profilePhoto.addEventListener('error', showFallback);
  profilePhoto.addEventListener('load', () => {
    if (profilePhoto.naturalWidth > 0) showPhoto();
    else showFallback();
  });

  if (profilePhoto.complete) {
    if (profilePhoto.naturalWidth > 0) showPhoto();
    else showFallback();
  }
}

/* --------------------------------------------------------------------------
   Resume Download Verification
   Checks if assets/resume.pdf exists before triggering download on HTTP(S).
   -------------------------------------------------------------------------- */
const resumeBtn = document.getElementById('download-resume-btn');
if (resumeBtn) {
  resumeBtn.addEventListener('click', async (event) => {
    if (window.location.protocol === 'file:') {
      return;
    }

    event.preventDefault();
    try {
      const response = await fetch(RESUME_PATH, { method: 'HEAD' });
      if (response.ok) {
        const tempLink = document.createElement('a');
        tempLink.href = RESUME_PATH;
        tempLink.download = 'Yashwant_Singh_Resume.pdf';
        document.body.appendChild(tempLink);
        tempLink.click();
        tempLink.remove();
        showToast('Downloading Yashwant_Singh_Resume.pdf');
      } else {
        showToast('Resume file not added yet. Place your PDF at assets/resume.pdf.', 4500);
      }
    } catch {
      showToast('Resume file not added yet. Place your PDF at assets/resume.pdf.', 4500);
    }
  });
}

/* --------------------------------------------------------------------------
   Render Real Project Links Only When Configured
   -------------------------------------------------------------------------- */
function renderProjectLinks() {
  Object.entries(PROJECT_LINKS).forEach(([containerId, links]) => {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (links.github && links.github.trim()) {
      const gh = document.createElement('a');
      gh.href = links.github.trim();
      gh.target = '_blank';
      gh.rel = 'noopener noreferrer';
      gh.className = 'btn btn-secondary btn-nav';
      gh.textContent = 'View on GitHub';
      container.appendChild(gh);
    }

    if (links.demo && links.demo.trim()) {
      const demo = document.createElement('a');
      demo.href = links.demo.trim();
      demo.target = '_blank';
      demo.rel = 'noopener noreferrer';
      demo.className = 'btn btn-primary btn-nav';
      demo.textContent = 'Live Demo';
      container.appendChild(demo);
    }
  });
}
renderProjectLinks();

/* --------------------------------------------------------------------------
   Navbar Scroll State, Scroll Progress & Active Section Highlighting
   -------------------------------------------------------------------------- */
const navbar = document.getElementById('navbar');
const scrollProgress = document.getElementById('scroll-progress');
const navLinks = Array.from(document.querySelectorAll('.nav-link'));
const trackedSections = navLinks
  .map((link) => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);

function updateScrollUI() {
  const scrollY = window.scrollY;
  if (navbar) {
    navbar.classList.toggle('scrolled', scrollY > 24);
  }
  if (scrollProgress) {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (scrollY / maxScroll) * 100)) : 0;
    scrollProgress.style.width = `${pct}%`;
  }
}

window.addEventListener('scroll', updateScrollUI, { passive: true });
updateScrollUI();

if ('IntersectionObserver' in window && trackedSections.length > 0) {
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const targetHref = `#${entry.target.id}`;
        navLinks.forEach((link) => {
          link.classList.toggle('active', link.getAttribute('href') === targetHref);
        });
      });
    },
    {
      rootMargin: '-35% 0px -55% 0px',
      threshold: 0.01,
    }
  );
  trackedSections.forEach((section) => sectionObserver.observe(section));
}

/* --------------------------------------------------------------------------
   Mobile Navigation Drawer
   -------------------------------------------------------------------------- */
const navToggle = document.getElementById('nav-toggle');
const navMenu = document.getElementById('nav-menu');
const navBackdrop = document.getElementById('nav-backdrop');

function setNavOpen(isOpen) {
  if (!navToggle || !navMenu || !navBackdrop) return;
  navToggle.classList.toggle('active', isOpen);
  navToggle.setAttribute('aria-expanded', String(isOpen));
  navMenu.classList.toggle('open', isOpen);
  navBackdrop.classList.toggle('open', isOpen);
  document.body.classList.toggle('nav-open', isOpen);
}

if (navToggle) {
  navToggle.addEventListener('click', () => {
    const isOpen = navMenu?.classList.contains('open');
    setNavOpen(!isOpen);
  });
}

if (navBackdrop) {
  navBackdrop.addEventListener('click', () => setNavOpen(false));
}

document.querySelectorAll('.nav-menu a').forEach((link) => {
  link.addEventListener('click', () => setNavOpen(false));
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setNavOpen(false);
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 960) setNavOpen(false);
});

/* --------------------------------------------------------------------------
   Scroll Reveal Observer
   -------------------------------------------------------------------------- */
const revealEls = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && revealEls.length > 0) {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    {
      threshold: 0.12,
      rootMargin: '0px 0px -40px 0px',
    }
  );
  revealEls.forEach((el) => revealObserver.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add('is-visible'));
}

/* --------------------------------------------------------------------------
   Interactive SVI Risk Tier Preview (Project 01 Visual)
   -------------------------------------------------------------------------- */
const SVI_TIERS = {
  low: {
    label: 'Low Risk',
    width: '24%',
    color: 'linear-gradient(90deg, #10b981, #34d399)',
    description:
      'Baseline stress indicators detected in voice or text patterns; suitable for standard self-service digital support routing.',
  },
  moderate: {
    label: 'Moderate Risk',
    width: '50%',
    color: 'linear-gradient(90deg, #f59e0b, #fbbf24)',
    description:
      'Elevated distress markers identified across text or speech cues; flagged for guided grievance-support follow-up.',
  },
  high: {
    label: 'High Risk',
    width: '76%',
    color: 'linear-gradient(90deg, #fb7185, #f97316)',
    description:
      'Stronger stress and trauma-related patterns detected; prioritized for timely human review within support platforms.',
  },
  critical: {
    label: 'Critical Risk',
    width: '96%',
    color: 'linear-gradient(90deg, #ef4444, #dc2626)',
    description:
      'Severe distress indicators present in the conceptual screening flow; routed for immediate human escalation and assistance.',
  },
};

function initSviPreview() {
  const tierButtons = document.querySelectorAll('.tier-btn');
  const sviActiveLabel = document.getElementById('svi-active-label');
  const sviMeterFill = document.getElementById('svi-meter-fill');
  const sviTierDesc = document.getElementById('svi-tier-desc');

  tierButtons.forEach((button) => {
    if (button.dataset.bound === 'true') return;
    button.dataset.bound = 'true';
    button.addEventListener('click', () => {
      const key = button.getAttribute('data-tier');
      const info = SVI_TIERS[key];
      if (!info) return;

      tierButtons.forEach((btn) => {
        const isSelected = btn === button;
        btn.classList.toggle('active', isSelected);
        btn.setAttribute('aria-selected', String(isSelected));
      });

      if (sviActiveLabel) sviActiveLabel.textContent = info.label;
      if (sviMeterFill) {
        sviMeterFill.style.width = info.width;
        sviMeterFill.style.background = info.color;
      }
      if (sviTierDesc) sviTierDesc.textContent = info.description;
    });
  });
}
window.initSviPreview = initSviPreview;
initSviPreview();

/* --------------------------------------------------------------------------
   Copy to Clipboard Buttons
   -------------------------------------------------------------------------- */
document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const text = btn.getAttribute('data-copy');
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied: ${text}`);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      try {
        document.execCommand('copy');
        showToast(`Copied: ${text}`);
      } catch {
        showToast('Could not copy automatically.');
      }
      temp.remove();
    }
  });
});

/* --------------------------------------------------------------------------
   Contact Form -> Secure Supabase Edge Function Submission
   Validates inputs, blocks empty/invalid requests & honeypot spam, displays
   success ONLY after confirmed database insertion, and reports errors cleanly.
   -------------------------------------------------------------------------- */
const contactForm = document.getElementById('contact-form');
const contactSubmitBtn = document.getElementById('contact-submit-btn');
const contactFeedback = document.getElementById('contact-form-feedback');

function setFormFeedback(message, state = 'error') {
  if (!contactFeedback) return;
  contactFeedback.textContent = message;
  contactFeedback.dataset.state = state;
  contactFeedback.hidden = false;
}

if (contactForm) {
  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const db = window.PortfolioDB;
    const rawPayload = {
      sender_name: document.getElementById('sender-name')?.value || '',
      sender_email: document.getElementById('sender-email')?.value || '',
      subject: document.getElementById('sender-subject')?.value || '',
      message: document.getElementById('sender-message')?.value || '',
      website: document.getElementById('sender-website')?.value || '',
    };

    if (db) {
      const validation = db.validateContactInput(rawPayload);
      if (!validation.valid) {
        setFormFeedback(validation.error, 'error');
        showToast(validation.error);
        return;
      }
      if (!db.isConfigured()) {
        const msg =
          'Database is not connected yet. Add your Supabase URL and anon key to .env (see DATABASE_SETUP.md) to enable direct submissions.';
        setFormFeedback(msg, 'error');
        showToast('Supabase credentials not configured yet.');
        return;
      }
    }

    const originalLabel = contactSubmitBtn?.querySelector('span')?.textContent || 'Send Message';
    if (contactSubmitBtn) {
      contactSubmitBtn.disabled = true;
      const labelSpan = contactSubmitBtn.querySelector('span');
      if (labelSpan) labelSpan.textContent = 'Sending...';
    }
    if (contactFeedback) contactFeedback.hidden = true;

    try {
      const result = await db.submitContactMessage(rawPayload);
      contactForm.reset();
      const successMsg =
        result?.message || 'Message received and saved securely! Thank you for reaching out.';
      setFormFeedback(successMsg, 'success');
      showToast('Message saved successfully!');
    } catch (error) {
      const errMsg =
        error?.message || 'Unable to send your message right now. Please try again later.';
      setFormFeedback(errMsg, 'error');
      showToast(errMsg, 4500);
    } finally {
      if (contactSubmitBtn) {
        contactSubmitBtn.disabled = false;
        const labelSpan = contactSubmitBtn.querySelector('span');
        if (labelSpan) labelSpan.textContent = originalLabel;
      }
    }
  });
}

/* --------------------------------------------------------------------------
   Subtle Interactive Neural Constellation Canvas Background
   -------------------------------------------------------------------------- */
(function initNeuralCanvas() {
  const canvas = document.getElementById('neural-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let nodes = [];
  let pointer = { x: -9999, y: -9999 };
  let animId = null;

  const COLOR_PURPLE = '139, 92, 246';
  const COLOR_BLUE = '56, 189, 248';

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(68, Math.max(24, Math.floor((width * height) / 24000)));
    nodes = Array.from({ length: targetCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      r: Math.random() * 1.7 + 1.1,
      rgb: i % 2 === 0 ? COLOR_PURPLE : COLOR_BLUE,
    }));
  }

  function drawFrame() {
    ctx.clearRect(0, 0, width, height);
    const linkDist = 148;

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      if (!prefersReduced) {
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > width) a.vx *= -1;
        if (a.y < 0 || a.y > height) a.vy *= -1;
      }

      // Draw connections
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < linkDist) {
          const alpha = (1 - dist / linkDist) * 0.16;
          ctx.strokeStyle = `rgba(${a.rgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Subtle pointer glow line
      const pdx = a.x - pointer.x;
      const pdy = a.y - pointer.y;
      const pdist = Math.hypot(pdx, pdy);
      if (pdist < 170) {
        const palpha = (1 - pdist / 170) * 0.28;
        ctx.strokeStyle = `rgba(${COLOR_BLUE}, ${palpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(pointer.x, pointer.y);
        ctx.stroke();
      }

      // Draw node
      ctx.fillStyle = `rgba(${a.rgb}, 0.52)`;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!prefersReduced) {
      animId = window.requestAnimationFrame(drawFrame);
    }
  }

  window.addEventListener('resize', () => {
    resize();
    if (prefersReduced) drawFrame();
  });

  if (!prefersReduced) {
    window.addEventListener(
      'mousemove',
      (e) => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
      },
      { passive: true }
    );
    window.addEventListener('mouseleave', () => {
      pointer.x = -9999;
      pointer.y = -9999;
    });
  }

  resize();
  drawFrame();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && animId) {
      window.cancelAnimationFrame(animId);
      animId = null;
    } else if (!document.hidden && !prefersReduced && !animId) {
      animId = window.requestAnimationFrame(drawFrame);
    }
  });
})();
