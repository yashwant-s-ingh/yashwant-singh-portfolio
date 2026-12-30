/* ==========================================================================
   YASHWANT SINGH PORTFOLIO — PROTECTED /ADMIN DASHBOARD LOGIC
   ========================================================================== */

(function () {
  'use strict';

  const db = window.PortfolioDB;
  if (!db) return;
  const esc = db.escapeHtml;

  /* ------------------------------------------------------------------------
     DOM References
     ------------------------------------------------------------------------ */
  const loginView = document.getElementById('admin-login-view');
  const adminApp = document.getElementById('admin-app');
  const configWarning = document.getElementById('config-warning');
  const loginForm = document.getElementById('admin-login-form');
  const loginError = document.getElementById('login-error');
  const loginSubmitBtn = document.getElementById('login-submit-btn');

  const panelTitle = document.getElementById('panel-title');
  const panelActions = document.getElementById('panel-header-actions');
  const panelContent = document.getElementById('panel-content');
  const globalAlert = document.getElementById('admin-global-alert');
  const adminUserEmail = document.getElementById('admin-user-email');
  const unreadBadge = document.getElementById('nav-unread-count');

  const sidebar = document.getElementById('admin-sidebar');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  const menuBtn = document.getElementById('admin-menu-btn');
  const logoutBtn = document.getElementById('admin-logout-btn');

  const modalOverlay = document.getElementById('crud-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalFields = document.getElementById('modal-fields');
  const modalError = document.getElementById('modal-error');
  const modalForm = document.getElementById('crud-modal-form');
  const modalSaveBtn = document.getElementById('modal-save-btn');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const modalCancelBtn = document.getElementById('modal-cancel-btn');

  const toastEl = document.getElementById('toast');
  const toastMsg = document.getElementById('toast-message');
  let toastTimer = null;

  let activeTab = 'overview';
  let activeMessageFilter = 'all';
  let cachedCategories = [];
  let currentModalSubmit = null;

  function showToast(msg, duration = 3200) {
    if (!toastEl || !toastMsg) return;
    toastMsg.textContent = msg;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), duration);
  }

  function showGlobalError(msg) {
    if (!globalAlert) return;
    if (!msg) {
      globalAlert.hidden = true;
      globalAlert.textContent = '';
      return;
    }
    globalAlert.textContent = msg;
    globalAlert.hidden = false;
  }

  function splitLines(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function splitComma(text) {
    return String(text || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function toggleSidebar(open) {
    sidebar?.classList.toggle('open', open);
    sidebarBackdrop?.classList.toggle('open', open);
  }

  menuBtn?.addEventListener('click', () => toggleSidebar(!sidebar?.classList.contains('open')));
  sidebarBackdrop?.addEventListener('click', () => toggleSidebar(false));

  /* ------------------------------------------------------------------------
     Auth Gate & Startup
     ------------------------------------------------------------------------ */
  function showLogin(errorMsg = '') {
    loginView.hidden = false;
    adminApp.hidden = true;
    if (errorMsg) {
      loginError.textContent = errorMsg;
      loginError.hidden = false;
    } else {
      loginError.hidden = true;
    }
  }

  async function enterDashboard(user) {
    loginView.hidden = true;
    adminApp.hidden = false;
    if (adminUserEmail) adminUserEmail.textContent = user?.email || 'Admin';
    cachedCategories = await db.fetchSkillCategories().catch(() => []);
    await switchTab('overview');
  }

  async function boot() {
    if (!db.isConfigured()) {
      configWarning.hidden = false;
      loginSubmitBtn.disabled = true;
      showLogin('');
      return;
    }

    try {
      const session = await db.getSession();
      if (session?.user) {
        const isAdmin = await db.verifyIsAdmin();
        if (isAdmin) {
          await enterDashboard(session.user);
          return;
        }
        await db.signOut();
        showLogin('Access denied: This account is not registered as an administrator.');
        return;
      }
      showLogin('');
    } catch (err) {
      showLogin(err?.message || 'Unable to verify session.');
    }
  }

  loginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    loginError.hidden = true;
    const email = document.getElementById('login-email')?.value.trim() || '';
    const password = document.getElementById('login-password')?.value || '';

    loginSubmitBtn.disabled = true;
    const orig = loginSubmitBtn.querySelector('span');
    if (orig) orig.textContent = 'Signing in...';

    try {
      const data = await db.signInAdmin(email, password);
      await enterDashboard(data.user);
      showToast('Signed in to admin dashboard.');
    } catch (err) {
      loginError.textContent = err?.message || 'Invalid credentials or unauthorized account.';
      loginError.hidden = false;
    } finally {
      loginSubmitBtn.disabled = false;
      if (orig) orig.textContent = 'Sign In';
    }
  });

  logoutBtn?.addEventListener('click', async () => {
    await db.signOut();
    showLogin('');
    showToast('Signed out.');
  });

  /* ------------------------------------------------------------------------
     Modal Helper
     ------------------------------------------------------------------------ */
  function openModal({ title, fieldsHtml, saveLabel = 'Save Changes', onSubmit }) {
    modalTitle.textContent = title;
    modalFields.innerHTML = fieldsHtml;
    modalError.hidden = true;
    modalSaveBtn.textContent = saveLabel;
    currentModalSubmit = onSubmit;
    modalOverlay.hidden = false;
  }

  function closeModal() {
    modalOverlay.hidden = true;
    modalFields.innerHTML = '';
    modalError.hidden = true;
    currentModalSubmit = null;
  }

  modalCloseBtn?.addEventListener('click', closeModal);
  modalCancelBtn?.addEventListener('click', closeModal);
  modalOverlay?.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalOverlay.hidden) closeModal();
  });

  modalForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentModalSubmit) return;
    modalError.hidden = true;
    modalSaveBtn.disabled = true;
    try {
      await currentModalSubmit(new FormData(modalForm));
      closeModal();
    } catch (err) {
      modalError.textContent = err?.message || 'Save failed. Check your inputs and try again.';
      modalError.hidden = false;
    } finally {
      modalSaveBtn.disabled = false;
    }
  });

  /* ------------------------------------------------------------------------
     Sidebar Navigation
     ------------------------------------------------------------------------ */
  document.querySelectorAll('.sidebar-link').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleSidebar(false);
      switchTab(btn.dataset.tab);
    });
  });

  async function refreshUnreadBadge() {
    try {
      const unread = await db.fetchContactMessages('new');
      if (unreadBadge) {
        unreadBadge.textContent = String(unread.length);
        unreadBadge.hidden = unread.length === 0;
      }
    } catch {
      /* ignore */
    }
  }

  async function switchTab(tab) {
    activeTab = tab;
    showGlobalError('');
    document.querySelectorAll('.sidebar-link').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    panelActions.innerHTML = '';
    panelContent.innerHTML = '<div class="glass-card admin-loading">Loading...</div>';

    try {
      await refreshUnreadBadge();
      switch (tab) {
        case 'overview':
          await renderOverview();
          break;
        case 'messages':
          await renderMessages();
          break;
        case 'projects':
          await renderProjects();
          break;
        case 'skills':
          await renderSkills();
          break;
        case 'education':
          await renderEducation();
          break;
        case 'experience':
          await renderExperience();
          break;
        case 'certifications':
          await renderCertifications();
          break;
        case 'personal_info':
          await renderPersonalInfoForm();
          break;
      }
    } catch (err) {
      showGlobalError(err?.message || 'Failed to load data.');
      panelContent.innerHTML = '<div class="glass-card admin-loading">Unable to load this section.</div>';
    }
  }

  /* ------------------------------------------------------------------------
     TAB: Overview
     ------------------------------------------------------------------------ */
  async function renderOverview() {
    panelTitle.textContent = 'Overview';
    const [projects, skills, education, experience, certs, messages] = await Promise.all([
      db.fetchProjects(true),
      db.fetchSkills(true),
      db.fetchEducation(true),
      db.fetchExperience(true),
      db.fetchCertifications(true),
      db.fetchContactMessages('all'),
    ]);
    const unread = messages.filter((m) => m.status === 'new').length;

    panelContent.innerHTML = `
      <div class="stats-grid">
        <div class="glass-card stat-card"><span class="stat-label">Projects</span><div class="stat-value">${projects.length}</div></div>
        <div class="glass-card stat-card"><span class="stat-label">Skills</span><div class="stat-value">${skills.length}</div></div>
        <div class="glass-card stat-card"><span class="stat-label">Experience</span><div class="stat-value">${experience.length}</div></div>
        <div class="glass-card stat-card"><span class="stat-label">Education</span><div class="stat-value">${education.length}</div></div>
        <div class="glass-card stat-card"><span class="stat-label">Certifications</span><div class="stat-value">${certs.length}</div></div>
        <div class="glass-card stat-card"><span class="stat-label">Unread Messages</span><div class="stat-value">${unread}</div></div>
      </div>
      <div class="glass-card admin-form-card">
        <h2 style="font-family:var(--font-display);font-size:1.2rem;margin-bottom:0.6rem;">Quick Actions</h2>
        <p style="color:var(--text-secondary);font-size:0.92rem;margin-bottom:1.1rem;">
          All changes are saved directly to Supabase PostgreSQL and protected by Row Level Security.
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:0.65rem;">
          <button type="button" class="btn btn-primary btn-nav" data-jump="projects">Manage Projects</button>
          <button type="button" class="btn btn-secondary btn-nav" data-jump="messages">View Messages (${unread} new)</button>
          <button type="button" class="btn btn-secondary btn-nav" data-jump="skills">Manage Skills</button>
          <button type="button" class="btn btn-secondary btn-nav" data-jump="personal_info">Edit Profile</button>
        </div>
      </div>`;

    panelContent.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.jump));
    });
  }

  /* ------------------------------------------------------------------------
     TAB: Contact Messages
     ------------------------------------------------------------------------ */
  async function renderMessages() {
    panelTitle.textContent = 'Contact Messages';
    panelActions.innerHTML = `
      <select id="msg-status-filter" class="admin-select" aria-label="Filter messages by status">
        <option value="all" ${activeMessageFilter === 'all' ? 'selected' : ''}>All Messages</option>
        <option value="new" ${activeMessageFilter === 'new' ? 'selected' : ''}>New</option>
        <option value="read" ${activeMessageFilter === 'read' ? 'selected' : ''}>Read</option>
        <option value="replied" ${activeMessageFilter === 'replied' ? 'selected' : ''}>Replied</option>
        <option value="archived" ${activeMessageFilter === 'archived' ? 'selected' : ''}>Archived</option>
      </select>`;

    document.getElementById('msg-status-filter')?.addEventListener('change', (e) => {
      activeMessageFilter = e.target.value;
      renderMessages();
    });

    const messages = await db.fetchContactMessages(activeMessageFilter);
    if (messages.length === 0) {
      panelContent.innerHTML = '<div class="glass-card admin-loading">No messages in this filter.</div>';
      return;
    }

    panelContent.innerHTML = `<div class="admin-list">
      ${messages
        .map((m) => {
          const date = new Date(m.created_at).toLocaleString();
          return `
            <article class="glass-card admin-item">
              <div class="admin-item-body">
                <div class="admin-item-title">${esc(m.subject || '(No subject)')}</div>
                <div class="admin-item-meta">${esc(m.sender_name)} &lt;${esc(m.sender_email)}&gt; • ${esc(date)}</div>
                <p class="admin-item-desc">${esc(m.message)}</p>
                <div class="admin-item-tags">
                  <span class="status-chip status-chip--${esc(m.status)}">${esc(m.status)}</span>
                </div>
              </div>
              <div class="admin-item-actions">
                <select class="admin-select msg-status-select" data-id="${esc(m.id)}" aria-label="Update message status">
                  <option value="new" ${m.status === 'new' ? 'selected' : ''}>New</option>
                  <option value="read" ${m.status === 'read' ? 'selected' : ''}>Read</option>
                  <option value="replied" ${m.status === 'replied' ? 'selected' : ''}>Replied</option>
                  <option value="archived" ${m.status === 'archived' ? 'selected' : ''}>Archived</option>
                </select>
                <button type="button" class="btn btn-danger btn-sm" data-delete-msg="${esc(m.id)}">Delete</button>
              </div>
            </article>`;
        })
        .join('')}
    </div>`;

    panelContent.querySelectorAll('.msg-status-select').forEach((sel) => {
      sel.addEventListener('change', async () => {
        await db.updateMessageStatus(sel.dataset.id, sel.value);
        showToast('Message status updated.');
        renderMessages();
        refreshUnreadBadge();
      });
    });

    panelContent.querySelectorAll('[data-delete-msg]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm('Delete this contact message permanently?')) return;
        await db.deleteRecord('contact_messages', btn.dataset.deleteMsg);
        showToast('Message deleted.');
        renderMessages();
        refreshUnreadBadge();
      });
    });
  }

  /* ------------------------------------------------------------------------
     TAB: Projects CRUD
     ------------------------------------------------------------------------ */
  function openProjectModal(proj = null) {
    openModal({
      title: proj ? 'Edit Project' : 'Add New Project',
      fieldsHtml: `
        <div class="field"><label>Project Name *</label><input name="project_name" required value="${esc(proj?.project_name || '')}" /></div>
        <div class="field"><label>Description *</label><textarea name="description" required>${esc(proj?.description || '')}</textarea></div>
        <div class="field"><label>Technologies (comma-separated)</label><input name="technologies" value="${esc((proj?.technologies || []).join(', '))}" placeholder="Python, NLP, Machine Learning" /></div>
        <div class="field"><label>Highlights (one per line)</label><textarea name="highlights">${esc((proj?.highlights || []).join('\n'))}</textarea></div>
        <div class="admin-form-grid">
          <div class="field"><label>GitHub URL</label><input name="github_url" type="url" value="${esc(proj?.github_url || '')}" placeholder="https://github.com/..." /></div>
          <div class="field"><label>Live Demo URL</label><input name="live_demo_url" type="url" value="${esc(proj?.live_demo_url || '')}" placeholder="https://..." /></div>
        </div>
        <div class="admin-form-grid">
          <div class="field">
            <label>Image URL</label>
            <input name="project_image_url" id="proj-img-url" value="${esc(proj?.project_image_url || '')}" placeholder="assets/project.png or https://..." />
            <div class="upload-row">
              <input type="file" id="proj-img-file" class="file-input-hidden" accept="image/jpeg,image/png,image/webp,image/gif" />
              <button type="button" class="btn btn-secondary btn-sm" id="proj-img-upload-btn">Upload Image</button>
              <span class="upload-hint" id="proj-img-status">Max 5 MB (JPG/PNG/WebP)</span>
            </div>
          </div>
          <div class="field"><label>Display Order</label><input name="display_order" type="number" value="${esc(proj?.display_order ?? 1)}" /></div>
        </div>
        <div class="field"><label>Disclaimer (optional)</label><input name="disclaimer" value="${esc(proj?.disclaimer || '')}" /></div>
        <label class="checkbox-row"><input type="checkbox" name="featured" ${proj?.featured ? 'checked' : ''} /> Featured project</label>
        <label class="checkbox-row"><input type="checkbox" name="is_published" ${proj?.is_published === false ? '' : 'checked'} /> Published on portfolio</label>
      `,
      onSubmit: async (fd) => {
        const payload = {
          id: proj?.id,
          project_name: String(fd.get('project_name') || '').trim(),
          description: String(fd.get('description') || '').trim(),
          technologies: splitComma(fd.get('technologies')),
          highlights: splitLines(fd.get('highlights')),
          github_url: String(fd.get('github_url') || '').trim(),
          live_demo_url: String(fd.get('live_demo_url') || '').trim(),
          project_image_url: String(fd.get('project_image_url') || '').trim(),
          disclaimer: String(fd.get('disclaimer') || '').trim(),
          display_order: Number(fd.get('display_order') || 0),
          featured: fd.get('featured') === 'on',
          is_published: fd.get('is_published') === 'on',
        };
        if (payload.project_name.length < 2) throw new Error('Project name is required.');
        if (payload.description.length < 10) throw new Error('Description must be at least 10 characters.');
        await db.saveRecord('projects', payload);
        showToast(proj ? 'Project updated.' : 'Project added.');
        await renderProjects();
      },
    });

    const fileInput = document.getElementById('proj-img-file');
    const uploadBtn = document.getElementById('proj-img-upload-btn');
    const statusEl = document.getElementById('proj-img-status');
    const urlInput = document.getElementById('proj-img-url');
    uploadBtn?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      uploadBtn.disabled = true;
      if (statusEl) statusEl.textContent = 'Uploading...';
      try {
        const res = await db.uploadAsset('projects', file);
        if (urlInput) urlInput.value = res.publicUrl;
        if (statusEl) statusEl.textContent = 'Uploaded to Storage!';
        showToast('Project image uploaded. Click Save Changes to persist.');
      } catch (err) {
        if (statusEl) statusEl.textContent = err?.message || 'Upload failed.';
        showToast(err?.message || 'Image upload failed.', 4500);
      } finally {
        uploadBtn.disabled = false;
        fileInput.value = '';
      }
    });
  }

  async function renderProjects() {
    panelTitle.textContent = 'Projects';
    panelActions.innerHTML = `<button type="button" class="btn btn-primary btn-nav" id="add-project-btn">+ Add Project</button>`;
    document.getElementById('add-project-btn')?.addEventListener('click', () => openProjectModal(null));

    const items = await db.fetchProjects(true);
    if (items.length === 0) {
      panelContent.innerHTML = '<div class="glass-card admin-loading">No projects yet. Click "+ Add Project" to create one.</div>';
      return;
    }

    panelContent.innerHTML = `<div class="admin-list">
      ${items
        .map(
          (p) => `
        <article class="glass-card admin-item">
          <div class="admin-item-body">
            <div class="admin-item-title">${esc(p.project_name)}</div>
            <div class="admin-item-meta">Order: ${esc(p.display_order)} • ${(p.technologies || []).map(esc).join(', ') || 'No tech tags'}</div>
            <p class="admin-item-desc">${esc(p.description)}</p>
            <div class="admin-item-tags">
              ${p.featured ? '<span class="status-chip status-chip--featured">Featured</span>' : ''}
              <span class="status-chip ${p.is_published ? 'status-chip--published' : 'status-chip--draft'}">${p.is_published ? 'Published' : 'Draft'}</span>
            </div>
          </div>
          <div class="admin-item-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${esc(p.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-del-id="${esc(p.id)}">Delete</button>
          </div>
        </article>`
        )
        .join('')}
    </div>`;

    panelContent.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = items.find((i) => i.id === btn.dataset.editId);
        if (target) openProjectModal(target);
      });
    });
    panelContent.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm('Delete this project permanently?')) return;
        await db.deleteRecord('projects', btn.dataset.delId);
        showToast('Project deleted.');
        renderProjects();
      });
    });
  }

  /* ------------------------------------------------------------------------
     TAB: Skills CRUD
     ------------------------------------------------------------------------ */
  function openSkillModal(skill = null) {
    const catOptions = cachedCategories
      .map((c) => `<option value="${esc(c.name)}" ${skill?.category === c.name ? 'selected' : ''}>${esc(c.name)}</option>`)
      .join('');
    openModal({
      title: skill ? 'Edit Skill' : 'Add New Skill',
      fieldsHtml: `
        <div class="field"><label>Category *</label>
          <input name="category" list="skill-category-list" required value="${esc(skill?.category || '')}" placeholder="Programming Languages" />
          <datalist id="skill-category-list">${catOptions}</datalist>
        </div>
        <div class="field"><label>Skill Name *</label><input name="skill_name" required value="${esc(skill?.skill_name || '')}" placeholder="Python" /></div>
        <div class="field"><label>Display Order</label><input name="display_order" type="number" value="${esc(skill?.display_order ?? 1)}" /></div>
        <label class="checkbox-row"><input type="checkbox" name="is_published" ${skill?.is_published === false ? '' : 'checked'} /> Published on portfolio</label>
      `,
      onSubmit: async (fd) => {
        const category = String(fd.get('category') || '').trim();
        const skillName = String(fd.get('skill_name') || '').trim();
        if (!category || !skillName) throw new Error('Category and skill name are required.');
        const matchedCat = cachedCategories.find((c) => c.name.toLowerCase() === category.toLowerCase());
        await db.saveRecord('skills', {
          id: skill?.id,
          category_id: matchedCat?.id || null,
          category,
          skill_name: skillName,
          display_order: Number(fd.get('display_order') || 0),
          is_published: fd.get('is_published') === 'on',
        });
        showToast(skill ? 'Skill updated.' : 'Skill added.');
        await renderSkills();
      },
    });
  }

  async function renderSkills() {
    panelTitle.textContent = 'Skills';
    panelActions.innerHTML = `<button type="button" class="btn btn-primary btn-nav" id="add-skill-btn">+ Add Skill</button>`;
    document.getElementById('add-skill-btn')?.addEventListener('click', () => openSkillModal(null));

    const items = await db.fetchSkills(true);
    if (items.length === 0) {
      panelContent.innerHTML = '<div class="glass-card admin-loading">No skills added yet.</div>';
      return;
    }

    panelContent.innerHTML = `<div class="admin-list">
      ${items
        .map(
          (s) => `
        <article class="glass-card admin-item">
          <div class="admin-item-body">
            <div class="admin-item-title">${esc(s.skill_name)}</div>
            <div class="admin-item-meta">${esc(s.category)} • Order: ${esc(s.display_order)}</div>
            <span class="status-chip ${s.is_published ? 'status-chip--published' : 'status-chip--draft'}">${s.is_published ? 'Published' : 'Hidden'}</span>
          </div>
          <div class="admin-item-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${esc(s.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-del-id="${esc(s.id)}">Delete</button>
          </div>
        </article>`
        )
        .join('')}
    </div>`;

    panelContent.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = items.find((i) => i.id === btn.dataset.editId);
        if (target) openSkillModal(target);
      });
    });
    panelContent.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm('Delete this skill?')) return;
        await db.deleteRecord('skills', btn.dataset.delId);
        showToast('Skill deleted.');
        renderSkills();
      });
    });
  }

  /* ------------------------------------------------------------------------
     TAB: Education CRUD
     ------------------------------------------------------------------------ */
  function openEducationModal(edu = null) {
    openModal({
      title: edu ? 'Edit Education' : 'Add Education',
      fieldsHtml: `
        <div class="admin-form-grid">
          <div class="field"><label>Degree *</label><input name="degree" required value="${esc(edu?.degree || '')}" placeholder="B.Tech" /></div>
          <div class="field"><label>Specialization</label><input name="specialization" value="${esc(edu?.specialization || '')}" placeholder="Data Science" /></div>
        </div>
        <div class="field"><label>Institution *</label><input name="institution" required value="${esc(edu?.institution || '')}" placeholder="Oriental College of Technology, Bhopal" /></div>
        <div class="admin-form-grid">
          <div class="field"><label>Start Year *</label><input name="start_year" type="number" required value="${esc(edu?.start_year ?? 2024)}" /></div>
          <div class="field"><label>End Year</label><input name="end_year" type="number" value="${esc(edu?.end_year ?? '')}" /></div>
        </div>
        <div class="admin-form-grid">
          <div class="field"><label>CGPA (0–10)</label><input name="cgpa" type="number" step="0.01" min="0" max="10" value="${esc(edu?.cgpa ?? '')}" /></div>
          <div class="field"><label>Percentage (0–100)</label><input name="percentage" type="number" step="0.01" min="0" max="100" value="${esc(edu?.percentage ?? '')}" /></div>
        </div>
        <div class="field"><label>Coursework (comma-separated)</label><input name="coursework" value="${esc((edu?.coursework || []).join(', '))}" /></div>
        <div class="field"><label>Display Order</label><input name="display_order" type="number" value="${esc(edu?.display_order ?? 1)}" /></div>
        <label class="checkbox-row"><input type="checkbox" name="is_published" ${edu?.is_published === false ? '' : 'checked'} /> Published on portfolio</label>
      `,
      onSubmit: async (fd) => {
        const cgpaRaw = String(fd.get('cgpa') || '').trim();
        const pctRaw = String(fd.get('percentage') || '').trim();
        const endRaw = String(fd.get('end_year') || '').trim();
        await db.saveRecord('education', {
          id: edu?.id,
          degree: String(fd.get('degree') || '').trim(),
          specialization: String(fd.get('specialization') || '').trim(),
          institution: String(fd.get('institution') || '').trim(),
          start_year: Number(fd.get('start_year')),
          end_year: endRaw ? Number(endRaw) : null,
          cgpa: cgpaRaw ? Number(cgpaRaw) : null,
          percentage: pctRaw ? Number(pctRaw) : null,
          coursework: splitComma(fd.get('coursework')),
          display_order: Number(fd.get('display_order') || 0),
          is_published: fd.get('is_published') === 'on',
        });
        showToast(edu ? 'Education updated.' : 'Education added.');
        await renderEducation();
      },
    });
  }

  async function renderEducation() {
    panelTitle.textContent = 'Education';
    panelActions.innerHTML = `<button type="button" class="btn btn-primary btn-nav" id="add-edu-btn">+ Add Education</button>`;
    document.getElementById('add-edu-btn')?.addEventListener('click', () => openEducationModal(null));

    const items = await db.fetchEducation(true);
    if (items.length === 0) {
      panelContent.innerHTML = '<div class="glass-card admin-loading">No education records yet.</div>';
      return;
    }

    panelContent.innerHTML = `<div class="admin-list">
      ${items
        .map(
          (e) => `
        <article class="glass-card admin-item">
          <div class="admin-item-body">
            <div class="admin-item-title">${esc(e.degree)}${e.specialization ? ` in ${esc(e.specialization)}` : ''}</div>
            <div class="admin-item-meta">${esc(e.institution)} • ${esc(e.start_year)}–${esc(e.end_year || 'Present')}${e.cgpa != null ? ` • CGPA: ${esc(e.cgpa)}/10` : ''}${e.percentage != null ? ` • ${esc(e.percentage)}%` : ''}</div>
            <div class="admin-item-tags">
              <span class="status-chip ${e.is_published ? 'status-chip--published' : 'status-chip--draft'}">${e.is_published ? 'Published' : 'Draft'}</span>
            </div>
          </div>
          <div class="admin-item-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${esc(e.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-del-id="${esc(e.id)}">Delete</button>
          </div>
        </article>`
        )
        .join('')}
    </div>`;

    panelContent.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = items.find((i) => i.id === btn.dataset.editId);
        if (target) openEducationModal(target);
      });
    });
    panelContent.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm('Delete this education entry?')) return;
        await db.deleteRecord('education', btn.dataset.delId);
        showToast('Education entry deleted.');
        renderEducation();
      });
    });
  }

  /* ------------------------------------------------------------------------
     TAB: Experience CRUD
     ------------------------------------------------------------------------ */
  function openExperienceModal(exp = null) {
    openModal({
      title: exp ? 'Edit Experience' : 'Add Experience',
      fieldsHtml: `
        <div class="field"><label>Organization *</label><input name="organization" required value="${esc(exp?.organization || '')}" /></div>
        <div class="field"><label>Position / Role *</label><input name="position" required value="${esc(exp?.position || '')}" /></div>
        <div class="admin-form-grid">
          <div class="field"><label>Start Date (optional)</label><input name="start_date" value="${esc(exp?.start_date || '')}" placeholder="2026" /></div>
          <div class="field"><label>End Date (optional)</label><input name="end_date" value="${esc(exp?.end_date || '')}" placeholder="2026 or Present" /></div>
        </div>
        <div class="field"><label>Summary Description</label><textarea name="description">${esc(exp?.description || '')}</textarea></div>
        <div class="field"><label>Bullet Highlights (one per line)</label><textarea name="highlights">${esc((exp?.highlights || []).join('\n'))}</textarea></div>
        <div class="field"><label>Display Order</label><input name="display_order" type="number" value="${esc(exp?.display_order ?? 1)}" /></div>
        <label class="checkbox-row"><input type="checkbox" name="is_published" ${exp?.is_published === false ? '' : 'checked'} /> Published on portfolio</label>
      `,
      onSubmit: async (fd) => {
        await db.saveRecord('experience', {
          id: exp?.id,
          organization: String(fd.get('organization') || '').trim(),
          position: String(fd.get('position') || '').trim(),
          start_date: String(fd.get('start_date') || '').trim(),
          end_date: String(fd.get('end_date') || '').trim(),
          description: String(fd.get('description') || '').trim(),
          highlights: splitLines(fd.get('highlights')),
          display_order: Number(fd.get('display_order') || 0),
          is_published: fd.get('is_published') === 'on',
        });
        showToast(exp ? 'Experience updated.' : 'Experience added.');
        await renderExperience();
      },
    });
  }

  async function renderExperience() {
    panelTitle.textContent = 'Experience';
    panelActions.innerHTML = `<button type="button" class="btn btn-primary btn-nav" id="add-exp-btn">+ Add Experience</button>`;
    document.getElementById('add-exp-btn')?.addEventListener('click', () => openExperienceModal(null));

    const items = await db.fetchExperience(true);
    if (items.length === 0) {
      panelContent.innerHTML = '<div class="glass-card admin-loading">No experience entries yet.</div>';
      return;
    }

    panelContent.innerHTML = `<div class="admin-list">
      ${items
        .map(
          (e) => `
        <article class="glass-card admin-item">
          <div class="admin-item-body">
            <div class="admin-item-title">${esc(e.organization)}</div>
            <div class="admin-item-meta">${esc(e.position)}${e.start_date ? ` • ${esc(e.start_date)}${e.end_date && e.end_date !== e.start_date ? ` – ${esc(e.end_date)}` : ''}` : ''}</div>
            <p class="admin-item-desc">${esc((e.highlights || []).join('\n') || e.description)}</p>
          </div>
          <div class="admin-item-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${esc(e.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-del-id="${esc(e.id)}">Delete</button>
          </div>
        </article>`
        )
        .join('')}
    </div>`;

    panelContent.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = items.find((i) => i.id === btn.dataset.editId);
        if (target) openExperienceModal(target);
      });
    });
    panelContent.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm('Delete this experience entry?')) return;
        await db.deleteRecord('experience', btn.dataset.delId);
        showToast('Experience deleted.');
        renderExperience();
      });
    });
  }

  /* ------------------------------------------------------------------------
     TAB: Certifications CRUD
     ------------------------------------------------------------------------ */
  function openCertModal(cert = null) {
    openModal({
      title: cert ? 'Edit Certification' : 'Add Certification',
      fieldsHtml: `
        <div class="field"><label>Certification Name *</label><input name="certification_name" required value="${esc(cert?.certification_name || '')}" /></div>
        <div class="field"><label>Issuing Organization *</label><input name="issuing_organization" required value="${esc(cert?.issuing_organization || '')}" /></div>
        <div class="admin-form-grid">
          <div class="field"><label>Issue Date</label><input name="issue_date" value="${esc(cert?.issue_date || '')}" placeholder="2026" /></div>
          <div class="field"><label>Display Order</label><input name="display_order" type="number" value="${esc(cert?.display_order ?? 1)}" /></div>
        </div>
        <div class="field"><label>Certificate URL</label><input name="certificate_url" type="url" value="${esc(cert?.certificate_url || '')}" placeholder="https://..." /></div>
        <label class="checkbox-row"><input type="checkbox" name="is_published" ${cert?.is_published === false ? '' : 'checked'} /> Published on portfolio</label>
      `,
      onSubmit: async (fd) => {
        await db.saveRecord('certifications', {
          id: cert?.id,
          certification_name: String(fd.get('certification_name') || '').trim(),
          issuing_organization: String(fd.get('issuing_organization') || '').trim(),
          issue_date: String(fd.get('issue_date') || '').trim(),
          certificate_url: String(fd.get('certificate_url') || '').trim(),
          display_order: Number(fd.get('display_order') || 0),
          is_published: fd.get('is_published') === 'on',
        });
        showToast(cert ? 'Certification updated.' : 'Certification added.');
        await renderCertifications();
      },
    });
  }

  async function renderCertifications() {
    panelTitle.textContent = 'Certifications';
    panelActions.innerHTML = `<button type="button" class="btn btn-primary btn-nav" id="add-cert-btn">+ Add Certification</button>`;
    document.getElementById('add-cert-btn')?.addEventListener('click', () => openCertModal(null));

    const items = await db.fetchCertifications(true);
    if (items.length === 0) {
      panelContent.innerHTML = '<div class="glass-card admin-loading">No certifications added yet. Click "+ Add Certification" to publish one.</div>';
      return;
    }

    panelContent.innerHTML = `<div class="admin-list">
      ${items
        .map(
          (c) => `
        <article class="glass-card admin-item">
          <div class="admin-item-body">
            <div class="admin-item-title">${esc(c.certification_name)}</div>
            <div class="admin-item-meta">${esc(c.issuing_organization)}${c.issue_date ? ` • ${esc(c.issue_date)}` : ''}</div>
            <span class="status-chip ${c.is_published ? 'status-chip--published' : 'status-chip--draft'}">${c.is_published ? 'Published' : 'Draft'}</span>
          </div>
          <div class="admin-item-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${esc(c.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-del-id="${esc(c.id)}">Delete</button>
          </div>
        </article>`
        )
        .join('')}
    </div>`;

    panelContent.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = items.find((i) => i.id === btn.dataset.editId);
        if (target) openCertModal(target);
      });
    });
    panelContent.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm('Delete this certification?')) return;
        await db.deleteRecord('certifications', btn.dataset.delId);
        showToast('Certification deleted.');
        renderCertifications();
      });
    });
  }

  /* ------------------------------------------------------------------------
     TAB: Personal Info Editor
     ------------------------------------------------------------------------ */
  async function renderPersonalInfoForm() {
    panelTitle.textContent = 'Personal Info';
    const info = (await db.fetchPersonalInfo(true)) || {};

    panelContent.innerHTML = `
      <form id="personal-info-form" class="glass-card admin-form admin-form-card" novalidate>
        <div class="admin-form-grid">
          <div class="field"><label>Full Name *</label><input name="full_name" required value="${esc(info.full_name || '')}" /></div>
          <div class="field"><label>Email *</label><input name="email" type="email" required value="${esc(info.email || '')}" /></div>
        </div>
        <div class="field"><label>Professional Title *</label><input name="professional_title" required value="${esc(info.professional_title || '')}" /></div>
        <div class="field"><label>Tagline</label><input name="tagline" value="${esc(info.tagline || '')}" /></div>
        <div class="admin-form-grid">
          <div class="field"><label>Phone</label><input name="phone" value="${esc(info.phone || '')}" /></div>
          <div class="field">
            <label>Profile Image URL</label>
            <input name="profile_image_url" id="profile-img-url" value="${esc(info.profile_image_url || 'assets/profile.jpg')}" />
            <div class="upload-row">
              <input type="file" id="profile-img-file" class="file-input-hidden" accept="image/jpeg,image/png,image/webp,image/gif" />
              <button type="button" class="btn btn-secondary btn-sm" id="profile-img-upload-btn">Upload Photo</button>
              <span class="upload-hint" id="profile-img-status">Max 5 MB (JPG/PNG/WebP)</span>
            </div>
          </div>
        </div>
        <div class="admin-form-grid">
          <div class="field">
            <label>Resume URL (PDF)</label>
            <input name="resume_url" id="resume-url-input" value="${esc(info.resume_url || 'assets/resume.pdf')}" />
            <div class="upload-row">
              <input type="file" id="resume-file-input" class="file-input-hidden" accept="application/pdf" />
              <button type="button" class="btn btn-secondary btn-sm" id="resume-upload-btn">Upload Resume PDF</button>
              <span class="upload-hint" id="resume-upload-status">Max 10 MB (.pdf)</span>
            </div>
          </div>
          <div class="field"><label>GitHub URL</label><input name="github_url" type="url" value="${esc(info.github_url || '')}" /></div>
        </div>
        <div class="field"><label>LinkedIn URL</label><input name="linkedin_url" type="url" value="${esc(info.linkedin_url || '')}" /></div>
        <div class="field"><label>Professional Summary *</label><textarea name="professional_summary" required style="min-height:110px;">${esc(info.professional_summary || '')}</textarea></div>
        <div class="field"><label>About Introduction</label><textarea name="about_intro">${esc(info.about_intro || '')}</textarea></div>
        <button type="submit" class="btn btn-primary" id="save-profile-btn"><span>Save Personal Info</span></button>
      </form>`;

    document.getElementById('personal-info-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const saveBtn = document.getElementById('save-profile-btn');
      if (saveBtn) saveBtn.disabled = true;
      try {
        await db.upsertPersonalInfo({
          id: info.id || undefined,
          full_name: String(fd.get('full_name') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          professional_title: String(fd.get('professional_title') || '').trim(),
          tagline: String(fd.get('tagline') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          profile_image_url: String(fd.get('profile_image_url') || '').trim(),
          resume_url: String(fd.get('resume_url') || '').trim(),
          github_url: String(fd.get('github_url') || '').trim(),
          linkedin_url: String(fd.get('linkedin_url') || '').trim(),
          professional_summary: String(fd.get('professional_summary') || '').trim(),
          about_intro: String(fd.get('about_intro') || '').trim(),
          is_published: true,
        });
        showToast('Personal information saved.');
        renderPersonalInfoForm();
      } catch (err) {
        showGlobalError(err?.message || 'Failed to save profile.');
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });

    // Wire Supabase Storage uploads for Profile Photo & Resume PDF
    function bindStorageUpload({ fileId, btnId, statusId, urlId, folder, okMsg }) {
      const fileEl = document.getElementById(fileId);
      const btnEl = document.getElementById(btnId);
      const statusEl = document.getElementById(statusId);
      const urlEl = document.getElementById(urlId);
      btnEl?.addEventListener('click', () => fileEl?.click());
      fileEl?.addEventListener('change', async () => {
        const file = fileEl.files?.[0];
        if (!file) return;
        btnEl.disabled = true;
        if (statusEl) statusEl.textContent = 'Uploading to Supabase Storage...';
        try {
          const res = await db.uploadAsset(folder, file);
          if (urlEl) urlEl.value = res.publicUrl;
          if (statusEl) statusEl.textContent = 'Uploaded! Click Save Personal Info.';
          showToast(okMsg);
        } catch (err) {
          if (statusEl) statusEl.textContent = err?.message || 'Upload failed.';
          showToast(err?.message || 'Upload failed.', 4500);
        } finally {
          btnEl.disabled = false;
          fileEl.value = '';
        }
      });
    }

    bindStorageUpload({
      fileId: 'profile-img-file',
      btnId: 'profile-img-upload-btn',
      statusId: 'profile-img-status',
      urlId: 'profile-img-url',
      folder: 'profile',
      okMsg: 'Profile photograph uploaded. Save to publish.',
    });
    bindStorageUpload({
      fileId: 'resume-file-input',
      btnId: 'resume-upload-btn',
      statusId: 'resume-upload-status',
      urlId: 'resume-url-input',
      folder: 'resume',
      okMsg: 'Resume PDF uploaded. Save to publish.',
    });
  }

  boot();
})();
