/* ==========================================================================
   YASHWANT SINGH — GLASSMORPHIC 3D PORTFOLIO INTERACTIONS
   ========================================================================== */

(function () {
  'use strict';

  const RESUME_PATH = 'assets/resume.pdf';
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     1. Toast Helper & Footer Year
     ------------------------------------------------------------------------ */
  const toastEl = document.getElementById('toast');
  const toastMsgEl = document.getElementById('toast-message');
  let toastTimer = null;

  function showToast(message, duration = 3200) {
    if (!toastEl || !toastMsgEl) return;
    toastMsgEl.textContent = message;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), duration);
  }
  window.showToast = showToast;

  const yearEl = document.getElementById('current-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ------------------------------------------------------------------------
     2. Subtle Web Audio UI Sound Effects (OFF by default)
     ------------------------------------------------------------------------ */
  let sfxEnabled = false;
  let audioCtx = null;
  const sfxToggle = document.getElementById('sfx-toggle');
  const sfxIconOff = document.getElementById('sfx-icon-off');
  const sfxIconOn = document.getElementById('sfx-icon-on');

  function playTick(freq = 640, dur = 0.045, vol = 0.03) {
    if (!sfxEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.35, audioCtx.currentTime + dur);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch {
      /* ignore audio errors */
    }
  }

  if (sfxToggle) {
    sfxToggle.addEventListener('click', () => {
      sfxEnabled = !sfxEnabled;
      sfxToggle.setAttribute('aria-pressed', String(sfxEnabled));
      sfxToggle.classList.toggle('is-active', sfxEnabled);
      if (sfxIconOff) sfxIconOff.style.display = sfxEnabled ? 'none' : 'block';
      if (sfxIconOn) sfxIconOn.style.display = sfxEnabled ? 'block' : 'none';
      if (sfxEnabled) {
        playTick(540, 0.06, 0.04);
        showToast('UI sound effects enabled');
      } else {
        showToast('UI sound effects muted');
      }
    });
  }

  /* ------------------------------------------------------------------------
     2b. Ambient Background Music Synthesizer (Original, OFF by default)
     Calm minimal synth pad + soft piano tones via Web Audio API.
     Never autoplays; starts only on explicit visitor interaction.
     ------------------------------------------------------------------------ */
  (function initAmbientMusic() {
    const musicBtn = document.getElementById('music-toggle');
    if (!musicBtn) return;

    const CHORDS = [
      { pad: [130.81, 196.0, 246.94, 293.66], keys: [392.0, 587.33, 659.25, 493.88] }, // Cmaj9
      { pad: [110.0, 164.81, 196.0, 261.63], keys: [329.63, 493.88, 523.25, 392.0] }, // Am9
      { pad: [87.31, 130.81, 164.81, 220.0], keys: [261.63, 392.0, 440.0, 659.25] },  // Fmaj9
      { pad: [98.0, 146.83, 164.81, 220.0], keys: [293.66, 440.0, 523.25, 329.63] },  // G6sus4
    ];
    const CHORD_DURATION_MS = 6500;
    const TARGET_GAIN = 0.095;

    let ctx = null;
    let masterGain = null;
    let dryBus = null;
    let wetBus = null;
    let isPlaying = false;
    let chordIdx = 0;
    let loopTimer = null;
    let noteTimers = [];
    let stopTimer = null;

    function createReverbBuffer(context, seconds = 2.6, decay = 2.8) {
      const rate = context.sampleRate;
      const length = Math.floor(rate * seconds);
      const buffer = context.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const env = Math.pow(1 - i / length, decay);
          data[i] = (Math.random() * 2 - 1) * env * 0.45;
        }
      }
      return buffer;
    }

    function ensureAudioGraph() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!ctx) {
        ctx = new AC();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        masterGain.connect(ctx.destination);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(720, ctx.currentTime);
        filter.Q.setValueAtTime(0.65, ctx.currentTime);
        filter.connect(masterGain);

        dryBus = ctx.createGain();
        dryBus.gain.setValueAtTime(0.68, ctx.currentTime);
        dryBus.connect(filter);

        wetBus = ctx.createGain();
        wetBus.gain.setValueAtTime(0.38, ctx.currentTime);
        const convolver = ctx.createConvolver();
        convolver.buffer = createReverbBuffer(ctx);
        wetBus.connect(convolver);
        convolver.connect(filter);
      }
      return true;
    }

    function playPadChord(freqs, durationSec) {
      if (!ctx || !isPlaying) return;
      const now = ctx.currentTime;
      const chordGain = ctx.createGain();
      chordGain.gain.setValueAtTime(0.0001, now);
      chordGain.gain.exponentialRampToValueAtTime(0.14 / freqs.length, now + 2.0);
      chordGain.gain.setValueAtTime(0.14 / freqs.length, now + durationSec - 2.2);
      chordGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.8);
      chordGain.connect(dryBus);
      chordGain.connect(wetBus);

      freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime((i % 2 === 0 ? -4 : 4), now);
        osc.connect(chordGain);
        osc.start(now);
        osc.stop(now + durationSec + 0.9);
      });
    }

    function playSoftKey(freq) {
      if (!ctx || !isPlaying) return;
      const now = ctx.currentTime;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.065, now + 0.055);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);
      env.connect(dryBus);
      env.connect(wetBus);

      const fundamental = ctx.createOscillator();
      fundamental.type = 'sine';
      fundamental.frequency.setValueAtTime(freq, now);
      fundamental.connect(env);
      fundamental.start(now);
      fundamental.stop(now + 3.7);

      const harmonic = ctx.createOscillator();
      const harmGain = ctx.createGain();
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 2, now);
      harmGain.gain.setValueAtTime(0.12, now);
      harmonic.connect(harmGain);
      harmGain.connect(env);
      harmonic.start(now);
      harmonic.stop(now + 3.7);
    }

    function clearScheduled() {
      if (loopTimer) {
        window.clearInterval(loopTimer);
        loopTimer = null;
      }
      noteTimers.forEach((id) => window.clearTimeout(id));
      noteTimers = [];
    }

    function scheduleBar() {
      if (!isPlaying) return;
      const chord = CHORDS[chordIdx % CHORDS.length];
      chordIdx += 1;
      playPadChord(chord.pad, CHORD_DURATION_MS / 1000);

      noteTimers.forEach((id) => window.clearTimeout(id));
      noteTimers = [];
      const offsets = [650, 2250, 3950, 5200];
      chord.keys.forEach((freq, i) => {
        const id = window.setTimeout(() => playSoftKey(freq), offsets[i] + Math.round(Math.random() * 140));
        noteTimers.push(id);
      });
    }

    function updateButton() {
      musicBtn.classList.toggle('is-active', isPlaying);
      musicBtn.setAttribute('aria-pressed', String(isPlaying));
      const label = isPlaying ? 'Pause ambient background music' : 'Play ambient background music';
      musicBtn.setAttribute('aria-label', label);
      musicBtn.setAttribute('title', label);
    }

    async function startMusic() {
      if (!ensureAudioGraph()) {
        showToast('Background music is not supported in this browser.', 4000);
        return;
      }
      try {
        if (stopTimer) {
          window.clearTimeout(stopTimer);
          stopTimer = null;
        }
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        isPlaying = true;
        updateButton();
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.exponentialRampToValueAtTime(TARGET_GAIN, now + 1.6);

        clearScheduled();
        scheduleBar();
        loopTimer = window.setInterval(scheduleBar, CHORD_DURATION_MS);
        showToast('Ambient music playing');
      } catch {
        isPlaying = false;
        updateButton();
        showToast('Could not start background music. Tap again to retry.', 4000);
      }
    }

    function pauseMusic(silent = false) {
      isPlaying = false;
      clearScheduled();
      updateButton();
      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        stopTimer = window.setTimeout(() => {
          if (!isPlaying && ctx && ctx.state === 'running') {
            ctx.suspend().catch(() => {});
          }
        }, 620);
      }
      if (!silent) showToast('Ambient music paused');
    }

    musicBtn.addEventListener('click', () => {
      if (isPlaying) pauseMusic();
      else startMusic();
    });

    window.addEventListener('pagehide', () => {
      if (isPlaying) pauseMusic(true);
    });
  })();

  /* ------------------------------------------------------------------------
     3. Theme Toggle (Twilight Dark / Daylight Light)
     ------------------------------------------------------------------------ */
  const root = document.documentElement;
  const themeToggle = document.getElementById('theme-toggle');
  const sunIcon = document.getElementById('theme-icon-sun');
  const moonIcon = document.getElementById('theme-icon-moon');
  const themeMeta = document.getElementById('theme-color-meta');
  let currentMood = 'twilight';

  function applyTheme(mood, persist = true) {
    currentMood = mood === 'daylight' ? 'daylight' : 'twilight';
    root.setAttribute('data-light-mood', currentMood);
    if (sunIcon) sunIcon.style.display = currentMood === 'twilight' ? 'block' : 'none';
    if (moonIcon) moonIcon.style.display = currentMood === 'daylight' ? 'block' : 'none';
    if (themeMeta) themeMeta.setAttribute('content', currentMood === 'twilight' ? '#05060c' : '#eef1f8');
    if (persist) {
      try { window.localStorage.setItem('ys-light-mood', currentMood); } catch { /* ignore */ }
    }
  }

  try {
    const saved = window.localStorage.getItem('ys-light-mood');
    if (saved === 'daylight' || saved === 'twilight') applyTheme(saved, false);
  } catch {
    applyTheme('twilight', false);
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = currentMood === 'twilight' ? 'daylight' : 'twilight';
      applyTheme(next);
      playTick(next === 'daylight' ? 760 : 480, 0.06, 0.035);
      showToast(next === 'daylight' ? 'Daylight mode active' : 'Twilight mode active');
    });
  }

  /* ------------------------------------------------------------------------
     4. Profile Photo Fallback & Resume Check
     ------------------------------------------------------------------------ */
  const profilePhoto = document.getElementById('profile-photo');
  const profileFallback = document.getElementById('profile-fallback');
  if (profilePhoto && profileFallback) {
    let retried = false;
    profilePhoto.addEventListener('error', () => {
      if (!retried && window.location.protocol !== 'file:') {
        retried = true;
        profilePhoto.src = '/assets/profile.jpg?v=2';
        return;
      }
      profilePhoto.hidden = true;
      profileFallback.hidden = false;
    });
    profilePhoto.addEventListener('load', () => {
      if (profilePhoto.naturalWidth > 0) {
        profilePhoto.hidden = false;
        profileFallback.hidden = true;
      }
    });
  }

  const resumeBtn = document.getElementById('download-resume-btn');
  if (resumeBtn) {
    resumeBtn.addEventListener('click', async (event) => {
      if (window.location.protocol === 'file:') return;
      event.preventDefault();
      const targetUrl = resumeBtn.dataset.resumeUrl || RESUME_PATH;
      try {
        const res = await fetch(targetUrl, { method: 'HEAD' });
        if (res.ok) {
          const a = document.createElement('a');
          a.href = targetUrl;
          a.download = 'Yashwant_Singh_Resume.pdf';
          document.body.appendChild(a);
          a.click();
          a.remove();
          showToast('Downloading Yashwant_Singh_Resume.pdf');
        } else {
          showToast('Resume file not added yet. Place your PDF at assets/resume.pdf.', 4200);
        }
      } catch {
        showToast('Resume file not added yet. Place your PDF at assets/resume.pdf.', 4200);
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. Pointer Tilt Tracking (Gyro Sheen & Hero Orb Parallax)
     ------------------------------------------------------------------------ */
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  const heroVisual = document.getElementById('hero-visual');
  const idCardBtn = document.getElementById('id-card-btn');
  let idFlipped = false;

  function updateIdCardTransform() {
    if (!idCardBtn) return;
    const ry = (idFlipped ? 180 : 0) + tilt.x * 13;
    const rx = -tilt.y * 9;
    idCardBtn.style.transform = `rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`;
  }

  if (!prefersReducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      tilt.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      tilt.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  if (idCardBtn) {
    const flipIdCard = () => {
      idFlipped = !idFlipped;
      updateIdCardTransform();
      playTick(idFlipped ? 720 : 520, 0.055, 0.03);
    };
    idCardBtn.addEventListener('click', flipIdCard);
    idCardBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        flipIdCard();
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Scroll Progress, Active Navigation & Mobile Drawer
     ------------------------------------------------------------------------ */
  let scrollProgress = 0;
  const progressBar = document.getElementById('scroll-progress-bar');
  const navLinks = Array.from(document.querySelectorAll('.nav-pill-link'));
  const dockItems = Array.from(document.querySelectorAll('.dock-item[data-section]'));
  const drawerLinks = Array.from(document.querySelectorAll('.mobile-drawer-link'));
  const trackedIds = ['hero', 'about', 'skills', 'projects', 'cluster', 'ai-arch', 'automation', 'certifications', 'contact'];

  function updateScrollState() {
    const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    scrollProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    if (progressBar) progressBar.style.width = `${(scrollProgress * 100).toFixed(2)}%`;

    const checkY = window.scrollY + window.innerHeight * 0.38;
    let activeId = 'hero';
    for (const id of trackedIds) {
      const el = document.getElementById(id);
      if (el && el.offsetTop <= checkY) activeId = id;
    }

    navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${activeId}`));
    drawerLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${activeId}`));
    dockItems.forEach((a) => {
      const sec = a.dataset.section;
      const match = sec === activeId || (sec === 'ai-arch' && activeId === 'cluster');
      a.classList.toggle('active', match);
    });
  }

  window.addEventListener('scroll', updateScrollState, { passive: true });
  window.addEventListener('resize', updateScrollState);
  updateScrollState();

  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const menuOpenIcon = document.getElementById('menu-icon-open');
  const menuCloseIcon = document.getElementById('menu-icon-close');

  function setDrawer(open) {
    if (!mobileDrawer || !mobileMenuBtn) return;
    mobileDrawer.classList.toggle('open', open);
    mobileDrawer.setAttribute('aria-hidden', String(!open));
    mobileMenuBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('nav-open', open);
    if (menuOpenIcon) menuOpenIcon.style.display = open ? 'none' : 'block';
    if (menuCloseIcon) menuCloseIcon.style.display = open ? 'block' : 'none';
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      setDrawer(!mobileDrawer?.classList.contains('open'));
      playTick(600, 0.04, 0.025);
    });
  }
  drawerLinks.forEach((a) => a.addEventListener('click', () => setDrawer(false)));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setDrawer(false); });

  /* ------------------------------------------------------------------------
     7. Scroll Reveal Observer
     ------------------------------------------------------------------------ */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length > 0) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.04, rootMargin: '0px 0px -20px 0px' });
    revealEls.forEach((el) => obs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* ------------------------------------------------------------------------
     8. Ambient 3D Spiral Galaxy Particle Canvas (Zero External Dependencies)
     ------------------------------------------------------------------------ */
  (function initGalaxy() {
    const canvas = document.getElementById('galaxy-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let stars = [];
    let dust = [];

    const PALETTE_DARK = ['#8B7CFF', '#5CE1E6', '#FF8FA3', '#FFFFFF', '#C4D1FF'];
    const PALETTE_LIGHT = ['#5C54F0', '#0E9EB0', '#C04A64', '#434EE8', '#6B72A8'];

    function seedParticles() {
      const mobile = w < 768;
      const count = mobile ? 700 : 1400;
      const arms = 3;
      stars = Array.from({ length: count }, (_, i) => {
        const radius = Math.pow(Math.random(), 0.72) * 14.5 + 0.6;
        const branch = (i % arms) * ((Math.PI * 2) / arms);
        const spin = radius * 0.42;
        const spread = (Math.random() - 0.5) * (0.48 + radius * 0.14);
        const angle = branch + spin + spread;
        return {
          x: Math.cos(angle) * radius,
          y: (Math.random() - 0.5) * (1.25 + radius * 0.08),
          z: Math.sin(angle) * radius,
          size: Math.random() * 1.45 + 0.7,
          colorIdx: i % 5 === 0 ? 3 : i % 3 === 0 ? 1 : i % 7 === 0 ? 2 : 0,
        };
      });

      const dustCount = mobile ? 140 : 280;
      dust = Array.from({ length: dustCount }, () => ({
        x: (Math.random() - 0.5) * 32,
        y: (Math.random() - 0.5) * 24,
        z: -6 - Math.random() * 18,
        size: Math.random() * 1.15 + 0.5,
      }));
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
    }

    resize();
    window.addEventListener('resize', resize);

    let start = performance.now();
    function render(now) {
      if (!document.hidden) {
        // Smooth global tilt & apply parallax
        tilt.x += (tilt.tx - tilt.x) * 0.055;
        tilt.y += (tilt.ty - tilt.y) * 0.055;
        root.style.setProperty('--tilt-x', tilt.x.toFixed(3));
        root.style.setProperty('--tilt-y', tilt.y.toFixed(3));

        if (heroVisual && !prefersReducedMotion) {
          heroVisual.style.transform = `translate3d(${(tilt.x * 11).toFixed(1)}px, ${(tilt.y * 8).toFixed(1)}px, 0)`;
        }
        updateIdCardTransform();

        const t = (now - start) * 0.001;
        const rotY = (prefersReducedMotion ? 0 : t * 0.032) + scrollProgress * 0.9;
        const rotX = 0.44 + tilt.y * 0.06;
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        const cosX = Math.cos(rotX);
        const sinX = Math.sin(rotX);
        const fov = w < 768 ? 420 : 580;
        const camZ = w < 768 ? 16 : 13.5;
        const camY = 1.6 - scrollProgress * 1.4;
        const cx = w * 0.5;
        const cy = h * 0.52;

        ctx.clearRect(0, 0, w, h);
        const isDark = currentMood === 'twilight';
        const palette = isDark ? PALETTE_DARK : PALETTE_LIGHT;

        // Background dust field
        ctx.fillStyle = isDark ? 'rgba(220, 228, 255, 0.36)' : 'rgba(92, 84, 240, 0.14)';
        for (let i = 0; i < dust.length; i++) {
          const d = dust[i];
          const dr = t * 0.008;
          const x = d.x * Math.cos(dr) - d.z * Math.sin(dr);
          const z = d.x * Math.sin(dr) + d.z * Math.cos(dr) + 22;
          if (z <= 1) continue;
          const s = fov / z;
          const px = cx + x * s;
          const py = cy + d.y * s;
          if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
          ctx.beginPath();
          ctx.arc(px, py, d.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Swirling spiral galaxy
        const baseAlpha = isDark ? 0.68 : 0.28;
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          const rx = st.x * cosY - st.z * sinY;
          const rz1 = st.x * sinY + st.z * cosY;
          const ry = st.y * cosX - rz1 * sinX;
          const rz = st.y * sinX + rz1 * cosX;

          const dz = rz + camZ;
          if (dz <= 0.8) continue;
          const scale = fov / dz;
          const sx = cx + (rx + tilt.x * 0.8) * scale;
          const sy = cy + (ry - camY * 0.3) * scale;
          if (sx < -8 || sx > w + 8 || sy < -8 || sy > h + 8) continue;

          const depthAlpha = Math.max(0.08, Math.min(1, (22 - dz) / 18)) * baseAlpha;
          const radius = Math.max(0.6, st.size * (scale / 48));
          ctx.globalAlpha = depthAlpha;
          ctx.fillStyle = palette[st.colorIdx];
          ctx.beginPath();
          ctx.arc(sx, sy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (!prefersReducedMotion) requestAnimationFrame(render);
    }

    render(performance.now());
  })();

  /* ------------------------------------------------------------------------
     9. Skills 3D Flip Cards & Category Filters
     ------------------------------------------------------------------------ */
  function bindFlipCards() {
    document.querySelectorAll('.flip-card-wrap').forEach((wrap) => {
      if (wrap.dataset.bound === 'true') return;
      wrap.dataset.bound = 'true';
      const inner = wrap.querySelector('.flip-card-inner');
      const spotlight = wrap.querySelector('.flip-spotlight');
      if (!inner) return;

      const toggleFlip = () => {
        inner.classList.toggle('is-flipped');
        playTick(inner.classList.contains('is-flipped') ? 700 : 500, 0.05, 0.03);
      };

      inner.addEventListener('click', toggleFlip);
      inner.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleFlip();
        }
      });

      wrap.addEventListener('pointermove', (e) => {
        if (prefersReducedMotion || !spotlight) return;
        const rect = wrap.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * 100;
        const py = ((e.clientY - rect.top) / rect.height) * 100;
        spotlight.style.background = `radial-gradient(300px circle at ${px}% ${py}%, rgba(92,225,230,0.22), transparent 60%)`;
      }, { passive: true });
    });
  }
  window.bindFlipCards = bindFlipCards;
  bindFlipCards();

  document.querySelectorAll('#skill-filters [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      document.querySelectorAll('#skill-filters [data-filter]').forEach((b) => {
        const active = b === btn;
        b.className = active ? 'btn-ink btn-xs' : 'btn-glass btn-xs';
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('#skills-flip-grid .flip-card-wrap').forEach((card) => {
        const show = filter === 'all' || card.dataset.category === filter;
        card.classList.toggle('is-hidden', !show);
      });
      playTick(620, 0.04, 0.025);
    });
  });

  /* ------------------------------------------------------------------------
     10. Stacked Project Deck (Swipe / Drag / Click)
     ------------------------------------------------------------------------ */
  function initProjectDeck() {
    const stage = document.getElementById('deck-stage');
    if (!stage) return;
    const cards = Array.from(stage.querySelectorAll('.deck-card'));
    const curEl = document.getElementById('deck-current');
    const totEl = document.getElementById('deck-total');
    const prevBtn = document.getElementById('deck-prev');
    const nextBtn = document.getElementById('deck-next');

    const total = cards.length;
    if (total === 0) return;
    if (totEl) totEl.textContent = `/ ${String(total).padStart(2, '0')}`;

    let activeIdx = 0;
    let dragStartY = null;
    let dragOffset = 0;

    function layout() {
      cards.forEach((card, idx) => {
        const pos = (idx - activeIdx + total) % total;
        const depth = Math.min(pos, 3);
        const isFront = pos === 0;
        const y = isFront ? dragOffset : depth * -20;
        const scale = 1 - depth * 0.048;
        const opacity = depth === 0 ? 1 : Math.max(0.42, 1 - depth * 0.24);
        const rotX = isFront && dragStartY !== null ? dragOffset * -0.04 : 0;

        card.classList.toggle('is-active', isFront);
        card.classList.toggle('is-dragging', isFront && dragStartY !== null);
        card.style.zIndex = String(total - depth);
        card.style.opacity = String(opacity);
        card.style.transform = `translate3d(0, ${y}px, 0) scale(${scale}) perspective(900px) rotateX(${rotX}deg)`;
      });
      if (curEl) curEl.textContent = String(activeIdx + 1).padStart(2, '0');
    }

    function next() {
      activeIdx = (activeIdx + 1) % total;
      dragOffset = 0;
      layout();
      playTick(680, 0.05, 0.03);
    }

    function prev() {
      activeIdx = (activeIdx - 1 + total) % total;
      dragOffset = 0;
      layout();
      playTick(520, 0.05, 0.03);
    }

    if (nextBtn) nextBtn.onclick = next;
    if (prevBtn) prevBtn.onclick = prev;

    cards.forEach((card, idx) => {
      card.addEventListener('pointerdown', (e) => {
        if (idx !== activeIdx || e.target.closest('a, button')) return;
        dragStartY = e.clientY;
        card.setPointerCapture(e.pointerId);
        layout();
      });

      card.addEventListener('pointermove', (e) => {
        if (dragStartY === null || idx !== activeIdx) return;
        const dy = e.clientY - dragStartY;
        dragOffset = Math.max(-160, Math.min(120, dy * 0.72));
        layout();
      });

      const endDrag = () => {
        if (dragStartY === null) return;
        const finalOffset = dragOffset;
        dragStartY = null;
        dragOffset = 0;
        if (finalOffset <= -48) next();
        else if (finalOffset >= 48) prev();
        else layout();
      };

      card.addEventListener('pointerup', endDrag);
      card.addEventListener('pointercancel', endDrag);

      card.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        if (idx !== activeIdx) {
          activeIdx = idx;
          layout();
          playTick(640, 0.045, 0.03);
        }
      });
    });

    layout();
  }
  window.initProjectDeck = initProjectDeck;
  initProjectDeck();

  /* ------------------------------------------------------------------------
     11. Connected Tech Cluster (Interactive 3D-Projected Node Graph)
     ------------------------------------------------------------------------ */
  (function initCluster() {
    const canvas = document.getElementById('cluster-canvas');
    const viewport = document.getElementById('cluster-viewport');
    if (!canvas || !viewport) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const nodes = [
      { id: 'python', label: 'Python', cat: 'ai', color: '#5ce1e6', x: 0, y: 0.1, z: 0.6, desc: 'Primary language for data analysis, Scikit-learn modeling, NLP preprocessing, and scripting end-to-end ML pipelines.', links: ['numpy', 'pandas', 'sklearn', 'nlp', 'jupyter'] },
      { id: 'numpy', label: 'NumPy', cat: 'ai', color: '#8b7cff', x: -2.2, y: -1.1, z: 1.1, desc: 'Fast numerical computing, vectorized array transforms, and mathematical foundations for ML models.', links: ['python', 'pandas', 'sklearn'] },
      { id: 'pandas', label: 'Pandas', cat: 'data', color: '#6fc4a6', x: 2.1, y: -1.0, z: 1.0, desc: 'DataFrame wrangling, cleaning missing values, aggregation, and preparing real-world datasets for BI and ML.', links: ['python', 'numpy', 'matplotlib', 'seaborn', 'powerbi', 'sql'] },
      { id: 'matplotlib', label: 'Matplotlib', cat: 'data', color: '#a799ff', x: 2.8, y: 0.7, z: -0.5, desc: 'Core Python plotting library for diagnostic curves, distributions, and exploratory visual storytelling.', links: ['pandas', 'seaborn', 'jupyter'] },
      { id: 'seaborn', label: 'Seaborn', cat: 'data', color: '#5ce1e6', x: 1.9, y: 1.9, z: 0.4, desc: 'Statistical visualization built on Matplotlib for correlation heatmaps, trends, and category comparisons.', links: ['pandas', 'matplotlib', 'powerbi'] },
      { id: 'sklearn', label: 'Scikit-learn', cat: 'ai', color: '#ff8fa3', x: -2.3, y: 1.1, z: 0.7, desc: 'Supervised and unsupervised ML workflows including preprocessing, training, evaluation, and classification.', links: ['python', 'numpy', 'nlp', 'jupyter'] },
      { id: 'nlp', label: 'NLP / Speech', cat: 'ai', color: '#ff8fa3', x: -1.1, y: 2.1, z: -0.8, desc: 'Text & speech distress pattern concepts behind the AI-Based Real-Time Stress & Trauma Assessment (SVI).', links: ['python', 'sklearn', 'jupyter'] },
      { id: 'sql', label: 'SQL', cat: 'data', color: '#5ce1e6', x: 0.5, y: -2.1, z: -0.7, desc: 'Relational querying, joins, aggregations, and schema design across analytical workloads.', links: ['mysql', 'pandas', 'powerbi'] },
      { id: 'mysql', label: 'MySQL', cat: 'data', color: '#8b7cff', x: -1.3, y: -2.2, z: -1.2, desc: 'Structured relational database management for storing normalized application and analytics tables.', links: ['sql', 'mongodb'] },
      { id: 'mongodb', label: 'MongoDB', cat: 'data', color: '#6fc4a6', x: -2.8, y: -0.4, z: -1.2, desc: 'NoSQL document database used for flexible storage, collection queries, and hands-on data handling.', links: ['mysql', 'gcp', 'python'] },
      { id: 'powerbi', label: 'Power BI', cat: 'data', color: '#ffd7a8', x: 2.9, y: -0.2, z: 1.2, desc: 'Interactive business intelligence dashboards and visual reports turning cleaned datasets into decisions.', links: ['pandas', 'sql', 'seaborn'] },
      { id: 'gcp', label: 'Google Cloud', cat: 'cloud', color: '#5ce1e6', x: -0.2, y: -1.2, z: 2.2, desc: 'Hands-on cloud labs and services completed through Google Cloud Arcade & Facilitator Program (2026).', links: ['github', 'mongodb', 'jupyter'] },
      { id: 'github', label: 'GitHub', cat: 'cloud', color: '#cdd2ea', x: -0.7, y: 0.5, z: -2.4, desc: 'Version control, repository management, and project collaboration workflow.', links: ['python', 'jupyter', 'gcp'] },
      { id: 'jupyter', label: 'Jupyter / Colab', cat: 'cloud', color: '#a799ff', x: 1.1, y: 1.5, z: 1.9, desc: 'Interactive notebooks for iterative experimentation, visualization, and reproducible ML workflows.', links: ['python', 'matplotlib', 'sklearn', 'gcp', 'github'] },
    ];

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    let selectedId = 'python';
    let filterCat = 'all';
    let rotY = 0.35;
    let rotX = -0.18;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let dragDist = 0;
    let projected = [];
    let w = 640;
    let h = 400;

    const catLabel = document.getElementById('cluster-cat-label');
    const titleEl = document.getElementById('cluster-node-title');
    const descEl = document.getElementById('cluster-node-desc');
    const linksEl = document.getElementById('cluster-links-list');
    const quickEl = document.getElementById('cluster-quick-list');

    function updateInspector() {
      const node = nodeMap.get(selectedId) || nodes[0];
      if (catLabel) {
        catLabel.textContent = node.cat === 'ai' ? 'AI & Machine Learning' : node.cat === 'data' ? 'Data, DB & BI' : 'Cloud & Dev Tools';
      }
      if (titleEl) titleEl.textContent = node.label;
      if (descEl) descEl.textContent = node.desc;
      if (linksEl) {
        linksEl.innerHTML = '';
        node.links.forEach((lid) => {
          const target = nodeMap.get(lid);
          if (!target) return;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'chip-neutral btn-xs';
          b.style.borderRadius = '9999px';
          b.style.fontFamily = "'JetBrains Mono', monospace";
          b.textContent = target.label;
          b.addEventListener('click', () => {
            selectedId = target.id;
            updateInspector();
            playTick(660, 0.04, 0.025);
          });
          linksEl.appendChild(b);
        });
      }
      if (quickEl) {
        quickEl.innerHTML = '';
        ['python', 'sklearn', 'powerbi', 'mongodb', 'gcp', 'sql'].forEach((qid) => {
          const n = nodeMap.get(qid);
          if (!n) return;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = qid === selectedId ? 'btn-ink btn-xs' : 'chip-neutral btn-xs';
          b.style.borderRadius = '9999px';
          b.style.fontFamily = "'JetBrains Mono', monospace";
          b.textContent = n.label;
          b.addEventListener('click', () => {
            selectedId = qid;
            updateInspector();
            playTick(620, 0.04, 0.025);
          });
          quickEl.appendChild(b);
        });
      }
    }

    document.querySelectorAll('#cluster-filters [data-cluster]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterCat = btn.dataset.cluster;
        document.querySelectorAll('#cluster-filters [data-cluster]').forEach((b) => {
          b.className = b === btn ? 'btn-ink btn-xs' : 'btn-glass btn-xs';
        });
        playTick(600, 0.04, 0.025);
      });
    });

    function resize() {
      const rect = viewport.getBoundingClientRect();
      w = Math.max(rect.width, 300);
      h = Math.max(rect.height, 300);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', resize);

    viewport.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      dragDist = 0;
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      dragDist += Math.abs(dx) + Math.abs(dy);
      rotY += dx * 0.008;
      rotX = Math.max(-0.9, Math.min(0.9, rotX + dy * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    });

    window.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      if (dragDist < 8) {
        const rect = viewport.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        let hit = null;
        let bestD = 36;
        projected.forEach((p) => {
          const d = Math.hypot(p.sx - mx, p.sy - my);
          if (d < bestD) { bestD = d; hit = p.node; }
        });
        if (hit) {
          selectedId = hit.id;
          updateInspector();
          playTick(720, 0.05, 0.03);
        }
      }
    });

    function draw() {
      if (!dragging && !prefersReducedMotion) rotY += 0.0032;
      ctx.clearRect(0, 0, w, h);

      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const fov = Math.min(w, h) * 0.92;
      const selected = nodeMap.get(selectedId) || nodes[0];
      const activeSet = new Set([selected.id, ...selected.links]);

      projected = nodes.map((node) => {
        const x1 = node.x * cosY - node.z * sinY;
        const z1 = node.x * sinY + node.z * cosY;
        const y2 = node.y * cosX - z1 * sinX;
        const z2 = node.y * sinX + z1 * cosX;
        const dist = z2 + 6.4;
        const s = fov / dist;
        return {
          node,
          sx: w * 0.5 + x1 * s * 0.88,
          sy: h * 0.5 + y2 * s * 0.88,
          z: z2,
          scale: s / 85,
        };
      });

      const pMap = new Map(projected.map((p) => [p.node.id, p]));
      const isDark = currentMood === 'twilight';

      // Draw edges
      nodes.forEach((n) => {
        const p1 = pMap.get(n.id);
        n.links.forEach((lid) => {
          if (n.id > lid) return;
          const p2 = pMap.get(lid);
          if (!p1 || !p2) return;
          const highlighted = (n.id === selectedId || lid === selectedId);
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.strokeStyle = highlighted
            ? '#5ce1e6'
            : isDark ? 'rgba(180,194,255,0.14)' : 'rgba(78,88,160,0.18)';
          ctx.lineWidth = highlighted ? 2 : 1;
          ctx.stroke();
        });
      });

      // Draw nodes sorted back-to-front with collision-aware pill labels
      const sorted = [...projected].sort((a, b) => b.z - a.z);
      const placedRects = [];
      const overlaps = (r) => placedRects.some((o) =>
        !(r.x + r.w < o.x - 4 || r.x > o.x + o.w + 4 || r.y + r.h < o.y - 3 || r.y > o.y + o.h + 3)
      );

      // Draw all circles first
      sorted.forEach((p) => {
        const { node, sx, sy, scale } = p;
        const isSel = node.id === selectedId;
        const isLit = activeSet.has(node.id);
        const catMatch = filterCat === 'all' || node.cat === filterCat;
        ctx.globalAlpha = !catMatch ? 0.18 : isLit ? 1 : 0.45;
        if (isSel) {
          ctx.beginPath();
          ctx.arc(sx, sy, 22 * scale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(92,225,230,0.22)';
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(sx, sy, (isSel ? 9 : 6.2) * scale, 0, Math.PI * 2);
        ctx.fillStyle = node.color;
        ctx.fill();
      });

      // Draw labels with priority: selected -> linked neighbors -> rest (skipping collisions)
      const labelOrder = [...projected].sort((a, b) => {
        const pa = a.node.id === selectedId ? 0 : activeSet.has(a.node.id) ? 1 : 2;
        const pb = b.node.id === selectedId ? 0 : activeSet.has(b.node.id) ? 1 : 2;
        return pa !== pb ? pa - pb : a.z - b.z;
      });

      labelOrder.forEach((p) => {
        const { node, sx, sy, scale } = p;
        const isSel = node.id === selectedId;
        const isLit = activeSet.has(node.id);
        const catMatch = filterCat === 'all' || node.cat === filterCat;
        if (!catMatch && !isSel) return;

        const fs = Math.round(10.5 * Math.max(0.86, Math.min(1.08, scale)));
        ctx.font = `600 ${fs}px "Space Grotesk", sans-serif`;
        const tw = ctx.measureText(node.label).width;
        const pw = tw + 14;
        const ph = 20;
        const lx = Math.max(8, Math.min(w - pw - 8, sx - pw / 2));
        const ly = Math.max(8, Math.min(h - ph - 26, sy + 11 * scale));
        const rect = { x: lx, y: ly, w: pw, h: ph };

        if (!isSel && overlaps(rect)) return;
        placedRects.push(rect);

        ctx.globalAlpha = isSel ? 1 : isLit ? 0.94 : 0.65;
        ctx.fillStyle = isDark ? 'rgba(7, 10, 20, 0.86)' : 'rgba(255, 255, 255, 0.92)';
        ctx.strokeStyle = isSel ? '#5ce1e6' : isDark ? 'rgba(255,255,255,0.16)' : 'rgba(78,88,160,0.22)';
        ctx.lineWidth = isSel ? 1.6 : 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(lx, ly, pw, ph, 10);
        else ctx.rect(lx, ly, pw, ph);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isDark ? '#f6f7ff' : '#0f1224';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.label, lx + pw / 2, ly + ph / 2);
      });

      ctx.globalAlpha = 1;
      if (!prefersReducedMotion) requestAnimationFrame(draw);
    }

    updateInspector();
    draw();
  })();

  /* ------------------------------------------------------------------------
     12. Live AI & ML 3D Architecture Visualizer + SVI Risk Tier Preview
     ------------------------------------------------------------------------ */
  (function initArch() {
    const canvas = document.getElementById('arch-canvas');
    const strip = document.getElementById('arch-layers-strip');
    const badgeEl = document.getElementById('arch-stage-badge');
    const titleEl = document.getElementById('arch-stage-title');
    const descEl = document.getElementById('arch-stage-desc');
    const sviBox = document.getElementById('svi-preview-box');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const MODELS = {
      svi: {
        layers: [
          { name: 'Input', color: '#5ce1e6', desc: 'Ingests voice recordings and text inputs from digital grievance-support channels.' },
          { name: 'Preprocess', color: '#8b7cff', desc: 'Cleans text tokens and prepares normalized acoustic/speech cue segments.' },
          { name: 'NLP + Speech', color: '#a799ff', desc: 'Applies NLP and speech-analysis techniques to surface emotional distress indicators.' },
          { name: 'SVI Score', color: '#ff8fa3', desc: 'Combines extracted cues into a conceptualized Stress Vulnerability Index (SVI).' },
          { name: 'Risk Tier', color: '#6fc4a6', desc: 'Categorizes screening output into Low, Moderate, High, or Critical support tiers.' },
        ],
      },
      ml: {
        layers: [
          { name: 'Dataset', color: '#5ce1e6', desc: 'Raw tabular or text records collected from CSV, SQL, or MongoDB sources.' },
          { name: 'Cleaning', color: '#6fc4a6', desc: 'Pandas/NumPy missing-value handling, encoding, and exploratory checks.' },
          { name: 'Features', color: '#8b7cff', desc: 'Scaling, selection, and train/test splitting to prevent data leakage.' },
          { name: 'Scikit-learn', color: '#ff8fa3', desc: 'Model training, cross-validation, and hyperparameter tuning.' },
          { name: 'Evaluation', color: '#ffd7a8', desc: 'Metric comparison and visual error diagnostics with Matplotlib & Seaborn.' },
        ],
      },
      bi: {
        layers: [
          { name: 'Sources', color: '#5ce1e6', desc: 'Real-world CSV datasets, MySQL relational tables, and MongoDB collections.' },
          { name: 'Extract', color: '#8b7cff', desc: 'Structured queries pull relevant records into the transformation layer.' },
          { name: 'Transform', color: '#6fc4a6', desc: 'Deduplication, type normalization, and metric calculations.' },
          { name: 'Model', color: '#a799ff', desc: 'KPI definitions, relationships, and time-intelligence measures.' },
          { name: 'Power BI', color: '#ffd7a8', desc: 'Interactive visual dashboards supporting data-driven decision-making.' },
        ],
      },
    };

    let activeModel = 'svi';
    let activeLayer = 2;
    let w = 720;
    let h = 340;
    let start = performance.now();

    function syncUI() {
      const m = MODELS[activeModel];
      const l = m.layers[activeLayer] || m.layers[0];
      if (badgeEl) badgeEl.textContent = `Stage 0${activeLayer + 1} / 0${m.layers.length}`;
      if (titleEl) titleEl.textContent = l.name;
      if (descEl) descEl.textContent = l.desc;
      if (sviBox) sviBox.style.display = activeModel === 'svi' ? 'block' : 'none';

      if (strip) {
        strip.innerHTML = '';
        m.layers.forEach((layer, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = idx === activeLayer ? 'btn-ink btn-xs' : 'chip-neutral btn-xs';
          btn.style.borderRadius = '9999px';
          btn.style.fontFamily = "'JetBrains Mono', monospace";
          btn.textContent = `${idx + 1}. ${layer.name}`;
          btn.addEventListener('click', () => {
            activeLayer = idx;
            syncUI();
            playTick(540 + idx * 55, 0.045, 0.025);
          });
          strip.appendChild(btn);
        });
      }
    }

    document.querySelectorAll('#arch-tabs [data-arch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeModel = btn.dataset.arch;
        activeLayer = activeModel === 'svi' ? 2 : 1;
        document.querySelectorAll('#arch-tabs [data-arch]').forEach((b) => {
          b.className = b === btn ? 'btn-ink btn-xs' : 'btn-glass btn-xs';
        });
        syncUI();
        playTick(620, 0.05, 0.03);
      });
    });

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      w = Math.max(rect.width, 300);
      h = Math.max(rect.height, 260);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);
    if ('ResizeObserver' in window) {
      new ResizeObserver(resize).observe(canvas.parentElement);
    }

    function drawSlab(cx, cy, sw, sh, depth, color, active, label, idx, compact) {
      const lift = active ? -8 : 0;
      const y = cy + lift;

      ctx.save();
      if (active) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 26;
      }

      ctx.fillStyle = color + (active ? '44' : '22');
      ctx.strokeStyle = color + (active ? 'ee' : '88');
      ctx.lineWidth = active ? 2 : 1.25;

      // Side extrusion edge
      ctx.beginPath();
      ctx.moveTo(cx - sw / 2, y - sh / 2);
      ctx.lineTo(cx - sw / 2 + depth, y - sh / 2 - depth * 0.65);
      ctx.lineTo(cx + sw / 2 + depth, y - sh / 2 - depth * 0.65);
      ctx.lineTo(cx + sw / 2 + depth, y + sh / 2 - depth * 0.65);
      ctx.lineTo(cx + sw / 2, y + sh / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Front glass slab
      ctx.fillStyle = currentMood === 'twilight' ? 'rgba(12, 16, 32, 0.82)' : 'rgba(255, 255, 255, 0.88)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - sw / 2, y - sh / 2, sw, sh, compact ? 9 : 12);
      else ctx.rect(cx - sw / 2, y - sh / 2, sw, sh);
      ctx.fill();
      ctx.stroke();

      // Internal neural nodes
      for (let r = -1; r <= 1; r++) {
        const ny = y + r * (sh * 0.24);
        ctx.beginPath();
        ctx.arc(cx, ny, active ? (compact ? 4.2 : 5.5) : (compact ? 3 : 4), 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }

      ctx.shadowBlur = 0;
      const labelY = y + sh / 2 + (compact ? (idx % 2 === 0 ? 18 : 34) : 26);
      ctx.font = `700 ${compact ? 10 : 12.5}px "Space Grotesk", sans-serif`;
      ctx.fillStyle = currentMood === 'twilight' ? '#f6f7ff' : '#0f1224';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, labelY);
      ctx.font = `600 ${compact ? 8.5 : 10.5}px "JetBrains Mono", monospace`;
      ctx.fillStyle = color;
      ctx.fillText(`0${idx + 1}`, cx, y - sh / 2 - (compact ? 12 : 16));
      ctx.restore();
    }

    function render(now) {
      const t = (now - start) * 0.001;
      ctx.clearRect(0, 0, w, h);
      const layers = MODELS[activeModel].layers;
      const count = layers.length;
      const compact = w < 560;
      const padX = compact ? 42 : Math.max(76, w * 0.11);
      const span = w - padX * 2;
      const step = span / (count - 1);
      const cy = h * (compact ? 0.46 : 0.49) + Math.sin(t * 1.1) * 4;
      const sw = compact ? Math.min(44, step * 0.56) : Math.min(84, Math.max(54, step * 0.5));
      const sh = compact ? Math.min(118, h * 0.36) : Math.min(164, h * 0.44);
      const depth = compact ? 7 : 12;
      const isDark = currentMood === 'twilight';

      for (let i = 0; i < count - 1; i++) {
        const x1 = padX + i * step + sw / 2;
        const x2 = padX + (i + 1) * step - sw / 2;
        for (let r = -1; r <= 1; r++) {
          const y1 = cy + r * (sh * 0.24) + (i === activeLayer ? -8 : 0);
          const y2 = cy + r * (sh * 0.24) + (i + 1 === activeLayer ? -8 : 0);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = isDark ? 'rgba(180,194,255,0.2)' : 'rgba(78,88,160,0.24)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          if (!prefersReducedMotion) {
            const p = (t * 0.55 + i * 0.22 + (r + 1) * 0.17) % 1;
            const px = x1 + (x2 - x1) * p;
            const py = y1 + (y2 - y1) * p;
            ctx.beginPath();
            ctx.arc(px, py, compact ? 2.2 : 2.8, 0, Math.PI * 2);
            ctx.fillStyle = layers[i].color;
            ctx.fill();
          }
        }
      }

      layers.forEach((layer, idx) => {
        const cx = padX + idx * step;
        drawSlab(cx, cy, sw, sh, depth, layer.color, idx === activeLayer, layer.name, idx, compact);
      });

      if (!prefersReducedMotion) requestAnimationFrame(render);
    }

    syncUI();
    render(performance.now());

    // SVI Risk Tier Buttons
    const SVI_TIERS = {
      low: { label: 'Low Risk', width: '24%', bg: 'linear-gradient(90deg, #6fc4a6, #5ce1e6)', desc: 'Baseline stress indicators detected in voice or text patterns; suitable for standard self-service digital support routing.' },
      moderate: { label: 'Moderate Risk', width: '50%', bg: 'linear-gradient(90deg, #f59e0b, #ffd7a8)', desc: 'Elevated distress markers identified across text or speech cues; flagged for guided grievance-support follow-up.' },
      high: { label: 'High Risk', width: '76%', bg: 'linear-gradient(90deg, #fb7185, #f97316)', desc: 'Stronger stress and trauma-related patterns detected; prioritized for timely human review within support platforms.' },
      critical: { label: 'Critical Risk', width: '96%', bg: 'linear-gradient(90deg, #ef4444, #ff8fa3)', desc: 'Severe distress indicators present in the conceptual screening flow; routed for immediate human escalation and assistance.' },
    };

    document.querySelectorAll('.tier-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const info = SVI_TIERS[btn.dataset.tier];
        if (!info) return;
        document.querySelectorAll('.tier-btn').forEach((b) => {
          b.className = b === btn ? 'btn-ink btn-xs tier-btn' : 'btn-glass btn-xs tier-btn';
        });
        const lbl = document.getElementById('svi-active-label');
        const bar = document.getElementById('svi-meter-fill');
        const dsc = document.getElementById('svi-tier-desc');
        if (lbl) lbl.textContent = info.label;
        if (bar) { bar.style.width = info.width; bar.style.background = info.bg; }
        if (dsc) dsc.textContent = info.desc;
        playTick(680, 0.04, 0.025);
      });
    });
  })();

  /* ------------------------------------------------------------------------
     13. n8n-Style Visual Data Pipelines
     ------------------------------------------------------------------------ */
  (function initPipelines() {
    const row = document.getElementById('flow-nodes-row');
    const jsonLabel = document.getElementById('flow-json-label');
    const jsonMs = document.getElementById('flow-json-ms');
    const jsonPre = document.getElementById('flow-json-pre');
    const timerBadge = document.getElementById('flow-timer-badge');
    const statusDot = document.getElementById('flow-status-dot');
    const statusText = document.getElementById('flow-status-text');
    const runBtn = document.getElementById('flow-run-btn');
    const resetBtn = document.getElementById('flow-reset-btn');
    if (!row) return;

    const FLOWS = [
      {
        name: 'SVI Assessment',
        nodes: [
          { title: 'Audio / Text In', sub: 'Grievance input', kind: 'Trigger', color: '#5ce1e6', ms: 42, json: { source: 'voice_text_stream', format: 'wav+utf8', status: 'received' } },
          { title: 'Preprocess', sub: 'Token & noise clean', kind: 'Transform', color: '#8b7cff', ms: 68, json: { tokens: 128, cleaned: true, language: 'en' } },
          { title: 'NLP & Speech', sub: 'Distress indicators', kind: 'Model', color: '#a799ff', ms: 145, json: { cues_detected: ['elevated_stress_markers'], note: 'screening concept only' } },
          { title: 'SVI Index', sub: 'Risk tier mapping', kind: 'Score', color: '#6fc4a6', ms: 39, json: { tiers: ['Low', 'Moderate', 'High', 'Critical'], output: 'conceptual_routing' } },
        ],
      },
      {
        name: 'Power BI ETL',
        nodes: [
          { title: 'Raw Dataset', sub: 'CSV / SQL source', kind: 'Extract', color: '#5ce1e6', ms: 54, json: { source: 'real_world_dataset', schema: 'tabular', rows: 'ingested' } },
          { title: 'Data Cleaning', sub: 'Nulls & types', kind: 'Transform', color: '#6fc4a6', ms: 82, json: { nulls_handled: true, duplicates_removed: true } },
          { title: 'Measures & KPIs', sub: 'Data modeling', kind: 'Model', color: '#8b7cff', ms: 61, json: { engine: 'Power BI Model', metrics: 'ready' } },
          { title: 'Dashboard', sub: 'Interactive report', kind: 'Output', color: '#ffd7a8', ms: 47, json: { visuals: ['bars', 'trends', 'filters'], decision_ready: true } },
        ],
      },
      {
        name: 'MongoDB Query',
        nodes: [
          { title: 'Client Request', sub: 'Collection task', kind: 'Trigger', color: '#5ce1e6', ms: 26, json: { db: 'mongodb_atlas', model: 'NoSQL document' } },
          { title: 'Schema Match', sub: 'Document validation', kind: 'Validate', color: '#8b7cff', ms: 38, json: { valid: true, collection: 'records' } },
          { title: 'CRUD / Query', sub: 'Collection ops', kind: 'Database', color: '#6fc4a6', ms: 52, json: { operations: ['insert', 'find', 'update', 'aggregate'] } },
          { title: 'Structured Out', sub: 'Clean JSON result', kind: 'Response', color: '#ff8fa3', ms: 24, json: { ok: true, format: 'JSON' } },
        ],
      },
    ];

    let activeFlow = 0;
    let selectedNode = 0;
    let runningNode = -1;
    let doneUpTo = -1;
    let isRunning = false;
    let timers = [];

    function clearTimers() {
      timers.forEach((id) => window.clearTimeout(id));
      timers = [];
    }

    function renderFlow() {
      const flow = FLOWS[activeFlow];
      row.innerHTML = '';
      flow.nodes.forEach((n, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'flow-node' + (selectedNode === idx ? ' is-selected' : '') + (runningNode === idx ? ' is-running' : '') + (doneUpTo >= idx ? ' is-done' : '');
        btn.style.setProperty('--node-color', n.color);
        btn.innerHTML = `
          <div class="flow-node-stripe"></div>
          <div class="flow-node-body">
            <div class="flow-node-meta">
              <span>${n.kind}</span>
              <span>${doneUpTo >= idx ? `${n.ms}ms` : `0${idx + 1}`}</span>
            </div>
            <div class="flow-node-title">${n.title}</div>
            <div class="flow-node-sub">${n.sub}</div>
          </div>`;
        btn.addEventListener('click', () => {
          selectedNode = idx;
          renderFlow();
          playTick(620, 0.04, 0.025);
        });
        row.appendChild(btn);

        if (idx < flow.nodes.length - 1) {
          const conn = document.createElement('div');
          conn.className = 'flow-connector' + (doneUpTo >= idx || runningNode === idx + 1 ? ' is-lit' : '');
          row.appendChild(conn);
        }
      });

      const inspected = flow.nodes[selectedNode] || flow.nodes[0];
      if (jsonLabel) jsonLabel.textContent = `${inspected.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`;
      if (jsonMs) jsonMs.textContent = `${inspected.ms} ms`;
      if (jsonPre) jsonPre.textContent = JSON.stringify(inspected.json, null, 2);

      const elapsed = flow.nodes.reduce((sum, n, i) => (doneUpTo >= i ? sum + n.ms : sum), 0);
      if (timerBadge) {
        timerBadge.hidden = doneUpTo < 0;
        timerBadge.textContent = `${elapsed}ms`;
      }
      if (statusDot) {
        statusDot.className = 'flow-dot' + (isRunning ? ' is-running' : doneUpTo === flow.nodes.length - 1 ? ' is-done' : '');
      }
      if (statusText) {
        statusText.textContent = isRunning ? 'Pipeline Active' : doneUpTo === flow.nodes.length - 1 ? 'All Nodes Succeeded' : 'Ready to simulate';
      }
      if (runBtn) {
        runBtn.disabled = isRunning;
        const lbl = runBtn.querySelector('span');
        if (lbl) lbl.textContent = isRunning ? 'Executing...' : 'Execute Workflow';
      }
    }

    document.querySelectorAll('#flow-tabs [data-flow]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearTimers();
        isRunning = false;
        runningNode = -1;
        doneUpTo = -1;
        selectedNode = 0;
        activeFlow = Number(btn.dataset.flow) || 0;
        document.querySelectorAll('#flow-tabs [data-flow]').forEach((b) => {
          b.className = b === btn ? 'btn-ink btn-xs' : 'btn-glass btn-xs';
        });
        renderFlow();
        playTick(600, 0.04, 0.025);
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        clearTimers();
        isRunning = false;
        runningNode = -1;
        doneUpTo = -1;
        selectedNode = 0;
        renderFlow();
        playTick(480, 0.04, 0.025);
      });
    }

    if (runBtn) {
      runBtn.addEventListener('click', () => {
        if (isRunning) return;
        clearTimers();
        isRunning = true;
        doneUpTo = -1;
        runningNode = 0;
        selectedNode = 0;
        renderFlow();
        playTick(540, 0.05, 0.03);

        const flow = FLOWS[activeFlow];
        flow.nodes.forEach((_, idx) => {
          const tStart = idx * 620;
          const tEnd = tStart + 450;
          timers.push(window.setTimeout(() => {
            runningNode = idx;
            selectedNode = idx;
            renderFlow();
            playTick(580 + idx * 70, 0.04, 0.025);
          }, tStart));
          timers.push(window.setTimeout(() => {
            doneUpTo = idx;
            if (idx === flow.nodes.length - 1) {
              runningNode = -1;
              isRunning = false;
            }
            renderFlow();
          }, tEnd));
        });
      });
    }

    renderFlow();
  })();

  /* ------------------------------------------------------------------------
     14. Copy-to-Clipboard Buttons
     ------------------------------------------------------------------------ */
  const COPY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>';
  const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const value = btn.getAttribute('data-copy');
      if (!value) return;
      let copied = false;
      try {
        await navigator.clipboard.writeText(value);
        copied = true;
      } catch {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { copied = document.execCommand('copy'); } catch { copied = false; }
        ta.remove();
      }
      if (copied) {
        btn.classList.add('copied');
        btn.innerHTML = CHECK_SVG;
        playTick(760, 0.05, 0.03);
        showToast(`Copied: ${value}`);
        window.setTimeout(() => {
          btn.classList.remove('copied');
          btn.innerHTML = COPY_SVG;
        }, 1800);
      } else {
        showToast('Could not copy automatically.');
      }
    });
  });

  /* ------------------------------------------------------------------------
     15. Contact Form -> Secure Supabase Submission
     ------------------------------------------------------------------------ */
  const contactForm = document.getElementById('contact-form');
  const contactSubmitBtn = document.getElementById('contact-submit-btn');
  const contactFeedback = document.getElementById('contact-form-feedback');

  function setFeedback(msg, state = 'error') {
    if (!contactFeedback) return;
    contactFeedback.textContent = msg;
    contactFeedback.dataset.state = state;
    contactFeedback.hidden = false;
  }

  if (contactForm) {
    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const db = window.PortfolioDB;
      const payload = {
        sender_name: document.getElementById('sender-name')?.value || '',
        sender_email: document.getElementById('sender-email')?.value || '',
        subject: document.getElementById('sender-subject')?.value || '',
        message: document.getElementById('sender-message')?.value || '',
        website: document.getElementById('sender-website')?.value || '',
      };

      if (db) {
        const check = db.validateContactInput(payload);
        if (!check.valid) {
          setFeedback(check.error, 'error');
          showToast(check.error);
          return;
        }
        if (!db.isConfigured()) {
          const msg = 'Database is not connected yet. Add your Supabase URL and anon key to .env (see DATABASE_SETUP.md) to enable direct submissions.';
          setFeedback(msg, 'error');
          showToast('Supabase credentials not configured yet.');
          return;
        }
      }

      const span = contactSubmitBtn?.querySelector('span');
      const original = span?.textContent || 'Send Message';
      if (contactSubmitBtn) contactSubmitBtn.disabled = true;
      if (span) span.textContent = 'Sending...';
      if (contactFeedback) contactFeedback.hidden = true;

      try {
        const res = await db.submitContactMessage(payload);
        contactForm.reset();
        setFeedback(res?.message || 'Message received and saved securely! Thank you for reaching out.', 'success');
        playTick(780, 0.08, 0.04);
        showToast('Message saved successfully!');
      } catch (err) {
        const msg = err?.message || 'Unable to send your message right now. Please try again later.';
        setFeedback(msg, 'error');
        showToast(msg, 4400);
      } finally {
        if (contactSubmitBtn) contactSubmitBtn.disabled = false;
        if (span) span.textContent = original;
      }
    });
  }
})();
