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
    const mobileMQ = window.matchMedia("(max-width: 760px)");
    let openScrollY = 0;

    // Sur mobile, le menu est placé en position fixe, juste sous (ou
    // au-dessus) du bouton selon la place disponible, sans jamais passer
    // sous la barre de navigation ni sortir de l'écran.
    function placeMenu() {
      if (!mobileMQ.matches) {
        drop.classList.remove("is-floating");
        ["top", "maxHeight"].forEach((k) => { dMenu.style[k] = ""; });
        return;
      }
      drop.classList.add("is-floating");
      dMenu.style.top = "0px";
      dMenu.style.maxHeight = "";
      const vh = window.innerHeight;
      const nav = $(".nav");
      const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
      const b = dBtn.getBoundingClientRect();
      const h = dMenu.offsetHeight;
      const gap = 10, margin = 12;
      const minTop = navBottom + gap;
      let top;
      if (b.bottom + gap + h <= vh - margin) top = b.bottom + gap;
      else if (b.top - gap - h >= minTop) top = b.top - gap - h;
      else top = Math.max(minTop, Math.min(b.bottom + gap, vh - margin - h));
      top = Math.max(minTop, top);
      dMenu.style.top = Math.round(top) + "px";
      dMenu.style.maxHeight = Math.round(vh - margin - top) + "px";
      dMenu.style.transformOrigin = top < b.top ? "90% 100%" : "90% 0";
    }

    const setOpen = (open, focusBtn) => {
      dMenu.hidden = !open;
      dBtn.setAttribute("aria-expanded", String(open));
      drop.classList.toggle("is-open", open);
      if (open) { placeMenu(); openScrollY = window.scrollY; }
      if (open && dLinks[0]) dLinks[0].focus({ preventScroll: true });
      if (!open && focusBtn) dBtn.focus({ preventScroll: true });
    };
    dBtn.addEventListener("click", () => setOpen(dMenu.hidden));
    // Le menu flottant (mobile) se ferme si on fait défiler la page.
    window.addEventListener("scroll", () => {
      if (!dMenu.hidden && drop.classList.contains("is-floating") && Math.abs(window.scrollY - openScrollY) > 30) setOpen(false);
    }, { passive: true });
    window.addEventListener("resize", () => { if (!dMenu.hidden) placeMenu(); });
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
     3b. Pages Contact / Tarifs / Devis : le footer monte au
         scroll pendant que la dernière ligne s'efface (même
         principe que l'outro de la page d'accueil).
     --------------------------------------------------------- */
  const pageFooter = $("[data-footer-reveal]");
  const pageFooterInner = pageFooter && $(".site-footer__inner", pageFooter);
  const footerKids = pageFooterInner ? Array.from(pageFooterInner.children) : [];
  const footerFades = $$("[data-footer-fade]");

  function updateFooterReveal() {
    if (!pageFooter) return;
    const vh = window.innerHeight;
    const rect = pageFooter.getBoundingClientRect();
    const h = pageFooter.offsetHeight;
    const p = clamp((vh - rect.top) / Math.min(h, vh));
    const e = easeOut(p);
    pageFooter.style.transform = `translate3d(0, ${((1 - e) * 38).toFixed(2)}%, 0)`;
    footerKids.forEach((el, i) => {
      const k = easeOut(clamp((p - 0.12 - i * 0.07) / 0.5));
      el.style.opacity = String(k);
      el.style.transform = `translate3d(0, ${((1 - k) * 34).toFixed(1)}px, 0)`;
    });
    footerFades.forEach((el) => {
      const f = easeInOut(clamp((p - 0.1) / 0.6));
      el.style.opacity = String(1 - f * 0.45);
      el.style.filter = f > 0 ? `blur(${(f * 2).toFixed(1)}px)` : "";
    });
  }

  function resetFooterReveal() {
    if (pageFooter) pageFooter.style.transform = "";
    footerKids.forEach((el) => { el.style.opacity = ""; el.style.transform = ""; });
    footerFades.forEach((el) => { el.style.opacity = ""; el.style.filter = ""; });
  }

  // Blocs qui glissent depuis la gauche à leur arrivée à l'écran.
  const revealEls = $$("[data-reveal], .uni-page [data-split]");
  let revealObs = null;
  function setupReveal() {
    if (!revealEls.length) return;
    if (!animated || !("IntersectionObserver" in window)) {
      root.classList.remove("js-reveal");
      if (revealObs) { revealObs.disconnect(); revealObs = null; }
      return;
    }
    root.classList.add("js-reveal");
    if (revealObs) return;
    revealObs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("is-in"); revealObs.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach((el) => { if (!el.classList.contains("is-in")) revealObs.observe(el); });
  }

  // FAQ : ouverture / fermeture animées des <details>.
  $$("[data-faq]").forEach((item) => {
    const summary = $("summary", item);
    const answer = $(".faq__a", item);
    let anim = null;
    summary.addEventListener("click", (e) => {
      if (!animated || !answer.animate) return;
      e.preventDefault();
      if (anim) anim.cancel();
      const opening = !item.open;
      if (opening) item.open = true;
      const full = answer.scrollHeight;
      anim = answer.animate(
        { height: opening ? ["0px", full + "px"] : [full + "px", "0px"], opacity: opening ? [0, 1] : [1, 0] },
        { duration: 420, easing: "cubic-bezier(.22, 1, .36, 1)" }
      );
      anim.onfinish = () => { anim = null; if (!opening) item.open = false; };
    });
  });

  /* ---------------------------------------------------------
     3c. Pages univers : parallaxe douce des fonds et effets
         (fumée du gin, pétillement du spritz).
     --------------------------------------------------------- */
  const parallaxImgs = $$(".uni-page [data-parallax]");
  function updateParallax() {
    if (!parallaxImgs.length) return;
    const vh = window.innerHeight;
    parallaxImgs.forEach((img) => {
      const box = img.parentElement.getBoundingClientRect();
      if (box.bottom < -50 || box.top > vh + 50) return;
      const p = clamp((vh - box.top) / (vh + box.height)); // 0 → 1 pendant la traversée
      img.style.setProperty("--py", ((p - 0.5) * 12).toFixed(2) + "%");
    });
  }
  function resetParallax() { parallaxImgs.forEach((img) => img.style.removeProperty("--py")); }

  function buildFx() {
    $$("[data-fx]").forEach((box) => {
      if (box.childElementCount) return;
      const kind = box.dataset.fx;
      const n = kind === "bubbles" ? 46 : 9;
      for (let i = 0; i < n; i++) {
        const el = document.createElement("span");
        const r = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
        if (kind === "bubbles") {
          el.style.setProperty("--x", r(28, 72) + "%");
          el.style.setProperty("--s", r(3, 11) + "px");
          el.style.setProperty("--d", r(3.2, 7.5) + "s");
          el.style.setProperty("--delay", r(-8, 0) + "s");
          el.style.setProperty("--drift", r(-18, 18) + "px");
        } else {
          el.style.setProperty("--x", r(-30, 30) + "px");
          el.style.setProperty("--s", r(90, 190) + "px");
          el.style.setProperty("--d", r(7, 12) + "s");
          el.style.setProperty("--delay", r(-12, 0) + "s");
          el.style.setProperty("--drift", r(-90, 90) + "px");
        }
        box.appendChild(el);
      }
    });
  }
  buildFx();

  /* ---------------------------------------------------------
     3d. Vapeur réaliste (café, thé) : moteur de particules sur
         <canvas>. Les volutes partent de la tasse (coordonnées
         exprimées dans l'image source puis recalées selon le
         cadrage « cover » de la vidéo), montent en ondulant,
         s'élargissent et se dissipent.
     --------------------------------------------------------- */
  const steamBoxes = $$("[data-steam]");
  if (steamBoxes.length && !motionQuery.matches) {
    // Sprites de fumée : textures nuageuses (amas de petits halos
    // aléatoires) pour un aspect vaporeux et irrégulier.
    const sprites = [0, 1, 2].map((seed) => {
      const c = document.createElement("canvas");
      c.width = c.height = 160;
      const g = c.getContext("2d");
      let r = seed * 9301 + 49297;
      const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
      for (let k = 0; k < 46; k++) {
        const ang = rnd() * Math.PI * 2, dist = Math.pow(rnd(), 0.7) * 52;
        const x = 80 + Math.cos(ang) * dist, y = 80 + Math.sin(ang) * dist * 1.2;
        const rad = 10 + rnd() * 26, a = 0.05 + rnd() * 0.09;
        const rg = g.createRadialGradient(x, y, 0, x, y, rad);
        rg.addColorStop(0, `rgba(255,255,255,${a})`);
        rg.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = rg; g.fillRect(0, 0, 160, 160);
      }
      return c;
    });

    const engines = steamBoxes.map((box) => {
      const sec = box.closest("[data-uni-sec]") || box.parentElement;
      const media = sec.querySelector("video, img");
      const canvas = document.createElement("canvas");
      box.appendChild(canvas);
      const ctx = canvas.getContext("2d");
      const cfg = { x0: +box.dataset.x0, x1: +box.dataset.x1, y: +box.dataset.y, k: +box.dataset.k || 1 };
      const st = { box, sec, media, canvas, ctx, cfg, parts: [], visible: false, w: 0, h: 0, dpr: 1, emit: null, acc: 0 };
      return st;
    });

    function mediaAspect(m) {
      if (!m) return 16 / 9;
      if (m.videoWidth) return m.videoWidth / m.videoHeight;
      if (m.naturalWidth) return m.naturalWidth / m.naturalHeight;
      return 16 / 9;
    }
    function layout(e) {
      const r = e.sec.getBoundingClientRect();
      e.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      e.w = r.width; e.h = r.height;
      e.canvas.width = Math.round(e.w * e.dpr); e.canvas.height = Math.round(e.h * e.dpr);
      // cadrage « cover » : échelle et décalage de l'image source dans la section
      const ar = mediaAspect(e.media);
      let mw = e.w, mh = e.w / ar;
      if (mh < e.h) { mh = e.h; mw = e.h * ar; }
      const ox = (e.w - mw) / 2, oy = (e.h - mh) / 2;
      e.emit = { x0: ox + e.cfg.x0 * mw, x1: ox + e.cfg.x1 * mw, y: oy + e.cfg.y * mh, scale: Math.max(0.55, Math.min(1.4, mw / 1400)) };
    }
    function spawn(e) {
      const em = e.emit, sc = em.scale * e.cfg.k;
      e.parts.push({
        x: em.x0 + Math.random() * (em.x1 - em.x0),
        y: em.y + (Math.random() - 0.5) * 10,
        vy: -(26 + Math.random() * 22) * sc,
        drift: (Math.random() - 0.5) * 14 * sc,
        phase: Math.random() * Math.PI * 2,
        freq: 0.6 + Math.random() * 0.8,
        amp: (10 + Math.random() * 22) * sc,
        size0: (40 + Math.random() * 40) * sc,
        grow: (70 + Math.random() * 60) * sc,
        spr: sprites[(Math.random() * sprites.length) | 0],
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.5,
        life: 0, ttl: 4.2 + Math.random() * 2.6,
        alpha: 0.55 + Math.random() * 0.35,
      });
    }
    let last = 0, raf = 0;
    function frame(t) {
      raf = 0;
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
      last = t;
      let any = false;
      engines.forEach((e) => {
        if (!e.visible) return;
        any = true;
        if (!e.emit) layout(e);
        const ctx = e.ctx;
        ctx.setTransform(e.dpr, 0, 0, e.dpr, 0, 0);
        ctx.clearRect(0, 0, e.w, e.h);
        e.acc += dt * 7 * e.cfg.k;
        while (e.acc > 1) { if (e.parts.length < 70) spawn(e); e.acc -= 1; }
        ctx.globalCompositeOperation = "source-over";
        e.parts = e.parts.filter((p) => {
          p.life += dt;
          const u = p.life / p.ttl;
          if (u >= 1) return false;
          p.y += p.vy * dt;
          p.x += p.drift * dt + Math.sin(p.phase + p.life * p.freq * 2) * p.amp * dt * (0.6 + u);
          p.rot += p.vr * dt;
          const size = p.size0 + p.grow * p.life;
          const a = p.alpha * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - u * 0.4);
          ctx.globalAlpha = Math.max(0, a);
          ctx.save();
          ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.scale(1, 1.35 + u * 0.6); // volutes étirées vers le haut
          ctx.drawImage(p.spr, -size / 2, -size / 2, size, size);
          ctx.restore();
          return true;
        });
        ctx.globalAlpha = 1;
      });
      if (any) raf = requestAnimationFrame(frame);
      else last = 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const sObs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const e = engines.find((x) => x.sec === en.target);
        if (!e) return;
        e.visible = en.isIntersecting;
        if (e.visible) { layout(e); kick(); }
      });
    }, { rootMargin: "100px 0px" });
    engines.forEach((e) => {
      sObs.observe(e.sec);
      if (e.media && e.media.tagName === "VIDEO") e.media.addEventListener("loadedmetadata", () => layout(e));
      else if (e.media) e.media.addEventListener("load", () => layout(e));
    });
    window.addEventListener("resize", () => engines.forEach((e) => { if (e.visible) layout(e); }));
  }

  // Vidéos de fond : lecture seulement quand elles sont à l'écran
  // (économise batterie et données), jamais en mouvement réduit.
  const bgVideos = $$("video[data-bg-video]");
  if (bgVideos.length) {
    const tryPlay = (v) => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
    if ("IntersectionObserver" in window) {
      const vObs = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          const v = en.target;
          if (en.isIntersecting && !motionQuery.matches) {
            if (v.preload === "none") v.preload = "auto";
            tryPlay(v);
          } else v.pause();
        });
      }, { rootMargin: "200px 0px" });
      bgVideos.forEach((v) => vObs.observe(v));
    } else if (!motionQuery.matches) bgVideos.forEach(tryPlay);
    if (motionQuery.matches) bgVideos.forEach((v) => { v.removeAttribute("autoplay"); v.pause(); });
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
    updateFooterReveal();
    updateParallax();
  }
  function requestRender() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(render); }
  }

  function applyMode() {
    animated = !motionQuery.matches;
    root.classList.toggle("static", !animated);
    if (animated) { measureUnivers(); render(); }
    else { resetUnivers(); resetOutro(); resetFooterReveal(); resetParallax(); }
    setupReveal();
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
    if (!footer) return 0;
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

  if (footer) $$('a[href="#contact"]').forEach((link) => {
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
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function fieldIsValid(input) {
    const v = input.value.trim();
    if (input.type === "email") return EMAIL_RE.test(v);
    if (input.type === "tel") return v.replace(/\D/g, "").length >= 9;
    return v.length >= 2;
  }

  $$("[data-form]").forEach((frm) => {
    const statusEl = $("[data-form-status]", frm);
    const required = $$("input[required], textarea[required]", frm);
    const setStatus = (msg, type) => {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.classList.toggle("is-error", type === "error");
      statusEl.classList.toggle("is-ok", type === "ok");
    };

    required.forEach((input) => input.addEventListener("input", () => input.removeAttribute("aria-invalid")));

    frm.addEventListener("submit", async (e) => {
      e.preventDefault();
      let firstInvalid = null;
      required.forEach((input) => {
        if (!fieldIsValid(input)) {
          input.setAttribute("aria-invalid", "true");
          firstInvalid = firstInvalid || input;
        }
      });
      if (firstInvalid) {
        setStatus(t(required.length > 2 ? "errFieldsAll" : "errFields"), "error");
        firstInvalid.focus({ preventScroll: false });
        return;
      }

      const btn = $('[type="submit"]', frm);
      btn.disabled = true;
      setStatus(t("sending"), null);
      const endpoint = frm.dataset.endpoint;

      try {
        if (endpoint) {
          const res = await fetch(endpoint, { method: "POST", body: new FormData(frm), headers: { Accept: "application/json" } });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json().catch(() => ({}));
          if (data.success !== true && data.success !== "true") throw new Error(data.message || "refusé");
          setStatus(t("sent"), "ok");
        } else {
          console.warn("[ARGraphic] Formulaire en mode démo : configurez data-endpoint sur <form>.");
          setStatus(t("demo"), "ok");
        }
        frm.reset();
      } catch (err) {
        setStatus(t("errSend"), "error");
      } finally {
        btn.disabled = false;
      }
    });
  });

  // Pages Contact / Devis : pré-remplissage depuis le lien cliqué
  // (?univers=Vin depuis une carte, ?formule=Signature depuis Tarifs).
  const params = new URLSearchParams(location.search);
  function prefillFromParams() {
    const univers = (params.get("univers") || "").slice(0, 40);
    const formule = (params.get("formule") || "").slice(0, 40);
    $$("[data-param]").forEach((input) => { input.value = (params.get(input.dataset.param) || "").slice(0, 40); });
    $$("textarea[data-prefill-univers], textarea[data-prefill-formule]").forEach((ta) => {
      if (ta.value && !ta.dataset.autofilled) return;
      const lines = [];
      if (formule && ta.hasAttribute("data-prefill-formule")) lines.push(t("prefillFormule").replace("{x}", formule));
      if (univers && ta.hasAttribute("data-prefill-univers")) lines.push(t("prefillUnivers").replace("{x}", univers));
      if (!lines.length) return;
      ta.value = lines.join("\n") + "\n";
      ta.dataset.autofilled = "1";
      ta.addEventListener("input", () => { delete ta.dataset.autofilled; }, { once: true });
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
    worldwide: "Web designer for every drink.",
    health: "Excessive alcohol consumption is harmful to health. Enjoy responsibly.",
    choose1: "Choose", choose2: "Your universe!",
    quote: "Request a quote",
    baseline: "Web designer for every beverage.",
    prices: "Pricing", custom: "Custom quotes",
    contactUs: "Contact us",
    name: "Name", namePh: "Name*",
    send: "Send",
    langBtn: "Change language", clickAria: "Choose your universe", tickerAria: "Our universes",
    docTitle: "ARGraphic — Web designer for the drinks industry",
    // Pages Contact / Devis / Tarifs
    tel: "Phone", telPh: "Phone*", message: "Message", msgPh: "Your message...",
    cityPh: "City*",
    activity: "Your business",
    "act.1": "Wine estate", "act.2": "Wine shop", "act.3": "Wine bar", "act.4": "Bar",
    "act.5": "Cocktail bar", "act.6": "Coffee shop", "act.7": "Coffee roaster", "act.8": "Brewery",
    "act.9": "Distillery", "act.10": "Spirits", "act.11": "Brand", "act.12": "Drinks creator", "act.13": "Other",
    "c.lead": "Every drink has its own character. So should your website.",
    "c.sub": "Based in Lyon, I work remotely everywhere. I reply within 24 hours, no strings attached.",
    "c.send": "Send my request",
    "c.moreTitle": "Got a more specific project?",
    "c.moreBtn": "Request a detailed quote",
    "c.note": "Websites for the drinks trade · Free quote · Reply within 24 h.",
    "d.lead": "Tell me about your project",
    "d.sub": "A few questions so I can prepare an accurate, free quote within 48 hours.",
    "d.s1": "1. Your business", "d.s2": "2. Name of your venue or brand", "d.s3": "3. Budget and timing", "d.s4": "4. Your details",
    "d.etab": "Venue or brand name", "d.city": "City", "d.budget": "Budget", "d.delay": "Timing",
    "b.1": "Under €1,500", "b.2": "€1,500 to €3,000", "b.3": "€3,000 to €5,000", "b.4": "Over €5,000", "b.5": "Not sure yet",
    "t.1": "As soon as possible", "t.2": "Within 1 to 3 months", "t.3": "No set date",
    "d.more": "Your project", "d.morePh": "Tell me more about your project…",
    "d.send": "Get my free quote",
    "d.freeTitle": "Free quote, no commitment",
    "d.freeText": "Reply within 48 h — would you like a call to talk it through?",
    "p.lead": "Websites that live up to your drinks and your craft.",
    "p.sub": "Clear packages, no surprises. Free quote.",
    "p.plansAria": "Packages",
    "p.n1": "Essential", "p.n2": "Signature", "p.n3": "Premium",
    "p.from": "from", "p.since": "from",
    "p.f1a": "1 to 3 pages", "p.f1b": "Mobile-friendly", "p.f1c": "Contact form", "p.f1d": "SEO basics",
    "p.f2a": "5 to 8 pages", "p.f2b": "Immersive pages", "p.f2c": "Custom design", "p.f2d": "Full local SEO",
    "p.f3a": "Unlimited pages", "p.f3b": "Online shop", "p.f3c": "Special features", "p.f3d": "Multilingual",
    "p.choose": "Choose",
    "p.mTitle": "Maintenance & peace of mind",
    "p.mText": "Updates, backups, small changes.",
    "p.mPrice": "from €40/month",
    "p.iTitle": "Included in every package",
    "p.iText": "Mobile · HTTPS · SEO basics · Onboarding · Legal notice",
    "p.faqAria": "Frequently asked questions",
    q1: "How long does it take to build my website?",
    q1a: "Allow 2 to 3 weeks on average for the Essential package, 4 to 6 weeks for Signature, and a timeline agreed together for a custom project. The schedule also depends on how quickly you send me your content (texts, photos, logo).",
    q2: "Can I pay in instalments?",
    q2a: "Yes. Payment is made in 3 instalments: 30% on signing, 40% when the mock-up is approved and 30% at launch. You only pay the balance once you are happy with the result.",
    q3: "Are hosting and the domain name included?",
    q3a: "I handle the whole setup: domain name registration, hosting and going live. Hosting and domain fees (around €50 to €100 a year) stay in your name, so your website always belongs to you.",
    q4: "Do I provide the texts and photos?",
    q4a: "You can provide your own content. It is even recommended: working with a photographer and sharing your own texts gives you a website that is 100% you.",
    "p.moreTitle": "Your project doesn't fit in any box?",
    "p.moreBtn": "Request a custom quote",
    legal: "Legal notice", privacy: "Privacy", formLegal: "Your details are only used to reply to you.", privacyMore: "Learn more",
    "p.price1": "€1,200", "p.price2": "€2,500", "p.price3": "€4,500",
    // Pages univers (vin, domaine, cave, bar à vin, spiritueux, cocktails)
    "so.h": "Guaranteed freshness, right down to your website.",
    "so.hs": "From fruit to bottle. Scroll down to discover.",
    "so.2": "Flavour starts with real ingredients.",
    "so.2s": "Showcase your recipes and values: organic, local, additive-free.",
    "so.2c": "Discover our flavours",
    "so.3": "Pressed, poured, savoured.",
    "so.3s": "Present your juices, your growers and your seasons.",
    "so.3c": "Discover our juices",
    "so.4": "You create the flavours, I take care of the rest.",
    "th.h": "Take your time. So should your website.",
    "th.hs": "From garden to cup. Scroll down to discover.",
    "th.2": "Every leaf is picked by hand.",
    "th.2s": "Tell the story of your teas' origins and growers.",
    "th.2c": "Discover our origins",
    "th.3": "A place to pause for a moment.",
    "th.3s": "Online shop, subscriptions, tea room bookings.",
    "th.3c": "Book a table",
    "th.4": "You take your time, I take care of the rest.",
    "en.h": "Your energy deserves a website to match.",
    "en.hs": "Open, scroll, feel it.",
    "en.2": "For those who never stop.",
    "en.2s": "Tell the story and values of your brand.",
    "en.2c": "Our world",
    "en.3": "A brand is a community.",
    "en.3s": "Ambassadors, events, social media, online shop.",
    "en.3c": "Join the team",
    "en.4": "You bring the energy, I take care of the rest.",
    "bi.h": "Brewed with passion. Presented with character.",
    "bi.hs": "From hop to pint. Scroll down to discover.",
    "bi.2": "Time and craft do the rest.",
    "bi.2s": "Show your brewery from the inside.",
    "bi.2c": "Visit the brewery",
    "bi.3": "Come and taste it where it was born.",
    "bi.3s": "Beers of the moment, opening hours, events and stockists.",
    "bi.3c": "See the beers on tap",
    "bi.4": "You brew, I take care of the rest.",
    "cf.h": "Your coffee shop deserves a website that makes people want to walk in.",
    "cf.hs": "From bean to cup. Scroll down to discover.",
    "cf.2": "Craftsmanship shows in every cup.",
    "cf.2s": "Your menu always up to date, easy to read on mobile.",
    "cf.2c": "See the menu",
    "cf.3": "A place people come back to.",
    "cf.3s": "Click and collect, loyalty card, opening hours and directions.",
    "cf.3c": "Order to take away",
    "cf.4": "You serve the coffee, I take care of the rest.",
    "u.allin": "Website design, Google ranking, social media: it's all taken care of.",
    "u.quote48": "Free quote, reply within 48 h.",
    "u.askQuote": "Request a quote",
    "u.seePrices": "See pricing",
    "contactMe": "Contact me",
    "v.h1": "Estates, wine shops, wine bars: websites worthy of your wines.",
    "v.sub": "Choose your wine business.",
    "v.c1": "Wine estate",
    "v.c2": "Wine shop",
    "v.c3": "Wine bar",
    "v.choices": "Your wine business",
    "do.h": "Every wine has its story. So should your website.",
    "do.hs": "Let people taste your world before the very first sip.",
    "do.2": "Here, every sip tells of the terroir.",
    "do.2s": "Introduce your customers to your tastings.",
    "do.2c": "Book a tasting",
    "do.alt": "Red wine being poured into a glass outdoors",
    "do.3": "Show your customers your world.",
    "do.3s": "Through a tour and a stroll among your cellars and vines!",
    "do.3c": "Book a visit",
    "do.4": "You make the wine, I take care of the rest.",
    "ca.h": "One wine shop, a thousand stories to tell.",
    "ca.hs": "Showcase your whole range online.",
    "ca.hc": "Discover the list",
    "ca.2": "Good wine also means good advice.",
    "ca.2s": "Your selections and favourites, in the spotlight.",
    "ca.2c": "See our favourites",
    "ca.alt": "Red wine poured at a wine shop counter",
    "ca.3": "Order online, collect in store.",
    "ca.3s": "Click and collect, gift boxes, delivery.",
    "ca.3c": "Build a gift box",
    "ca.4": "You choose the wines, I take care of the rest.",
    "ba.h": "Some places just make you want to linger.",
    "ba.hs": "Make people want to walk in.",
    "ba.hc": "Discover the venue",
    "ba.2": "A menu to savour before it's even served.",
    "ba.2s": "Your wine list and sharing boards, always up to date online.",
    "ba.2c": "See the menu",
    "ba.alt": "Two glasses of white wine clinking on a wooden table",
    "ba.3": "The best evenings start with a booking.",
    "ba.3s": "Online booking, private hire, tasting evenings.",
    "ba.3c": "Book a table",
    "ba.4": "You pour the wine, I take care of the rest.",
    "sp.h": "Years of patience in every drop.",
    "sp.hs": "Tell the story of your casks and your blends.",
    "sp.hc": "Discover the range",
    "sp.2": "Every botanical has its secret.",
    "sp.2s": "Showcase your recipes and ingredients.",
    "sp.2c": "Discover the botanicals",
    "sp.3": "Island sunshine, aged in oak.",
    "sp.3s": "Take your customers on a journey to the source.",
    "sp.3c": "Discover the range",
    "sp.4": "You create the exceptional, I take care of the rest.",
    "co.h": "The perfect pour, down to the millilitre.",
    "co.hs": "Showcase your bartenders' craft.",
    "co.2": "The detail that makes all the difference.",
    "co.2s": "A cocktail menu that tempts, photo by photo.",
    "co.2c": "See the menu",
    "co.3": "A place to experience as much as to drink.",
    "co.3s": "Online booking, private hire, themed nights.",
    "co.3c": "Book a table",
    "co.4": "You create the cocktails, I take care of the rest.",
    navAria: "Main navigation", homeAria: "ARGraphic — home", langList: "Language", outroAria: "ARGraphic navigation",
  };
  const MSG = {
    fr: {
      errFields: "Merci de renseigner un nom et un email valides.",
      errFieldsAll: "Merci de remplir les champs marqués d’une *.",
      prefillUnivers: "Bonjour, je souhaite un site pour l’univers « {x} ».",
      prefillFormule: "Formule souhaitée : {x}.",
      sending: "Envoi en cours…",
      sent: "Merci ! Votre message a bien été envoyé.",
      demo: "Merci ! (démo : aucun service d'envoi n'est encore branché)",
      errSend: "Oups, l'envoi a échoué. Réessayez ou écrivez-nous à contact@argraphic.eu.",
    },
    en: {
      errFields: "Please enter a valid name and email.",
      errFieldsAll: "Please fill in the fields marked with *.",
      prefillUnivers: "Hello, I would like a website for the “{x}” universe.",
      prefillFormule: "Preferred package: {x}.",
      sending: "Sending…",
      sent: "Thank you! Your message has been sent.",
      demo: "Thank you! (demo: no sending service connected yet)",
      errSend: "Oops, sending failed. Please try again or email us at contact@argraphic.eu.",
    },
  };
  const FR = {};
  $$("[data-i18n]").forEach((el) => { FR[el.dataset.i18n] = el.hasAttribute("data-split") ? el.dataset.text : el.textContent; });
  $$("[data-i18n-ph]").forEach((el) => { FR[el.dataset.i18nPh] = el.placeholder; });
  $$("[data-i18n-aria]").forEach((el) => { FR[el.dataset.i18nAria] = el.getAttribute("aria-label"); });
  $$("[data-i18n-alt]").forEach((el) => { FR[el.dataset.i18nAlt] = el.getAttribute("alt"); });
  FR.docTitle = document.title;

  let lang = "fr";
  function t(key) { return MSG[lang][key]; }

  /* Bandeau de majorité (mémorisé dans le navigateur) */
  const AGE = {
    fr: { text: "Ce site présente des univers liés aux boissons alcoolisées. Êtes-vous majeur ?", yes: "Oui, j’ai 18 ans ou plus", no: "Non", label: "Vérification de l’âge" },
    en: { text: "This site showcases universes linked to alcoholic drinks. Are you of legal drinking age?", yes: "Yes, I am 18 or over", no: "No", label: "Age check" },
  };
  function renderAgeGate() {
    let seen = false;
    try { seen = localStorage.getItem("argraphic-age") === "ok"; } catch (_) { /* stockage indisponible */ }
    let bar = $(".age-gate");
    if (seen) { if (bar) bar.remove(); return; }
    const a = AGE[lang];
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "age-gate";
      bar.setAttribute("role", "region");
      bar.innerHTML = '<p class="age-gate__text"></p><div class="age-gate__btns"><button type="button" class="age-gate__yes"></button><button type="button" class="age-gate__no"></button></div>';
      $(".age-gate__yes", bar).addEventListener("click", () => {
        try { localStorage.setItem("argraphic-age", "ok"); } catch (_) { /* rien */ }
        bar.remove();
      });
      $(".age-gate__no", bar).addEventListener("click", () => { location.href = "https://www.alcool-info-service.fr/"; });
      document.body.appendChild(bar);
    }
    bar.setAttribute("aria-label", a.label);
    $(".age-gate__text", bar).textContent = a.text;
    $(".age-gate__yes", bar).textContent = a.yes;
    $(".age-gate__no", bar).textContent = a.no;
  }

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
    $$("[data-i18n-alt]").forEach((el) => { const v = dict[el.dataset.i18nAlt]; if (v) el.setAttribute("alt", v); });
    document.title = lang === "en" ? (document.body.dataset.titleEn || EN.docTitle) : FR.docTitle;
    root.lang = lang;
    $$("[data-lang-block]").forEach((el) => { el.hidden = el.dataset.langBlock !== lang; });
    const metaDesc = $('meta[name="description"]');
    if (metaDesc) {
      if (!metaDesc.dataset.fr) metaDesc.dataset.fr = metaDesc.content;
      metaDesc.content = lang === "en" && document.body.dataset.descEn ? document.body.dataset.descEn : metaDesc.dataset.fr;
    }
    const cur = $("[data-lang-current]");
    if (cur) cur.textContent = lang === "en" ? "En" : "Fr";
    $$(".lang__list [data-lang]").forEach((li) => li.setAttribute("aria-selected", String(li.dataset.lang === lang)));
    try { localStorage.setItem("argraphic-lang", lang); } catch (_) { /* stockage indisponible */ }
    $$("textarea[data-autofilled]").forEach((ta) => { ta.value = ""; });
    prefillFromParams();
    renderAgeGate();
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
  else { prefillFromParams(); renderAgeGate(); }

  applyMode();

  if (location.hash === "#contact") {
    window.addEventListener("load", () => goToContact(false), { once: true });
  }
})();
