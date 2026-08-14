/* ==========================================================================
   IntegraServ — app.js
   Site público + painel administrativo, conteúdo salvo na nuvem (Netlify
   Blobs) via /api/content e /api/images. Qualquer edição feita e salva no
   painel fica visível para todos os visitantes do link.
   ========================================================================== */
(() => {
  "use strict";

  const STATE = {
    content: null,
    galleryFilter: "all",
    testimonialIndex: 0,
    lightboxPhotos: [],
    lightboxIndex: 0,
    adminCategoryForPhotos: null,
  };

  const ADMIN_SESSION_KEY = "integraserv_admin_pw";

  /* ------------------------------------------------------------------ */
  /* Helpers gerais                                                      */
  /* ------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $all = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (str) => String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (prefix = "id") => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  function toast(message, type = "info") {
    const container = $("#toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type === "error" ? "toast-error" : type === "success" ? "toast-success" : ""}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function getAdminPassword() {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) || "";
  }

  /* ------------------------------------------------------------------ */
  /* API                                                                  */
  /* ------------------------------------------------------------------ */
  async function apiGetContent() {
    const res = await fetch("/api/content");
    if (!res.ok) throw new Error("Não foi possível carregar o conteúdo do site.");
    return res.json();
  }

  async function apiSaveContent(content) {
    const res = await fetch("/api/content", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": getAdminPassword() },
      body: JSON.stringify(content),
    });
    if (res.status === 401) throw new Error("UNAUTHORIZED");
    if (!res.ok) throw new Error("Falha ao salvar. Tente novamente.");
    return res.json();
  }

  async function apiLogin(password) {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return !!data.ok;
  }

  async function apiUploadImage(dataBase64, contentType) {
    const res = await fetch("/api/images", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": getAdminPassword() },
      body: JSON.stringify({ dataBase64, contentType }),
    });
    if (res.status === 401) throw new Error("UNAUTHORIZED");
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Falha ao enviar imagem.");
    }
    return res.json(); // { id, url }
  }

  function compressImage(file, maxDim = 1600, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Arquivo não é uma imagem válida."));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) { height = Math.round((height * maxDim) / width); width = maxDim; }
            else { width = Math.round((width * maxDim) / height); height = maxDim; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          resolve({ dataBase64: dataUrl.split(",")[1], contentType: "image/jpeg" });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadFileAsImage(file) {
    const { dataBase64, contentType } = await compressImage(file);
    return apiUploadImage(dataBase64, contentType);
  }

  function imageUrl(imageId) {
    return imageId ? `/api/images?id=${encodeURIComponent(imageId)}` : "";
  }

  /* ------------------------------------------------------------------ */
  /* Persistência (salvar tudo)                                          */
  /* ------------------------------------------------------------------ */
  let saveTimer = null;
  async function saveContent({ silent = false } = {}) {
    const statusEl = $("#admin-save-status");
    if (statusEl) { statusEl.textContent = "Salvando…"; statusEl.className = "admin-save-status is-saving"; }
    try {
      const saved = await apiSaveContent(STATE.content);
      STATE.content = saved;
      if (statusEl) { statusEl.textContent = "Tudo salvo"; statusEl.className = "admin-save-status"; }
      if (!silent) toast("Alterações salvas com sucesso.", "success");
      renderPublicSite();
      renderAdminDashboard();
    } catch (err) {
      if (statusEl) { statusEl.textContent = "Erro ao salvar"; statusEl.className = "admin-save-status is-error"; }
      if (err.message === "UNAUTHORIZED") {
        toast("Sua sessão expirou. Faça login novamente.", "error");
        logoutAdmin();
      } else {
        toast(err.message || "Erro ao salvar.", "error");
      }
      throw err;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Renderização — SITE PÚBLICO                                         */
  /* ------------------------------------------------------------------ */
  function renderPublicSite() {
    const c = STATE.content;
    if (!c) return;

    // Marca / logo
    if (c.brand?.logoImageId) {
      $("#logo-img").src = imageUrl(c.brand.logoImageId);
      $("#logo-img").classList.remove("hidden");
      $("#logo-default").classList.add("hidden");
    } else {
      $("#logo-img").classList.add("hidden");
      $("#logo-default").classList.remove("hidden");
    }

    // Hero
    $("#hero-eyebrow").textContent = c.hero.eyebrow || "";
    $("#hero-title").textContent = c.hero.title || "";
    $("#hero-subtitle").textContent = c.hero.subtitle || "";
    const heroBg = $("#hero-bg-img");
    const coverImg = $("#hero-cover-img");
    const coverFallback = $("#hero-cover-fallback");
    if (c.brand?.coverImageId) {
      const url = imageUrl(c.brand.coverImageId);
      heroBg.style.backgroundImage = `url(${url})`;
      coverImg.src = url;
      coverImg.classList.remove("hidden");
      coverFallback.classList.add("hidden");
    } else {
      heroBg.style.backgroundImage = "";
      coverImg.classList.add("hidden");
      coverFallback.classList.remove("hidden");
    }

    const waLink = whatsappLink(c.contact.whatsapp, "Olá! Vi o catálogo da IntegraServ e gostaria de saber mais.");
    ["#hero-whatsapp-btn", "#whatsapp-cta-header", "#whatsapp-cta-mobile", "#whatsapp-float", "#contact-whatsapp-row", "#footer-whatsapp"].forEach((sel) => {
      const el = $(sel);
      if (el) el.href = waLink;
    });

    // Stats
    $("#stats-strip").innerHTML = (c.stats || [])
      .map((s) => `<div class="spec-item"><span class="spec-value">${esc(s.value)}</span><span class="spec-label">${esc(s.label)}</span></div>`)
      .join("");

    // Quem somos
    $("#about-text-main").textContent = c.about.main || "";
    $("#about-mission").textContent = c.about.mission || "";
    $("#about-vision").textContent = c.about.vision || "";
    $("#values-list").innerHTML = (c.about.values || []).map((v) => `<li>${esc(v)}</li>`).join("");

    // Serviços
    $("#services-grid").innerHTML = (c.services || [])
      .map((s, i) => `
        <div class="service-card" data-service-id="${esc(s.id)}">
          ${s.imageId ? `<img class="service-thumb" src="${imageUrl(s.imageId)}" alt="${esc(s.name)}">` : ""}
          <span class="service-plate">Nº ${String(i + 1).padStart(3, "0")}</span>
          <span class="service-icon">${esc(s.icon || "🔧")}</span>
          <h3>${esc(s.name)}</h3>
          <p>${esc(s.description)}</p>
        </div>`)
      .join("");
    $all(".service-card", $("#services-grid")).forEach((card) => {
      card.addEventListener("click", () => {
        STATE.galleryFilter = card.dataset.serviceId;
        document.getElementById("galeria").scrollIntoView({ behavior: "smooth" });
        renderGallery();
      });
    });

    // Formulário de contato: opções de serviço
    $("#cf-service").innerHTML =
      `<option value="">Selecione (opcional)</option>` + (c.services || []).map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join("");

    renderGallery();

    // Como trabalhamos
    $("#process-list").innerHTML = (c.process || [])
      .map((p, i) => `
        <div class="process-step reveal" style="--reveal-delay:${i * 80}ms">
          <span class="process-num">${String(i + 1).padStart(2, "0")}</span>
          <h3>${esc(p.title)}</h3>
          <p>${esc(p.description)}</p>
        </div>`)
      .join("");

    // Área de atuação
    $("#coverage-text").textContent = c.coverage.intro || "";
    $("#coverage-chips").innerHTML = (c.coverage.places || []).map((p) => `<span class="coverage-chip">${esc(p)}</span>`).join("");

    // Depoimentos
    renderTestimonials();

    // Contato
    $("#contact-whatsapp-text").textContent = c.contact.phone || c.contact.whatsapp || "";
    $("#contact-phone-row").href = c.contact.phone ? `tel:${c.contact.phone.replace(/\D/g, "")}` : "#";
    $("#contact-phone-text").textContent = c.contact.phone || "";
    $("#contact-email-row").href = c.contact.email ? `mailto:${c.contact.email}` : "#";
    $("#contact-email-text").textContent = c.contact.email || "";
    const igHandle = (c.contact.instagram || "").replace(/^@/, "");
    const igUrl = igHandle ? (igHandle.startsWith("http") ? igHandle : `https://instagram.com/${igHandle}`) : "#";
    $("#contact-instagram-row").href = igUrl;
    $("#contact-instagram-text").textContent = c.contact.instagram || "";
    $("#footer-instagram").href = igUrl;
    $("#contact-address-text").textContent = c.contact.address || "";
    $("#contact-hours-text").textContent = c.contact.hours || "";
    $("#footer-email").href = c.contact.email ? `mailto:${c.contact.email}` : "#";

    $("#footer-year").textContent = new Date().getFullYear();

    observeReveals();
  }

  function whatsappLink(number, message) {
    const digits = (number || "").replace(/\D/g, "");
    const text = encodeURIComponent(message || "");
    return digits ? `https://wa.me/${digits}?text=${text}` : "#";
  }

  /* ---------------- Galeria + Lightbox ---------------- */
  function renderGallery() {
    const c = STATE.content;
    const categories = c.gallery.categories || [];
    const photos = c.gallery.photos || [];

    const filters = [{ id: "all", name: "Todos" }, ...categories];
    $("#gallery-filters").innerHTML = filters
      .map((f) => `<button class="gallery-filter-btn ${STATE.galleryFilter === f.id ? "is-active" : ""}" data-filter="${esc(f.id)}">${esc(f.name)}</button>`)
      .join("");
    $all(".gallery-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => { STATE.galleryFilter = btn.dataset.filter; renderGallery(); });
    });

    const filtered = STATE.galleryFilter === "all" ? photos : photos.filter((p) => p.categoryId === STATE.galleryFilter);
    STATE.lightboxPhotos = filtered;

    $("#gallery-grid").innerHTML = filtered
      .map((p, i) => `
        <div class="gallery-item" data-index="${i}">
          <img src="${imageUrl(p.imageId)}" alt="${esc(p.caption || "")}" loading="lazy">
          ${p.caption ? `<span class="gallery-item-caption">${esc(p.caption)}</span>` : ""}
        </div>`)
      .join("");
    $("#gallery-empty").classList.toggle("hidden", filtered.length > 0);

    $all(".gallery-item").forEach((item) => {
      item.addEventListener("click", () => openLightbox(parseInt(item.dataset.index, 10)));
    });
  }

  function openLightbox(index) {
    STATE.lightboxIndex = index;
    updateLightbox();
    $("#lightbox").classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }
  function closeLightbox() {
    $("#lightbox").classList.add("hidden");
    document.body.style.overflow = "";
  }
  function updateLightbox() {
    const photos = STATE.lightboxPhotos;
    if (!photos.length) return;
    const photo = photos[STATE.lightboxIndex];
    $("#lightbox-img").src = imageUrl(photo.imageId);
    $("#lightbox-img").alt = photo.caption || "";
    $("#lightbox-caption").textContent = photo.caption || "";
    $("#lightbox-counter").textContent = `${STATE.lightboxIndex + 1} / ${photos.length}`;
  }
  function lightboxNav(delta) {
    const len = STATE.lightboxPhotos.length;
    if (!len) return;
    STATE.lightboxIndex = (STATE.lightboxIndex + delta + len) % len;
    updateLightbox();
  }

  /* ---------------- Depoimentos ---------------- */
  function renderTestimonials() {
    const items = STATE.content.testimonials || [];
    $("#testimonial-track").innerHTML = items
      .map((t) => `
        <div class="testimonial-slide">
          <div class="testimonial-card">
            <div class="testimonial-stars">${"★".repeat(Math.max(1, Math.min(5, t.rating || 5)))}</div>
            <p class="testimonial-text">"${esc(t.text)}"</p>
            <div class="testimonial-author">${esc(t.name)}</div>
            <div class="testimonial-role">${esc(t.role || "")}</div>
          </div>
        </div>`)
      .join("");
    $("#testimonial-dots").innerHTML = items.map((_, i) => `<button class="testimonial-dot ${i === STATE.testimonialIndex ? "is-active" : ""}" data-index="${i}" aria-label="Ir para depoimento ${i + 1}"></button>`).join("");
    $all(".testimonial-dot").forEach((dot) => dot.addEventListener("click", () => { STATE.testimonialIndex = parseInt(dot.dataset.index, 10); updateTestimonialPosition(); }));
    updateTestimonialPosition();
  }
  function updateTestimonialPosition() {
    const track = $("#testimonial-track");
    if (!track) return;
    track.style.transform = `translateX(-${STATE.testimonialIndex * 100}%)`;
    $all(".testimonial-dot").forEach((dot, i) => dot.classList.toggle("is-active", i === STATE.testimonialIndex));
  }
  function testimonialNav(delta) {
    const len = (STATE.content.testimonials || []).length;
    if (!len) return;
    STATE.testimonialIndex = (STATE.testimonialIndex + delta + len) % len;
    updateTestimonialPosition();
  }

  /* ---------------- Scroll reveal + nav ativa ---------------- */
  let revealObserver = null;
  function observeReveals() {
    if (revealObserver) revealObserver.disconnect();
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) entry.target.classList.add("is-visible"); });
    }, { threshold: 0.12 });
    $all(".reveal").forEach((el) => revealObserver.observe(el));
  }

  function setupScrollNav() {
    const sections = $all("main section[id]");
    const navLinks = $all("[data-nav-link]");
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${entry.target.id}`));
        }
      });
    }, { threshold: 0.4, rootMargin: "-80px 0px -50% 0px" });
    sections.forEach((s) => spy.observe(s));

    navLinks.forEach((a) => a.addEventListener("click", () => { $("#mobile-nav").classList.remove("is-open"); $("#hamburger-btn").classList.remove("is-open"); }));
  }

  /* ------------------------------------------------------------------ */
  /* PAINEL ADMINISTRATIVO                                               */
  /* ------------------------------------------------------------------ */
  function openAdmin() {
    $("#site-view").classList.add("hidden");
    $("#admin-view").classList.remove("hidden");
    document.body.style.overflow = "";
    renderAdminAll();
  }
  function closeAdminToSite() {
    $("#admin-view").classList.add("hidden");
    $("#site-view").classList.remove("hidden");
  }
  function logoutAdmin() {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    closeAdminToSite();
  }

  function switchAdminTab(tab) {
    $all(".admin-tab-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === tab));
    $all(".admin-tab-panel").forEach((p) => p.classList.toggle("is-active", p.dataset.tabPanel === tab));
    $("#admin-sidebar").classList.remove("is-open");
  }

  function renderAdminAll() {
    renderAdminDashboard();
    fillTextsForm();
    renderServiceAdminList();
    renderPhotoCategorySelect();
    renderAdminPhotoGrid();
    renderTestimonialAdminList();
    fillContactAdminForm();
    renderAppearanceTab();
  }

  function renderAdminDashboard() {
    const c = STATE.content;
    $("#stat-total-photos").textContent = (c.gallery.photos || []).length;
    $("#stat-total-services").textContent = (c.services || []).length;
    $("#stat-total-testimonials").textContent = (c.testimonials || []).length;
    const updated = c.meta?.updatedAt ? new Date(c.meta.updatedAt) : null;
    $("#stat-updated").textContent = updated ? updated.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
  }

  /* ---------------- Textos ---------------- */
  function fillTextsForm() {
    const c = STATE.content;
    $("#txt-eyebrow").value = c.hero.eyebrow || "";
    $("#txt-title").value = c.hero.title || "";
    $("#txt-subtitle").value = c.hero.subtitle || "";
    $("#txt-about").value = c.about.main || "";
    $("#txt-mission").value = c.about.mission || "";
    $("#txt-vision").value = c.about.vision || "";
    $("#txt-coverage-intro").value = c.coverage.intro || "";
    renderStatsEditor();
    renderChipEditor("values-chip-list", c.about.values || []);
    renderChipEditor("coverage-chip-list", c.coverage.places || []);
    renderProcessEditor();
  }

  function renderStatsEditor() {
    const stats = STATE.content.stats || [];
    $("#stats-editor").innerHTML = stats
      .map((s, i) => `
        <div class="stat-edit-row">
          <input type="text" data-stat="${i}" data-field="value" value="${esc(s.value)}" placeholder="Ex: 500+">
          <input type="text" data-stat="${i}" data-field="label" value="${esc(s.label)}" placeholder="Ex: Serviços concluídos">
        </div>`)
      .join("");
  }

  function renderChipEditor(listId, items) {
    $(`#${listId}`).innerHTML = items
      .map((v, i) => `<span class="chip">${esc(v)}<button type="button" data-chip-remove="${i}">✕</button></span>`)
      .join("");
  }

  function renderProcessEditor() {
    const steps = STATE.content.process || [];
    $("#process-editor").innerHTML = steps
      .map((s, i) => `
        <div class="process-edit-card" data-index="${i}">
          <div class="process-edit-fields">
            <input type="text" data-process="${i}" data-field="title" value="${esc(s.title)}" placeholder="Título da etapa">
            <textarea rows="2" data-process="${i}" data-field="description" placeholder="Descrição">${esc(s.description)}</textarea>
          </div>
          <button type="button" class="process-edit-remove" data-remove-process="${i}" aria-label="Remover etapa">✕</button>
        </div>`)
      .join("");
  }

  function collectTextsFormIntoContent() {
    const c = STATE.content;
    c.hero.eyebrow = $("#txt-eyebrow").value.trim();
    c.hero.title = $("#txt-title").value.trim();
    c.hero.subtitle = $("#txt-subtitle").value.trim();
    c.about.main = $("#txt-about").value.trim();
    c.about.mission = $("#txt-mission").value.trim();
    c.about.vision = $("#txt-vision").value.trim();
    c.coverage.intro = $("#txt-coverage-intro").value.trim();
    $all("[data-stat]").forEach((input) => {
      const idx = parseInt(input.dataset.stat, 10);
      const field = input.dataset.field;
      if (c.stats[idx]) c.stats[idx][field] = input.value.trim();
    });
    $all("[data-process]").forEach((input) => {
      const idx = parseInt(input.dataset.process, 10);
      const field = input.dataset.field;
      if (c.process[idx]) c.process[idx][field] = input.value.trim();
    });
  }

  /* ---------------- Serviços ---------------- */
  function renderServiceAdminList() {
    const services = STATE.content.services || [];
    $("#service-admin-list").innerHTML = services
      .map((s, i) => `
        <div class="category-admin-card" data-index="${i}">
          <button type="button" class="category-thumb-btn" data-service-thumb="${i}">
            ${s.imageId ? `<img src="${imageUrl(s.imageId)}" alt="">` : "📷"}
          </button>
          <div class="category-fields">
            <div class="category-fields-row">
              <input type="text" data-service-field="icon" data-index="${i}" value="${esc(s.icon)}" placeholder="⚡" maxlength="4">
              <input type="text" data-service-field="name" data-index="${i}" value="${esc(s.name)}" placeholder="Nome do serviço">
            </div>
            <textarea rows="2" data-service-field="description" data-index="${i}" placeholder="Descrição curta">${esc(s.description)}</textarea>
          </div>
          <div class="category-actions">
            <button type="button" class="btn btn-outline btn-sm" data-save-service="${i}">Salvar</button>
            <button type="button" class="btn btn-ghost btn-sm" data-remove-service="${i}">Remover</button>
          </div>
        </div>`)
      .join("");
  }

  async function saveServiceEdits(index) {
    const card = $(`.category-admin-card[data-index="${index}"]`);
    const s = STATE.content.services[index];
    s.icon = $(`[data-service-field="icon"][data-index="${index}"]`, card).value.trim() || "🔧";
    s.name = $(`[data-service-field="name"][data-index="${index}"]`, card).value.trim();
    s.description = $(`[data-service-field="description"][data-index="${index}"]`, card).value.trim();
    // Mantém a categoria de galeria com o mesmo nome do serviço
    const galCat = STATE.content.gallery.categories.find((g) => g.id === s.id);
    if (galCat) galCat.name = s.name;
    try {
      await saveContent({ silent: true });
      toast(`"${s.name}" salvo.`, "success");
      renderServiceAdminList();
      renderPhotoCategorySelect();
    } catch { /* toast já emitido em saveContent */ }
  }

  async function addNewService() {
    const id = uid("svc");
    STATE.content.services.push({ id, icon: "🔧", name: "Novo Serviço", description: "Descrição do serviço.", imageId: null });
    STATE.content.gallery.categories.push({ id, name: "Novo Serviço" });
    await saveContent({ silent: true });
    renderServiceAdminList();
    renderPhotoCategorySelect();
    toast("Serviço adicionado. Edite o nome e a descrição.", "success");
  }

  async function removeService(index) {
    const s = STATE.content.services[index];
    if (!confirm(`Remover o serviço "${s.name}"? As fotos associadas a ele também serão removidas da galeria.`)) return;
    STATE.content.services.splice(index, 1);
    STATE.content.gallery.categories = STATE.content.gallery.categories.filter((g) => g.id !== s.id);
    STATE.content.gallery.photos = STATE.content.gallery.photos.filter((p) => p.categoryId !== s.id);
    await saveContent({ silent: true });
    renderServiceAdminList();
    renderPhotoCategorySelect();
    renderAdminPhotoGrid();
    toast("Serviço removido.", "success");
  }

  async function uploadServiceThumb(index, file) {
    try {
      const { id } = await uploadFileAsImage(file);
      STATE.content.services[index].imageId = id;
      await saveContent({ silent: true });
      renderServiceAdminList();
      toast("Imagem do serviço atualizada.", "success");
    } catch (err) {
      toast(err.message || "Falha ao enviar imagem.", "error");
    }
  }

  /* ---------------- Galeria (admin) ---------------- */
  function renderPhotoCategorySelect() {
    const categories = STATE.content.gallery.categories || [];
    if (!STATE.adminCategoryForPhotos && categories.length) STATE.adminCategoryForPhotos = categories[0].id;
    $("#photo-category-select").innerHTML = categories.map((c) => `<option value="${esc(c.id)}" ${c.id === STATE.adminCategoryForPhotos ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  }

  function renderAdminPhotoGrid() {
    const catId = STATE.adminCategoryForPhotos;
    const photos = (STATE.content.gallery.photos || []).filter((p) => p.categoryId === catId);
    $("#admin-photo-grid").innerHTML = photos
      .map((p) => `
        <div class="admin-photo-card" data-photo-id="${esc(p.id)}">
          <img src="${imageUrl(p.imageId)}" alt="${esc(p.caption || "")}">
          <div class="admin-photo-overlay">
            <button type="button" class="admin-photo-remove" data-remove-photo="${esc(p.id)}" aria-label="Remover foto">✕</button>
          </div>
        </div>`)
      .join("");
    $("#admin-photo-empty").classList.toggle("hidden", photos.length > 0);
  }

  async function addPhotosFromFiles(files) {
    const catId = STATE.adminCategoryForPhotos;
    if (!catId) { toast("Crie um serviço antes de adicionar fotos.", "error"); return; }
    const fileArr = Array.from(files);
    if (!fileArr.length) return;
    $("#upload-progress-wrap").classList.remove("hidden");
    let done = 0;
    for (const file of fileArr) {
      $("#upload-progress-label").textContent = `Enviando ${done + 1} de ${fileArr.length}…`;
      try {
        const { id } = await uploadFileAsImage(file);
        STATE.content.gallery.photos.push({ id: uid("photo"), categoryId: catId, imageId: id, caption: "" });
      } catch (err) {
        toast(`Falha ao enviar ${file.name}: ${err.message}`, "error");
      }
      done += 1;
      $("#upload-progress-fill").style.width = `${Math.round((done / fileArr.length) * 100)}%`;
    }
    try {
      await saveContent({ silent: true });
      toast(`${done} foto(s) adicionada(s).`, "success");
    } catch { /* toast já emitido */ }
    $("#upload-progress-wrap").classList.add("hidden");
    $("#upload-progress-fill").style.width = "0%";
    renderAdminPhotoGrid();
  }

  async function removePhoto(photoId) {
    if (!confirm("Remover esta foto?")) return;
    STATE.content.gallery.photos = STATE.content.gallery.photos.filter((p) => p.id !== photoId);
    await saveContent({ silent: true });
    renderAdminPhotoGrid();
    toast("Foto removida.", "success");
  }

  /* ---------------- Depoimentos (admin) ---------------- */
  function renderTestimonialAdminList() {
    const items = STATE.content.testimonials || [];
    $("#testimonial-admin-list").innerHTML = items
      .map((t, i) => `
        <div class="testimonial-admin-card" data-index="${i}">
          <div class="row">
            <input type="text" data-t-field="name" data-index="${i}" value="${esc(t.name)}" placeholder="Nome do cliente">
            <input type="text" data-t-field="role" data-index="${i}" value="${esc(t.role || "")}" placeholder="Cargo / tipo de cliente">
            <select data-t-field="rating" data-index="${i}" style="max-width:90px">
              ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${t.rating === n ? "selected" : ""}>${n} ★</option>`).join("")}
            </select>
          </div>
          <textarea rows="2" data-t-field="text" data-index="${i}" placeholder="Depoimento do cliente">${esc(t.text)}</textarea>
          <div class="testimonial-admin-card-foot">
            <button type="button" class="btn btn-outline btn-sm" data-save-testimonial="${i}">Salvar</button>
            <button type="button" class="testimonial-remove-btn" data-remove-testimonial="${i}">Remover depoimento</button>
          </div>
        </div>`)
      .join("");
  }

  async function saveTestimonialEdits(index) {
    const card = $(`.testimonial-admin-card[data-index="${index}"]`);
    const t = STATE.content.testimonials[index];
    t.name = $(`[data-t-field="name"][data-index="${index}"]`, card).value.trim();
    t.role = $(`[data-t-field="role"][data-index="${index}"]`, card).value.trim();
    t.rating = parseInt($(`[data-t-field="rating"][data-index="${index}"]`, card).value, 10);
    t.text = $(`[data-t-field="text"][data-index="${index}"]`, card).value.trim();
    try {
      await saveContent({ silent: true });
      toast("Depoimento salvo.", "success");
    } catch { /* já tratado */ }
  }

  async function addNewTestimonial() {
    STATE.content.testimonials.push({ name: "Nome do Cliente", role: "", text: "Escreva aqui o depoimento do cliente.", rating: 5 });
    await saveContent({ silent: true });
    renderTestimonialAdminList();
  }

  async function removeTestimonial(index) {
    if (!confirm("Remover este depoimento?")) return;
    STATE.content.testimonials.splice(index, 1);
    await saveContent({ silent: true });
    renderTestimonialAdminList();
    toast("Depoimento removido.", "success");
  }

  /* ---------------- Contato (admin) ---------------- */
  function fillContactAdminForm() {
    const c = STATE.content.contact;
    $("#ct-whatsapp").value = c.whatsapp || "";
    $("#ct-phone").value = c.phone || "";
    $("#ct-instagram").value = c.instagram || "";
    $("#ct-email").value = c.email || "";
    $("#ct-address").value = c.address || "";
    $("#ct-hours").value = c.hours || "";
  }

  /* ---------------- Aparência (admin) ---------------- */
  function renderAppearanceTab() {
    const brand = STATE.content.brand || {};
    const logoImg = $("#logo-preview-img"), logoEmpty = $("#logo-preview-empty");
    if (brand.logoImageId) { logoImg.src = imageUrl(brand.logoImageId); logoImg.classList.remove("hidden"); logoEmpty.classList.add("hidden"); }
    else { logoImg.classList.add("hidden"); logoEmpty.classList.remove("hidden"); }

    const coverImg = $("#cover-preview-img"), coverEmpty = $("#cover-preview-empty");
    if (brand.coverImageId) { coverImg.src = imageUrl(brand.coverImageId); coverImg.classList.remove("hidden"); coverEmpty.classList.add("hidden"); }
    else { coverImg.classList.add("hidden"); coverEmpty.classList.remove("hidden"); }
  }

  /* ------------------------------------------------------------------ */
  /* EVENTOS                                                              */
  /* ------------------------------------------------------------------ */
  function setupPublicEvents() {
    $("#hamburger-btn").addEventListener("click", () => {
      $("#hamburger-btn").classList.toggle("is-open");
      $("#mobile-nav").classList.toggle("is-open");
    });

    $("#scroll-cue")?.addEventListener("click", () => document.getElementById("quem-somos").scrollIntoView({ behavior: "smooth" }));

    // Lightbox
    $("#lightbox-close").addEventListener("click", closeLightbox);
    $("#lightbox-prev").addEventListener("click", () => lightboxNav(-1));
    $("#lightbox-next").addEventListener("click", () => lightboxNav(1));
    document.addEventListener("keydown", (e) => {
      if ($("#lightbox").classList.contains("hidden")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") lightboxNav(-1);
      if (e.key === "ArrowRight") lightboxNav(1);
    });

    // Testemunhos
    $("#testimonial-prev").addEventListener("click", () => testimonialNav(-1));
    $("#testimonial-next").addEventListener("click", () => testimonialNav(1));

    // Formulário de contato
    $("#cf-send-whatsapp").addEventListener("click", () => {
      const name = $("#cf-name").value.trim(), phone = $("#cf-phone").value.trim(), service = $("#cf-service").value, msg = $("#cf-message").value.trim();
      if (!name || !phone) { toast("Preencha nome e telefone.", "error"); return; }
      const lines = [`Olá! Meu nome é ${name}.`, phone ? `Meu telefone: ${phone}` : "", service ? `Serviço de interesse: ${service}` : "", msg ? `Mensagem: ${msg}` : ""].filter(Boolean);
      window.open(whatsappLink(STATE.content.contact.whatsapp, lines.join("\n")), "_blank");
    });
    $("#cf-send-email").addEventListener("click", () => {
      const name = $("#cf-name").value.trim(), phone = $("#cf-phone").value.trim(), service = $("#cf-service").value, msg = $("#cf-message").value.trim();
      if (!name || !phone) { toast("Preencha nome e telefone.", "error"); return; }
      const subject = encodeURIComponent(`Orçamento — ${name}`);
      const body = encodeURIComponent(`Nome: ${name}\nTelefone: ${phone}\nServiço de interesse: ${service}\n\nMensagem:\n${msg}`);
      window.location.href = `mailto:${STATE.content.contact.email}?subject=${subject}&body=${body}`;
    });

    // Admin: abrir modal de login
    $("#open-admin-btn").addEventListener("click", () => {
      if (getAdminPassword()) { openAdmin(); return; }
      $("#admin-login-modal").classList.remove("hidden");
      $("#admin-password-input").focus();
    });
    $all("[data-close-modal]").forEach((el) => el.addEventListener("click", () => $("#admin-login-modal").classList.add("hidden")));

    $("#admin-login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const password = $("#admin-password-input").value;
      const ok = await apiLogin(password);
      if (ok) {
        sessionStorage.setItem(ADMIN_SESSION_KEY, password);
        $("#admin-login-error").classList.add("hidden");
        $("#admin-login-modal").classList.add("hidden");
        $("#admin-password-input").value = "";
        openAdmin();
      } else {
        $("#admin-login-error").classList.remove("hidden");
      }
    });
  }

  function setupAdminEvents() {
    $("#admin-mobile-menu-btn").addEventListener("click", () => $("#admin-sidebar").classList.toggle("is-open"));
    $all(".admin-tab-btn").forEach((btn) => btn.addEventListener("click", () => switchAdminTab(btn.dataset.tab)));
    $("#admin-view-site-btn").addEventListener("click", closeAdminToSite);
    $("#admin-logout-btn").addEventListener("click", () => { if (confirm("Sair do painel administrativo?")) logoutAdmin(); });

    // Textos
    $("#texts-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      collectTextsFormIntoContent();
      try { await saveContent(); } catch { /* tratado */ }
    });
    $("#values-chip-input").addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const val = e.target.value.trim();
      if (!val) return;
      STATE.content.about.values.push(val);
      e.target.value = "";
      renderChipEditor("values-chip-list", STATE.content.about.values);
    });
    $("#values-chip-list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-chip-remove]");
      if (!btn) return;
      STATE.content.about.values.splice(parseInt(btn.dataset.chipRemove, 10), 1);
      renderChipEditor("values-chip-list", STATE.content.about.values);
    });
    $("#coverage-chip-input").addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const val = e.target.value.trim();
      if (!val) return;
      STATE.content.coverage.places.push(val);
      e.target.value = "";
      renderChipEditor("coverage-chip-list", STATE.content.coverage.places);
    });
    $("#coverage-chip-list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-chip-remove]");
      if (!btn) return;
      STATE.content.coverage.places.splice(parseInt(btn.dataset.chipRemove, 10), 1);
      renderChipEditor("coverage-chip-list", STATE.content.coverage.places);
    });
    $("#add-process-step-btn").addEventListener("click", () => {
      STATE.content.process.push({ title: "Nova Etapa", description: "Descreva esta etapa do processo." });
      renderProcessEditor();
    });
    $("#process-editor").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-process]");
      if (!btn) return;
      STATE.content.process.splice(parseInt(btn.dataset.removeProcess, 10), 1);
      renderProcessEditor();
    });

    // Serviços
    $("#add-service-btn").addEventListener("click", addNewService);
    $("#service-admin-list").addEventListener("click", (e) => {
      const save = e.target.closest("[data-save-service]");
      const remove = e.target.closest("[data-remove-service]");
      const thumb = e.target.closest("[data-service-thumb]");
      if (save) saveServiceEdits(parseInt(save.dataset.saveService, 10));
      if (remove) removeService(parseInt(remove.dataset.removeService, 10));
      if (thumb) {
        const idx = parseInt(thumb.dataset.serviceThumb, 10);
        const input = document.createElement("input");
        input.type = "file"; input.accept = "image/*"; input.hidden = true;
        input.addEventListener("change", () => { if (input.files[0]) uploadServiceThumb(idx, input.files[0]); });
        document.body.appendChild(input); input.click(); input.remove();
      }
    });

    // Galeria
    $("#photo-category-select").addEventListener("change", (e) => { STATE.adminCategoryForPhotos = e.target.value; renderAdminPhotoGrid(); });
    $("#add-photos-btn").addEventListener("click", () => $("#photo-file-input").click());
    $("#photo-file-input").addEventListener("change", (e) => { addPhotosFromFiles(e.target.files); e.target.value = ""; });
    $("#admin-photo-grid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-photo]");
      if (btn) removePhoto(btn.dataset.removePhoto);
    });

    // Depoimentos
    $("#add-testimonial-btn").addEventListener("click", addNewTestimonial);
    $("#testimonial-admin-list").addEventListener("click", (e) => {
      const save = e.target.closest("[data-save-testimonial]");
      const remove = e.target.closest("[data-remove-testimonial]");
      if (save) saveTestimonialEdits(parseInt(save.dataset.saveTestimonial, 10));
      if (remove) removeTestimonial(parseInt(remove.dataset.removeTestimonial, 10));
    });

    // Contato
    $("#contact-form-admin").addEventListener("submit", async (e) => {
      e.preventDefault();
      const c = STATE.content.contact;
      c.whatsapp = $("#ct-whatsapp").value.trim();
      c.phone = $("#ct-phone").value.trim();
      c.instagram = $("#ct-instagram").value.trim();
      c.email = $("#ct-email").value.trim();
      c.address = $("#ct-address").value.trim();
      c.hours = $("#ct-hours").value.trim();
      try { await saveContent(); } catch { /* tratado */ }
    });

    // Aparência
    $("#logo-upload-btn").addEventListener("click", () => $("#logo-file-input").click());
    $("#logo-file-input").addEventListener("change", async (e) => {
      const file = e.target.files[0]; e.target.value = "";
      if (!file) return;
      try {
        const { id } = await uploadFileAsImage(file);
        STATE.content.brand.logoImageId = id;
        await saveContent({ silent: true });
        renderAppearanceTab();
        toast("Logotipo atualizado.", "success");
      } catch (err) { toast(err.message || "Falha ao enviar logotipo.", "error"); }
    });
    $("#logo-reset-btn").addEventListener("click", async () => {
      STATE.content.brand.logoImageId = null;
      await saveContent({ silent: true });
      renderAppearanceTab();
    });
    $("#cover-upload-btn").addEventListener("click", () => $("#cover-file-input").click());
    $("#cover-file-input").addEventListener("change", async (e) => {
      const file = e.target.files[0]; e.target.value = "";
      if (!file) return;
      try {
        const { id } = await uploadFileAsImage(file);
        STATE.content.brand.coverImageId = id;
        await saveContent({ silent: true });
        renderAppearanceTab();
        toast("Imagem de capa atualizada.", "success");
      } catch (err) { toast(err.message || "Falha ao enviar imagem.", "error"); }
    });
    $("#cover-reset-btn").addEventListener("click", async () => {
      STATE.content.brand.coverImageId = null;
      await saveContent({ silent: true });
      renderAppearanceTab();
    });
  }

  /* ------------------------------------------------------------------ */
  /* INICIALIZAÇÃO                                                        */
  /* ------------------------------------------------------------------ */
  async function init() {
    setupPublicEvents();
    setupAdminEvents();
    setupScrollNav();
    try {
      STATE.content = await apiGetContent();
      renderPublicSite();
    } catch (err) {
      toast("Não foi possível carregar o site. Verifique sua conexão e recarregue a página.", "error");
    }
    $("#preloader").classList.add("is-hidden");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
