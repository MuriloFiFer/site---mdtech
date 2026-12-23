/* MD Tech — interações do site (sem dependências) */
(() => {
  'use strict';
  const doc = document;
  const $ = (s, el = doc) => el.querySelector(s);
  const $$ = (s, el = doc) => Array.from(el.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const CFG = window.MD_CONFIG || {};
  const LOCALE = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' }[CFG.lang] || 'pt-BR';

  /* ---------- Navbar dinâmica ---------- */
  const nav = $('#nav');
  const onScrollNav = () => nav && nav.classList.toggle('is-scrolled', window.scrollY > 24);
  onScrollNav();
  window.addEventListener('scroll', onScrollNav, { passive: true });

  /* ---------- Dropdowns (produtos e idioma) ---------- */
  const dds = $$('[data-dd]');
  const closeAll = (except) => dds.forEach((dd) => {
    if (dd === except) return;
    const b = $('button', dd);
    const p = $('.dropdown, .lang__menu', dd);
    b && b.setAttribute('aria-expanded', 'false');
    p && p.classList.remove('is-open');
  });
  dds.forEach((dd) => {
    const btn = $('button', dd);
    const panel = $('.dropdown, .lang__menu', dd);
    if (!btn || !panel) return;
    const set = (open) => {
      if (open) closeAll(dd);
      btn.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('is-open', open);
    };
    btn.addEventListener('click', (e) => { e.stopPropagation(); set(btn.getAttribute('aria-expanded') !== 'true'); });
    if (window.matchMedia('(hover: hover)').matches && panel.classList.contains('dropdown')) {
      let t;
      dd.addEventListener('mouseenter', () => { clearTimeout(t); set(true); });
      dd.addEventListener('mouseleave', () => { t = setTimeout(() => set(false), 160); });
    }
    dd.addEventListener('keydown', (e) => { if (e.key === 'Escape') { set(false); btn.focus(); } });
  });
  doc.addEventListener('click', (e) => { if (!e.target.closest('[data-dd]')) closeAll(); });

  /* Preferência de idioma */
  $$('.lang__menu a[data-lang]').forEach((a) => a.addEventListener('click', () => {
    try { localStorage.setItem('md-lang', a.dataset.lang); } catch (_) { /* sem storage */ }
  }));

  /* ---------- Menu mobile ---------- */
  const toggle = $('.nav__toggle');
  const mnav = $('#mnav');
  if (toggle && mnav) {
    const setMenu = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      mnav.classList.toggle('is-open', open);
      doc.body.classList.toggle('menu-open', open);
    };
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    $$('a', mnav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    $$('[data-msub]', mnav).forEach((b) => b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open));
      b.nextElementSibling.classList.toggle('is-open', open);
    }));
    doc.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
    window.addEventListener('resize', () => { if (window.innerWidth > 1180) setMenu(false); });
  }

  /* Storytelling mobile: clona cada tela para dentro do seu passo (antes do reveal) */
  $$('[data-story]').forEach((story) => {
    const views = $$('.story-view', story);
    $$('[data-thumb]', story).forEach((slot) => {
      const v = views.find((x) => x.dataset.view === slot.dataset.thumb);
      if (v && v.firstElementChild) { const c = v.firstElementChild.cloneNode(true); c.setAttribute('aria-hidden', 'true'); slot.appendChild(c); }
    });
  });

  /* ---------- Scroll reveal ---------- */
  const revealEls = $$('[data-reveal], .grow-x, .grow-y');
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Contadores (indicadores ilustrativos) ---------- */
  const fmt = (v, d) => new Intl.NumberFormat(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  const counters = $$('[data-count]');
  const runCounter = (el) => {
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || '0', 10);
    const suf = el.dataset.suffix || '';
    if (reduceMotion.matches) { el.textContent = fmt(target, dec) + suf; return; }
    const t0 = performance.now(); const dur = 1400;
    const step = (now) => {
      const p = Math.min((now - t0) / dur, 1);
      el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)), dec) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window) {
    const co = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { runCounter(en.target); co.unobserve(en.target); }
    }), { threshold: 0.6 });
    counters.forEach((el) => co.observe(el));
  }

  /* Cronômetros das máquinas (somente visuais) */
  const ticks = $$('[data-tick]');
  if (ticks.length && !reduceMotion.matches) {
    const pad = (n) => String(n).padStart(2, '0');
    const state = ticks.map((el) => ({ el, s: parseInt(el.dataset.tick, 10) }));
    setInterval(() => {
      if (doc.hidden) return;
      state.forEach((o) => {
        o.s += 1;
        o.el.textContent = `${pad(Math.floor(o.s / 3600))}:${pad(Math.floor(o.s / 60) % 60)}:${pad(o.s % 60)}`;
      });
    }, 1000);
  }

  /* ---------- Parallax suave + tilt do hero ---------- */
  const parallax = $$('[data-parallax]');
  const tilt = $$('[data-tilt]');
  if (!reduceMotion.matches) {
    let ticking = false;
    const update = () => {
      const vh = window.innerHeight;
      parallax.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const speed = parseFloat(el.dataset.parallax) || 0.1;
        const offset = (r.top + r.height / 2 - vh / 2) * speed * -1;
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      });
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();

    if (window.matchMedia('(hover: hover) and (min-width: 981px)').matches) {
      tilt.forEach((wrap) => {
        const stage = $('.hero-visual__stage', wrap);
        if (!stage) return;
        wrap.addEventListener('pointermove', (e) => {
          const r = wrap.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          stage.style.setProperty('--ry', `${(-9 + x * 8).toFixed(2)}deg`);
          stage.style.setProperty('--rx', `${(4 - y * 6).toFixed(2)}deg`);
        });
        wrap.addEventListener('pointerleave', () => { stage.style.removeProperty('--ry'); stage.style.removeProperty('--rx'); });
      });
    }
  }

  /* ---------- Spotlight nos cards ---------- */
  doc.addEventListener('pointermove', (e) => {
    const card = e.target.closest && e.target.closest('.card--spot');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });

  /* ---------- Storytelling (MD Monitor) ---------- */
  $$('[data-story]').forEach((story) => {
    const steps = $$('.story-step', story);
    const views = $$('.story-view', story);
    const bars = $$('.story__progress i', story);
    const activate = (n) => {
      steps.forEach((s) => s.classList.toggle('is-active', s.dataset.step === n));
      views.forEach((v) => v.classList.toggle('is-active', v.dataset.view === n));
      bars.forEach((b, i) => b.classList.toggle('is-done', i < parseInt(n, 10)));
      const active = views.find((v) => v.dataset.view === n);
      active && $$('.grow-x, .grow-y', active).forEach((g) => g.classList.add('is-in'));
    };
    if (!('IntersectionObserver' in window)) return;
    const so = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) activate(en.target.dataset.step); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach((s) => so.observe(s));
  });

  /* ---------- Fluxo de integração interativo ---------- */
  $$('[data-flow]').forEach((flow) => {
    const nodes = $$('[data-flow-node]', flow);
    const panels = $$('[data-flow-panel]', flow);
    let auto = null; let idx = 0;
    const show = (n) => {
      nodes.forEach((b) => { const on = b.dataset.flowNode === n; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
      panels.forEach((p) => p.classList.toggle('is-active', p.dataset.flowPanel === n));
    };
    nodes.forEach((b, i) => {
      b.addEventListener('click', () => { clearInterval(auto); auto = null; idx = i; show(b.dataset.flowNode); });
      b.addEventListener('mouseenter', () => { if (auto) { clearInterval(auto); auto = null; } idx = i; show(b.dataset.flowNode); });
    });
    if (!reduceMotion.matches && 'IntersectionObserver' in window) {
      const fo = new IntersectionObserver(([en]) => {
        if (en.isIntersecting && auto === null && idx === 0) {
          auto = setInterval(() => { idx = (idx + 1) % nodes.length; show(nodes[idx].dataset.flowNode); }, 3200);
        } else if (!en.isIntersecting && auto) { clearInterval(auto); auto = null; }
      }, { threshold: 0.4 });
      fo.observe(flow);
    }
  });

  /* ---------- Tabs acessíveis ---------- */
  $$('[data-tabs]').forEach((wrap) => {
    const tabs = $$('[role="tab"]', wrap);
    const select = (tab) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = doc.getElementById(t.getAttribute('aria-controls'));
        if (panel) {
          panel.hidden = !on;
          if (on) $$('.grow-x, .grow-y', panel).forEach((g) => g.classList.add('is-in'));
        }
      });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        let n = null;
        if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') n = tabs[0];
        if (e.key === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); n.focus(); select(n); }
      });
    });
  });

  /* ---------- Formulário de contato ---------- */
  const form = $('#form');
  if (form) {
    const status = $('.form__status', form);
    const params = new URLSearchParams(location.search);
    const pre = params.get('produto');
    const sel = $('#f-product', form);
    if (pre && sel && $(`option[value="${CSS.escape(pre)}"]`, sel)) sel.value = pre;

    const wa = $$('[data-wa]');
    const waText = form.dataset.waText || '';
    const buildWa = () => {
      if (!CFG.whatsapp) return;
      const name = $('#f-name', form).value.trim();
      const prod = sel && sel.value ? sel.options[sel.selectedIndex].text : '';
      const txt = [waText, name && `— ${name}`, prod && `(${prod})`].filter(Boolean).join(' ');
      wa.forEach((a) => { a.href = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(txt)}`; });
    };
    buildWa();
    form.addEventListener('input', buildWa);

    const showStatus = (msg, ok) => {
      status.textContent = msg;
      status.className = `form__status ${ok ? 'is-ok' : 'is-err'}`;
    };
    const validate = () => {
      let ok = true;
      $$('.field', form).forEach((f) => {
        const input = $('input, select, textarea', f);
        if (!input) return;
        let bad = input.required && !input.value.trim();
        if (!bad && input.type === 'email' && input.value) bad = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
        if (!bad && input.type === 'tel' && input.value) bad = input.value.replace(/\D/g, '').length < 8;
        f.classList.toggle('is-invalid', bad);
        input.setAttribute('aria-invalid', String(bad));
        if (bad && ok) { input.focus(); ok = false; }
      });
      const consent = $('input[name="consentimento"]', form);
      if (consent && !consent.checked) { if (ok) consent.focus(); consent.parentElement.style.color = '#ff8a8a'; ok = false; }
      else if (consent) consent.parentElement.style.color = '';
      return ok;
    };
    $$('input, select, textarea', form).forEach((i) => i.addEventListener('change', () => i.closest('.field') && i.closest('.field').classList.remove('is-invalid')));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if ($('input[name="website"]', form).value) return; // honeypot
      if (!validate()) return;
      const data = new FormData(form);
      const btn = $('button[type="submit"]', form);
      if (CFG.formEndpoint) {
        btn.disabled = true;
        try {
          const res = await fetch(CFG.formEndpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
          if (!res.ok) throw new Error(String(res.status));
          showStatus(form.dataset.msgOk, true);
          form.reset();
        } catch (_) {
          showStatus(form.dataset.msgErr, false);
        } finally { btn.disabled = false; }
      } else if (CFG.email) {
        const lines = [];
        data.forEach((v, k) => { if (!['website', 'consentimento'].includes(k) && v) lines.push(`${k}: ${v}`); });
        location.href = `mailto:${CFG.email}?subject=${encodeURIComponent(form.dataset.subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
        showStatus(form.dataset.msgMailto, true);
      } else {
        showStatus(form.dataset.msgNoconfig, false);
      }
    });
  }
})();
