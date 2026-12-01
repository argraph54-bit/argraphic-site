/* =========================================================
   ARGraphic — interactions & animations au scroll
   Vanilla JS, sans dépendance.
   ========================================================= */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeBack = (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  const root = document.documentElement;
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let animated = !motionQuery.matches;

  /* ---------------------------------------------------------
     1. Carrousel automatique : on duplique la liste pour une
        boucle sans couture (translateX -50%).
     --------------------------------------------------------- */
  const track = $("[data-ticker]");
  if (track) {
    $$("li", track).forEach((li) => {
      const clone = li.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
    });
  }

  /* ---------------------------------------------------------
     1b. Texte lettre par lettre (titre AR Graphic,
         « Choisissez votre univers ! ») : chaque lettre
         monte depuis le bas avec un léger décalage.
     --------------------------------------------------------- */
  function splitLetters(el) {
    const text = el.textContent.trim();
    const delay = parseInt(el.dataset.splitDelay || "0", 10);
    const step = parseInt(el.dataset.splitStep || "40", 10);
    el.dataset.text = text;
    el.textContent = "";
    // Texte lisible par les lecteurs d'écran (les lettres sont masquées),
    // sauf dans le titre qui a déjà son propre texte accessible.
    if (!el.closest(".hero__title")) {
      const sr = document.createElement("span");
      sr.className = "sr-only";
      sr.textContent = text;
      el.appendChild(sr);
    }
    let i = 0;
    text.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(" ")); return; }
      const word = document.createElement("span");
      word.className = "split-word";
      word.setAttribute("aria-hidden", "true");
      Array.from(part).forEach((ch) => {
        const c = document.createElement("span");
        c.className = "split-char";
        c.textContent = ch;
        c.style.setProperty("--i", String(i++));
        c.style.setProperty("--d", delay + "ms");
        c.style.setProperty("--step", step + "ms");
        word.appendChild(c);
      });
      el.appendChild(word);
    });
  }
  $$("[data-split]").forEach(splitLetters);

  /* ---------------------------------------------------------
     1c. Menu déroulant qui part du verre de vin (CLICK)
     --------------------------------------------------------- */
  const drop = $("[data-drop]");
  if (drop) {
    const dBtn = $(".drop__btn", drop);
    const dMenu = $(".drop__menu", drop);
    const dLinks = $$("a", dMenu);
    const setOpen = (open, focusBtn) => {
      dMenu.hidden = !open;
      dBtn.setAttribute("aria-expanded", String(open));
      if (open && dLinks[0]) dLinks[0].focus({ preventScroll: true });
      if (!open && focusBtn) dBtn.focus({ preventScroll: true });
    };
    dBtn.addEventListener("click", () => setOpen(dMenu.hidden));
    dLinks.forEach((a, i) => {
      a.addEventListener("click", () => setOpen(false));
      a.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); dLinks[(i + 1) % dLinks.length].focus({ preventScroll: true }); }
        else if (e.key === "ArrowUp") { e.preventDefault(); dLinks[(i - 1 + dLinks.length) % dLinks.length].focus({ preventScroll: true }); }
      });
    });
    drop.addEventListener("keydown", (e) => { if (e.key === "Escape" && !dMenu.hidden) setOpen(false, true); });
    document.addEventListener("click", (e) => { if (!drop.contains(e.target) && !dMenu.hidden) setOpen(false); });
  }

  /* ---------------------------------------------------------
     2. Univers : cartes 1 → 8 qui s'entassent au scroll,
        puis se « splittent » en grille, effacement du titre
        et apparition du bouton devis.
     --------------------------------------------------------- */
  const uni = $("[data-univers]");
  const uniSticky = uni && $(".univers__sticky", uni);
  const cards = uni ? $$(".card", uni) : [];
  const titleLines = uni ? $$("[data-univers-title] > span", uni) : [];
  const devis = uni && $("[data-devis]", uni);
  const brandMini = uni && $(".brand-mini", uni);
  const ROT = [-8, 6, -4, 9, -6, 4, -9, 7];
  const JITTER = [-14, 10, -6, 16, -10, 6, -16, 12];
  let geo = null;

  function measureUnivers() {
    if (!uni || !cards.length) return;
    const vw = window.innerWidth;
    const vh = uniSticky.clientHeight;
    const cw = cards[0].offsetWidth;
    const cols = vw <= 760 ? 2 : 4;
    const rows = Math.ceil(cards.length / cols);
    const gap = cw * (cols === 2 ? 0.14 : 0.2);

    const topLimit = brandMini.offsetTop + brandMini.offsetHeight + 20;
    const devisBox = devis.offsetHeight + parseFloat(getComputedStyle(devis).bottom) + 20;
    const bottomLimit = vh - devisBox;
    const avail = Math.max(120, bottomLimit - topLimit);
    const rawH = rows * cw + (rows - 1) * gap;
    const rawW = cols * cw + (cols - 1) * gap;
    const scale = Math.min(1, avail / rawH, (vw - 32) / rawW);
    const step = (cw + gap) * scale;
    const centerY = (topLimit + bottomLimit) / 2 - vh / 2;

    const grid = cards.map((_, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      return {
        x: (col - (cols - 1) / 2) * step,
        y: centerY + (row - (rows - 1) / 2) * step,
      };
    });

    // Pile : sous le titre, toujours entièrement visible.
    const stackY = Math.min(vh * 0.24, vh / 2 - cw / 2 - 24);
    geo = { vh, cw, grid, scale, stackY };
  }

  function updateUnivers() {
    if (!uni || !geo) return;
    const range = uni.offsetHeight - geo.vh;
    const p = clamp(-uni.getBoundingClientRect().top / range);
    let allInGrid = true;

    cards.forEach((card, i) => {
      // État de départ : les 8 cartes déjà empilées sous le titre
      // (pas d'animation d'entrée au scroll).
      const x0 = JITTER[i];
      const y0 = geo.stackY - i * 3;
      const r0 = ROT[i];

      // Split en grille (0.12 → ~0.6)
      const b = easeInOut(clamp((p - 0.12 - i * 0.015) / 0.38));
      if (b < 1) allInGrid = false;
      const g = geo.grid[i];
      const x = lerp(x0, g.x, b);
      const y = lerp(y0, g.y, b);
      const r = lerp(r0, 0, b);
      const s = lerp(1, geo.scale, b);

      card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
      card.style.zIndex = String(i + 1);
    });

    // Effacement de « Choisissez votre univers ! »
    titleLines.forEach((line, i) => {
      const t = easeInOut(clamp((p - 0.06 - i * 0.05) / 0.26));
      line.style.clipPath = `inset(0 0 0 ${(t * 100).toFixed(2)}%)`;
      line.style.webkitClipPath = line.style.clipPath;
      line.style.opacity = String(1 - t * 0.4);
    });

    // Bouton devis
    const d = clamp((p - 0.6) / 0.14);
    const db = d > 0 ? easeBack(d) : 0;
    devis.style.opacity = String(clamp(d * 1.4));
    devis.style.transform = `translate(-50%, ${((1 - db) * 30).toFixed(1)}px) scale(${(0.9 + 0.1 * db).toFixed(3)})`;
    devis.classList.toggle("is-visible", d > 0.5);

    uni.classList.toggle("is-grid", allInGrid);
  }

  function resetUnivers() {
    cards.forEach((c) => { c.style.transform = ""; c.style.zIndex = ""; });
    titleLines.forEach((l) => { l.style.clipPath = ""; l.style.webkitClipPath = ""; l.style.opacity = ""; });
    if (devis) { devis.style.opacity = ""; devis.style.transform = ""; devis.classList.remove("is-visible"); }
    if (uni) uni.classList.remove("is-grid");
  }

  /* ---------------------------------------------------------
     3. Outro : Tarifs & Contact sortent à gauche, Devis à droite,
        ARGraphic disparaît, le footer monte en même temps.
     --------------------------------------------------------- */
  const outro = $("[data-outro]");
  const outroSticky = outro && $(".outro__sticky", outro);
  const outroBrand = outro && $("[data-outro-brand]", outro);
  const slides = outro ? $$("[data-slide]", outro) : [];
  const footer = outro && $("[data-footer]", outro);

  function updateOutro() {
    if (!outro) return;
    const vh = outroSticky.clientHeight;
    const vw = window.innerWidth;
    const range = outro.offsetHeight - vh;
    const q = clamp(-outro.getBoundingClientRect().top / range);

    slides.forEach((li, i) => {
      const t = easeInOut(clamp((q - 0.04 - i * 0.06) / 0.38));
      const dir = li.dataset.slide === "right" ? 1 : -1;
      li.style.transform = `translate3d(${(dir * t * (vw * 0.75 + 120)).toFixed(1)}px, 0, 0)`;
      li.style.opacity = String(1 - t * 0.3);
    });

    const bt = easeInOut(clamp((q - 0.14) / 0.4));
    outroBrand.style.transform = `translate3d(0, ${(-bt * vh * 0.12).toFixed(1)}px, 0) scale(${(1 + bt * 0.6).toFixed(3)})`;
    outroBrand.style.opacity = String(1 - bt);
    outroBrand.style.filter = bt > 0 ? `blur(${(bt * 14).toFixed(1)}px)` : "";

    const f = easeOut(clamp((q - 0.22) / 0.58));
    footer.style.transform = `translate3d(0, ${((1 - f) * 100).toFixed(2)}%, 0)`;
  }

  function resetOutro() {
    slides.forEach((li) => { li.style.transform = ""; li.style.opacity = ""; });
    if (outroBrand) { outroBrand.style.transform = ""; outroBrand.style.opacity = ""; outroBrand.style.filter = ""; }
    if (footer) footer.style.transform = "";
  }

  /* ---------------------------------------------------------
     Boucle de rendu (rAF, une seule frame par scroll)
     --------------------------------------------------------- */
  let ticking = false;
  function render() {
    ticking = false;
    if (!animated) return;
    updateUnivers();
    updateOutro();
  }
  function requestRender() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(render); }
  }

  function applyMode() {
    animated = !motionQuery.matches;
    root.classList.toggle("static", !animated);
    if (animated) { measureUnivers(); render(); }
    else { resetUnivers(); resetOutro(); }
  }

  // Barre de navigation fixe : style compact dès qu'on a défilé.
  const nav = $(".nav");
  const updateNav = () => { if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 40); };
  window.addEventListener("scroll", updateNav, { passive: true });
  updateNav();

  window.addEventListener("scroll", requestRender, { passive: true });
  window.addEventListener("resize", () => { if (animated) { measureUnivers(); requestRender(); } });
  if (motionQuery.addEventListener) motionQuery.addEventListener("change", applyMode);
  else if (motionQuery.addListener) motionQuery.addListener(applyMode);
  // Les polices modifient la taille des blocs : on remesure une fois chargées.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (animated) { measureUnivers(); requestRender(); } });

  /* ---------------------------------------------------------
     4. Liens vers le formulaire de contact
     --------------------------------------------------------- */
  const form = $("[data-form]");
  const subjectField = $("[data-subject-field]");
  const nameInput = $("#nom");

  function contactScrollTarget() {
    if (animated && outro) {
      return outro.getBoundingClientRect().top + window.scrollY + outro.offsetHeight - outroSticky.clientHeight;
    }
    return footer.getBoundingClientRect().top + window.scrollY;
  }

  function goToContact(smooth) {
    window.scrollTo({ top: contactScrollTarget(), behavior: smooth && animated ? "smooth" : "auto" });
    // Focus après l'arrivée (sans re-scroller)
    window.setTimeout(() => nameInput && nameInput.focus({ preventScroll: true }), smooth && animated ? 900 : 0);
  }

  $$('a[href="#contact"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      if (subjectField && link.dataset.subject) subjectField.value = link.dataset.subject;
      if (history.replaceState) history.replaceState(null, "", "#contact");
      goToContact(true);
    });
  });

  /* ---------------------------------------------------------
     5. Formulaire : validation + envoi
        data-endpoint="" sur <form> = URL du service d'envoi
        (Formspree, Netlify Forms, API maison…).
     --------------------------------------------------------- */
  const statusEl = $("[data-form-status]");
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", type === "error");
    statusEl.classList.toggle("is-ok", type === "ok");
  }

  if (form) {
    $$("input", form).forEach((input) => input.addEventListener("input", () => input.removeAttribute("aria-invalid")));

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nom = form.nom.value.trim();
      const email = form.email.value.trim();
      let firstInvalid = null;

      if (nom.length < 2) { form.nom.setAttribute("aria-invalid", "true"); firstInvalid = firstInvalid || form.nom; }
      if (!EMAIL_RE.test(email)) { form.email.setAttribute("aria-invalid", "true"); firstInvalid = firstInvalid || form.email; }
      if (firstInvalid) {
        setStatus(t("errFields"), "error");
        firstInvalid.focus({ preventScroll: true });
        return;
      }

      const btn = $(".form__submit", form);
      btn.disabled = true;
      setStatus(t("sending"), null);
      const endpoint = form.dataset.endpoint;

      try {
        if (endpoint) {
          const res = await fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json().catch(() => ({}));
          if (data.success === false || data.success === "false") throw new Error(data.message || "refusé");
          setStatus(t("sent"), "ok");
        } else {
          // Aucun service d'envoi configuré : mode démonstration.
          console.warn("[ARGraphic] Formulaire en mode démo : configurez data-endpoint sur <form>.");
          setStatus(t("demo"), "ok");
        }
        form.reset();
      } catch (err) {
        setStatus(t("errSend"), "error");
      } finally {
        btn.disabled = false;
      }
    });
  }

  /* ---------------------------------------------------------
     6. Langue Fr / En
     --------------------------------------------------------- */
  const EN = {
    skip: "Skip to content",
    contact: "Contact",
    tagline: "Every universe deserves its own digital experience.",
    intro: "We craft bespoke websites for wineries, breweries, coffee shops, bars and drinks brands.",
    chooseShort: "Choose your universe!",
    "cat.vin": "Wine", "cat.biere": "Beer", "cat.cocktail": "Cocktail", "cat.spiritueux": "Spirits",
    "cat.the": "Tea", "cat.cafe": "Coffee", "cat.energisante": "Energy", "cat.soft": "Soft",
    worldwide: "Websites all around the world.",
    choose1: "Choose", choose2: "Your universe!",
    quote: "Request a quote",
    baseline: "Web designer for every beverage.",
    prices: "Pricing", custom: "Custom quotes",
    contactUs: "Contact us",
    name: "Name", namePh: "Name*",
    send: "Send",
    langBtn: "Change language", clickAria: "Choose your universe", tickerAria: "Our universes",
    docTitle: "ARGraphic — Web designer for the drinks industry",
  };
  const MSG = {
    fr: {
      errFields: "Merci de renseigner un nom et un email valides.",
      sending: "Envoi en cours…",
      sent: "Merci ! Votre message a bien été envoyé.",
      demo: "Merci ! (démo : aucun service d'envoi n'est encore branché)",
      errSend: "Oups, l'envoi a échoué. Réessayez dans un instant.",
    },
    en: {
      errFields: "Please enter a valid name and email.",
      sending: "Sending…",
      sent: "Thank you! Your message has been sent.",
      demo: "Thank you! (demo: no sending service connected yet)",
      errSend: "Oops, sending failed. Please try again shortly.",
    },
  };
  const FR = {};
  $$("[data-i18n]").forEach((el) => { FR[el.dataset.i18n] = el.hasAttribute("data-split") ? el.dataset.text : el.textContent; });
  $$("[data-i18n-ph]").forEach((el) => { FR[el.dataset.i18nPh] = el.placeholder; });
  $$("[data-i18n-aria]").forEach((el) => { FR[el.dataset.i18nAria] = el.getAttribute("aria-label"); });
  FR.docTitle = document.title;

  let lang = "fr";
  function t(key) { return MSG[lang][key]; }

  function setLang(next) {
    lang = next === "en" ? "en" : "fr";
    const dict = lang === "en" ? EN : FR;
    $$("[data-i18n]").forEach((el) => {
      const v = dict[el.dataset.i18n];
      if (!v) return;
      el.textContent = v;
      if (el.hasAttribute("data-split")) splitLetters(el);
    });
    $$("[data-i18n-ph]").forEach((el) => { const v = dict[el.dataset.i18nPh]; if (v) el.placeholder = v; });
    $$("[data-i18n-aria]").forEach((el) => { const v = dict[el.dataset.i18nAria]; if (v) el.setAttribute("aria-label", v); });
    document.title = dict.docTitle;
    root.lang = lang;
    const cur = $("[data-lang-current]");
    if (cur) cur.textContent = lang === "en" ? "En" : "Fr";
    $$(".lang__list [data-lang]").forEach((li) => li.setAttribute("aria-selected", String(li.dataset.lang === lang)));
    try { localStorage.setItem("argraphic-lang", lang); } catch (_) { /* stockage indisponible */ }
    if (animated) { measureUnivers(); requestRender(); }
  }

  const langWrap = $("[data-lang-select]");
  if (langWrap) {
    const btn = $(".lang__btn", langWrap);
    const list = $(".lang__list", langWrap);
    const options = $$("[data-lang]", list);

    const open = () => {
      list.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      const sel = options.find((o) => o.dataset.lang === lang) || options[0];
      sel.focus({ preventScroll: true });
    };
    const close = (focusBtn) => {
      list.hidden = true;
      btn.setAttribute("aria-expanded", "false");
      if (focusBtn) btn.focus({ preventScroll: true });
    };

    btn.addEventListener("click", () => (list.hidden ? open() : close(false)));
    options.forEach((o, i) => {
      o.addEventListener("click", () => { setLang(o.dataset.lang); close(true); });
      o.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); options[(i + 1) % options.length].focus({ preventScroll: true }); }
        else if (e.key === "ArrowUp") { e.preventDefault(); options[(i - 1 + options.length) % options.length].focus({ preventScroll: true }); }
        else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setLang(o.dataset.lang); close(true); }
        else if (e.key === "Escape" || e.key === "Tab") { close(e.key === "Escape"); }
      });
    });
    document.addEventListener("click", (e) => { if (!langWrap.contains(e.target) && !list.hidden) close(false); });
  }

  /* ---------------------------------------------------------
     Init
     --------------------------------------------------------- */
  const yearEl = $("[data-year]");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  let saved = null;
  try { saved = localStorage.getItem("argraphic-lang"); } catch (_) { /* rien */ }
  if (saved === "en") setLang("en");

  applyMode();

  if (location.hash === "#contact") {
    window.addEventListener("load", () => goToContact(false), { once: true });
  }
})();
