// Prevent browser from restoring scroll position on reload
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

window.onbeforeunload = function () {
  window.scrollTo(0, 0);
};

window.scrollTo(0, 0);

document.addEventListener('DOMContentLoaded', () => {
  const isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  // ======================================================
  // ULTRA-OPTIMIZED PARTICLE SYSTEM
  // Fixed canvas (viewport size only), Float32Array SoA,
  // spatial grid hash, batched draws, cursor magnetism.
  // ======================================================
  const canvas = document.getElementById('particleCanvas');
  const ctx = canvas.getContext('2d', { alpha: true });

  const N = isMobile ? 25 : 50;
  const CONNECT = 120;
  const CONNECT_SQ = CONNECT * CONNECT;
  const MAG_R = 200;
  const MAG_R_SQ = MAG_R * MAG_R;
  const MAG_STR = 0.012;
  const FRICTION = 0.985;
  const DRIFT = 0.25;
  const CELL = CONNECT;
  const TWO_PI = Math.PI * 2;

  // SoA typed arrays
  const px = new Float32Array(N);
  const py = new Float32Array(N);
  const vx = new Float32Array(N);
  const vy = new Float32Array(N);
  const pr = new Float32Array(N);
  const pCol = new Uint8Array(N);

  const COLORS = [
    'rgba(59,130,246,',
    'rgba(139,92,246,',
    'rgba(34,211,238,',
  ];

  let cw = 0, ch = 0;
  let mx = -9999, my = -9999, mActive = false;

  const resize = () => {
    cw = canvas.width = window.innerWidth;
    ch = canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  // Init
  for (let i = 0; i < N; i++) {
    px[i] = Math.random() * cw;
    py[i] = Math.random() * ch;
    vx[i] = (Math.random() - 0.5) * DRIFT;
    vy[i] = (Math.random() - 0.5) * DRIFT;
    pr[i] = Math.random() * 1.5 + 0.6;
    pCol[i] = Math.floor(Math.random() * 3);
  }

  // Mouse
  document.addEventListener('mousemove', e => {
    mx = e.clientX;
    my = e.clientY;
    mActive = true;
  });
  document.addEventListener('mouseleave', () => { mActive = false; });

  // Spatial grid
  const grid = new Map();
  const hk = (a, b) => (a * 73856093) ^ (b * 19349663);

  const buildGrid = () => {
    grid.clear();
    for (let i = 0; i < N; i++) {
      const k = hk((px[i] / CELL) | 0, (py[i] / CELL) | 0);
      let b = grid.get(k);
      if (!b) { b = []; grid.set(k, b); }
      b.push(i);
    }
  };

  // Animation
  const tick = () => {
    ctx.clearRect(0, 0, cw, ch);

    // Physics
    for (let i = 0; i < N; i++) {
      if (mActive) {
        const dx = mx - px[i];
        const dy = my - py[i];
        const d2 = dx * dx + dy * dy;
        if (d2 < MAG_R_SQ && d2 > 1) {
          const d = Math.sqrt(d2);
          const f = MAG_STR * (1 - d / MAG_R);
          vx[i] += (dx / d) * f;
          vy[i] += (dy / d) * f;
        }
      }

      vx[i] *= FRICTION;
      vy[i] *= FRICTION;
      px[i] += vx[i];
      py[i] += vy[i];

      if (px[i] < -10) px[i] += cw + 20;
      if (px[i] > cw + 10) px[i] -= cw + 20;
      if (py[i] < -10) py[i] += ch + 20;
      if (py[i] > ch + 10) py[i] -= ch + 20;
    }

    buildGrid();

    // Lines (single batched path)
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(59,130,246,0.07)';
    ctx.lineWidth = 0.5;

    for (let i = 0; i < N; i++) {
      const cx = (px[i] / CELL) | 0;
      const cy = (py[i] / CELL) | 0;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const b = grid.get(hk(cx + dx, cy + dy));
          if (!b) continue;
          for (let k = 0; k < b.length; k++) {
            const j = b[k];
            if (j <= i) continue;
            const ddx = px[i] - px[j];
            const ddy = py[i] - py[j];
            if (ddx * ddx + ddy * ddy < CONNECT_SQ) {
              ctx.moveTo(px[i], py[i]);
              ctx.lineTo(px[j], py[j]);
            }
          }
        }
      }
    }
    ctx.stroke();

    // Dots (batched by color)
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        if (pCol[i] !== c) continue;
        ctx.moveTo(px[i] + pr[i], py[i]);
        ctx.arc(px[i], py[i], pr[i], 0, TWO_PI);
      }
      ctx.fillStyle = COLORS[c] + '0.25)';
      ctx.fill();
    }

    // Glow near cursor
    if (mActive) {
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const dx = mx - px[i];
        const dy = my - py[i];
        const d2 = dx * dx + dy * dy;
        if (d2 < MAG_R_SQ) {
          const boost = 1 - Math.sqrt(d2) / MAG_R;
          const r = pr[i] + boost * 3;
          ctx.moveTo(px[i] + r, py[i]);
          ctx.arc(px[i], py[i], r, 0, TWO_PI);
        }
      }
      ctx.fillStyle = 'rgba(59,130,246,0.15)';
      ctx.fill();
    }

    requestAnimationFrame(tick);
  };
  tick();

  // ======================================================
  // MOUSE GLOW (shared mouse state)
  // ======================================================
  const glow = document.getElementById('mouseGlow');
  if (!isMobile && glow) {
    let gx = 0, gy = 0;
    const followGlow = () => {
      if (mActive) {
        glow.style.opacity = '1';
        gx += (mx - gx) * 0.05;
        gy += (my - gy) * 0.05;
      } else {
        glow.style.opacity = '0';
      }
      glow.style.transform = `translate3d(${gx - 250}px, ${gy - 250}px, 0)`;
      requestAnimationFrame(followGlow);
    };
    followGlow();
  }

  // ======================================================
  // SCROLL PROGRESS
  // ======================================================
  const bar = document.getElementById('scrollProgress');
  const updateBar = () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? window.scrollY / h : 0})`;
  };
  window.addEventListener('scroll', updateBar, { passive: true });

  // ======================================================
  // NAVBAR
  // ======================================================
  const nav = document.getElementById('navbar');
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });

  // ======================================================
  // COUNTER ANIMATION
  // ======================================================
  const animateCounters = () => {
    document.querySelectorAll('.hero__stat').forEach((s, i) => {
      const el = s.querySelector('.hero__stat-number');
      const target = parseInt(el.dataset.target);
      const suffix = el.dataset.suffix || '';
      const dur = 2000;
      const t0 = performance.now();
      setTimeout(() => {
        s.style.transition = 'opacity .6s ease, transform .6s ease';
        s.style.opacity = '1';
        s.style.transform = 'translateY(0)';
      }, i * 200);
      s.style.transform = 'translateY(20px)';
      const step = (now) => {
        const dt = now - t0 - i * 200;
        if (dt < 0) { requestAnimationFrame(step); return; }
        const p = Math.min(dt / dur, 1);
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.floor(target * e) + (p >= 1 ? suffix : '');
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };

  // ======================================================
  // TILT + MAGNETIC BUTTONS
  // ======================================================
  if (!isMobile) {
    document.querySelectorAll('.benefit-card').forEach(card => {
      card.addEventListener('mousemove', e => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5;
        const y = (e.clientY - r.top) / r.height - .5;
        card.style.transform = `translateY(-8px) perspective(600px) rotateX(${-y * 6}deg) rotateY(${x * 6}deg)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
        card.style.transition = 'all .45s cubic-bezier(.4,0,.2,1)';
      });
      card.addEventListener('mouseenter', () => {
        card.style.transition = 'box-shadow .45s ease, transform .1s ease';
      });
    });

    document.querySelectorAll('.btn-primary').forEach(btn => {
      btn.addEventListener('mousemove', e => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        btn.style.transform = `translate(${x * .15}px, ${y * .15}px) scale(1.03)`;
      });
      btn.addEventListener('mouseleave', () => { btn.style.transform = ''; });
    });
  }

  // ======================================================
  // GSAP + SCROLLTRIGGER
  // ======================================================
  const initGSAP = () => {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
      requestAnimationFrame(initGSAP);
      return;
    }
    gsap.registerPlugin(ScrollTrigger);

    // Reveals
    document.querySelectorAll('.reveal').forEach(el => {
      gsap.fromTo(el,
        { opacity: 0, y: 50 },
        {
          opacity: 1, y: 0, duration: 0.8, ease: 'power4.out',
          scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none none' },
        }
      );
    });

    // Counters
    ScrollTrigger.create({
      trigger: '.hero__stats', start: 'top 85%', once: true,
      onEnter: animateCounters,
    });

    // Parallax images: scale .85 -> 1.05
    document.querySelectorAll('.parallax-container').forEach(c => {
      gsap.fromTo(c,
        { scale: .85, opacity: 0 },
        {
          scale: 1.05, opacity: 1, duration: 1.0, ease: 'power3.out',
          scrollTrigger: { trigger: c, start: 'top bottom', end: '+=600', scrub: 1.0 },
        }
      );
      const img = c.querySelector('.parallax-image');
      if (img) {
        gsap.fromTo(img,
          { yPercent: -10 },
          {
            yPercent: 10, ease: 'none',
            scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: 1.0 },
          }
        );
      }
    });

    // Feature lists
    document.querySelectorAll('.showcase__features').forEach(list => {
      gsap.fromTo(list.querySelectorAll('li'),
        { opacity: 0, x: -30 },
        {
          opacity: 1, x: 0, duration: 0.5, ease: 'power4.out', stagger: 0.1,
          scrollTrigger: { trigger: list, start: 'top 88%', toggleActions: 'play none none none' },
        }
      );
    });

    // Benefit cards animation (Moved to Modal logic)
    // We remove the scrollTrigger here since it's now inside a modal.

    // CTA box
    const ctaBox = document.querySelector('.cta-final__box');
    if (ctaBox) {
      gsap.fromTo(ctaBox,
        { opacity: 0, y: 80, scale: .9 },
        {
          opacity: 1, y: 0, scale: 1, duration: 0.9, ease: 'power4.out',
          scrollTrigger: { trigger: ctaBox, start: 'top 85%', toggleActions: 'play none none none' },
        }
      );
    }

    // Image tags
    document.querySelectorAll('.showcase__image-tag').forEach(tag => {
      gsap.fromTo(tag,
        { opacity: 0, y: -20, scale: .7 },
        {
          opacity: 1, y: 0, scale: 1, duration: 0.7, delay: 0.2, ease: 'elastic.out(1, 0.7)',
          scrollTrigger: { trigger: tag.parentElement, start: 'top 75%', toggleActions: 'play none none none' },
        }
      );
    });

    // Hero grid parallax
    gsap.to('.hero__grid', {
      backgroundPosition: '120px 120px',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1.0 },
    });

    // Aurora parallax
    document.querySelectorAll('.aurora__beam').forEach((b, i) => {
      gsap.to(b, {
        y: (i % 2 === 0 ? -80 : 80),
        scrollTrigger: { trigger: 'body', start: 'top top', end: 'bottom bottom', scrub: 2 },
      });
    });
  };

  initGSAP();

  // ======================================================
  // LENIS SMOOTH SCROLL (Ultra Premium)
  // ======================================================
  if (typeof Lenis !== 'undefined') {
    const lenis = new Lenis({
      duration: 0.95,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smooth: true,
      smoothTouch: false
    });

    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    
    // Sync ScrollTrigger with Lenis
    if (typeof ScrollTrigger !== 'undefined') {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0, 0);
    }
  }

  // ======================================================
  // MODAL LOGIC
  // ======================================================
  const btnOpenBenefits = document.getElementById('btn-open-benefits');
  const modalBenefits = document.getElementById('benefitsModal');
  const btnCloseBenefits = document.getElementById('closeBenefits');
  const backdropBenefits = modalBenefits ? modalBenefits.querySelector('.benefits-modal__backdrop') : null;

  function openBenefitsModal(e) {
    if (e) e.preventDefault();
    if (typeof closeCalcModal === 'function' && document.getElementById('calcModal')?.classList.contains('is-active')) {
      closeCalcModal();
    }
    modalBenefits.classList.add('is-active');
    document.body.style.overflow = 'hidden';
    
    // Animate cards on open
    gsap.fromTo('.benefit-card',
      { opacity: 0, y: 40, scale: .95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'power4.out', stagger: 0.05, delay: 0.1 }
    );
  }

  function closeBenefitsModal() {
    modalBenefits.classList.remove('is-active');
    document.body.style.overflow = '';
  }

  if (btnOpenBenefits) btnOpenBenefits.addEventListener('click', openBenefitsModal);
  if (btnCloseBenefits) btnCloseBenefits.addEventListener('click', closeBenefitsModal);
  if (backdropBenefits) backdropBenefits.addEventListener('click', closeBenefitsModal);

  // ======================================================
  // CALC MODAL LOGIC
  // ======================================================
  const btnOpenCalc = document.getElementById('btn-open-calc');
  const modalCalc = document.getElementById('calcModal');
  const btnCloseCalc = document.getElementById('closeCalc');
  const backdropCalc = modalCalc ? modalCalc.querySelector('.benefits-modal__backdrop') : null;

  function openCalcModal(e) {
    if (e) e.preventDefault();
    if (typeof closeBenefitsModal === 'function' && document.getElementById('benefitsModal')?.classList.contains('is-active')) {
      closeBenefitsModal();
    }
    if (modalCalc) modalCalc.classList.add('is-active');
    document.body.style.overflow = 'hidden';
  }

  function closeCalcModal() {
    if (modalCalc) modalCalc.classList.remove('is-active');
    document.body.style.overflow = '';
  }

  if (btnOpenCalc) btnOpenCalc.addEventListener('click', openCalcModal);
  if (btnCloseCalc) btnCloseCalc.addEventListener('click', closeCalcModal);
  if (backdropCalc) backdropCalc.addEventListener('click', closeCalcModal);

  // ======================================================
  // LIGHTBOX LOGIC
  // ======================================================
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox__img');
  const lightboxCloseBtn = document.getElementById('lightbox__close');
  const lightboxBackdrop = lightbox ? lightbox.querySelector('.lightbox__backdrop') : null;

  if (lightbox && lightboxImg) {
    const openLightbox = (src) => {
      lightboxImg.src = src;
      lightbox.classList.add('is-active');
      document.body.style.overflow = 'hidden';
    };

    const closeLightbox = () => {
      lightbox.classList.remove('is-active');
      document.body.style.overflow = '';
      setTimeout(() => lightboxImg.src = '', 300); // clear after transition
    };

    document.querySelectorAll('.portfolio__item[data-lightbox]').forEach(item => {
      item.addEventListener('click', () => {
        openLightbox(item.getAttribute('data-lightbox'));
      });
    });

    if (lightboxCloseBtn) lightboxCloseBtn.addEventListener('click', closeLightbox);
    if (lightboxBackdrop) lightboxBackdrop.addEventListener('click', closeLightbox);
  }

  // ======================================================
  // FAQ ACCORDION
  // ======================================================
  document.querySelectorAll('.faq__question').forEach(btn => {
    btn.addEventListener('click', () => {
      const isExpanded = btn.getAttribute('aria-expanded') === 'true';
      const answer = btn.nextElementSibling;
      const inner = answer.querySelector('.faq__answer-inner');
      
      // Close all others
      document.querySelectorAll('.faq__question').forEach(otherBtn => {
        if (otherBtn !== btn) {
          otherBtn.setAttribute('aria-expanded', 'false');
          otherBtn.nextElementSibling.style.height = '0px';
        }
      });

      // Toggle current
      if (isExpanded) {
        btn.setAttribute('aria-expanded', 'false');
        answer.style.height = '0px';
      } else {
        btn.setAttribute('aria-expanded', 'true');
        answer.style.height = inner.getBoundingClientRect().height + 'px';
      }
    });
  });

  // ======================================================
  // CALCULATOR WIDGET
  // ======================================================
  const calcTipo = document.getElementById('calc-tipo');
  const calcPaginas = document.getElementById('calc-paginas');
  const calcComplejidad = document.getElementById('calc-complejidad');
  const calcUrgencia = document.getElementById('calc-urgencia');
  const calcPrecio = document.getElementById('calc-precio');
  const btnCotizarCalc1 = document.getElementById('btn-cotizar-calc-1');
  const btnCotizarCalc2 = document.getElementById('btn-cotizar-calc-2');
  const grpPaginas = document.getElementById('grp-paginas');
  const calcInforme = document.getElementById('calc-informe');
  const grpInforme = document.getElementById('grp-informe');
  const lblPaginas = document.getElementById('lbl-paginas');

  const updateCalculator = () => {
    if (!calcTipo) return;
    const tipo = calcTipo.value;
    let paginas = parseInt(calcPaginas.value) || 1;
    let pagsInforme = parseInt(calcInforme?.value) || 1;
    const complejidad = calcComplejidad.value;
    const urgencia = calcUrgencia.value;

    // Forzar mínimo de 6 diapositivas si aplica
    if (tipo === 'diapositivas' || tipo === 'diapositivas_informe') {
      calcPaginas.min = 6;
      if (paginas < 6) {
        paginas = 6;
        calcPaginas.value = 6;
      }
    } else {
      calcPaginas.min = 1;
    }
    
    if (lblPaginas) lblPaginas.textContent = 'Número de Páginas / Diapositivas';
    if (grpInforme) grpInforme.style.display = 'none';
    
    let price = 5; // Base price

    if (tipo === 'infografia') {
      price = 5; // Base de 5
      grpPaginas.style.display = 'none';
    } else {
      grpPaginas.style.display = 'flex';
      if (tipo === 'examen_seb') {
        if (lblPaginas) lblPaginas.textContent = 'Cantidad de Exámenes';
        let paquetesDe5 = Math.floor(paginas / 5);
        let resto = paginas % 5;
        price = (paquetesDe5 * 10) + (resto * 2.5);
        if (price === 0) price = 2.5; // Mínimo
      } else if (tipo === 'diapositivas') {
        price = 8;
        if (paginas > 20) price += (paginas - 20) * 0.5; // Solo afecta si pasa de 20
      } else if (tipo === 'diapositivas_informe') {
        if (grpInforme) grpInforme.style.display = 'flex';
        if (lblPaginas) lblPaginas.textContent = 'Número de Diapositivas';
        price = 12;
        const totalHojas = paginas + pagsInforme;
        if (totalHojas > 50) price += (totalHojas - 50) * 1; // Sube $1 por hoja combinada solo después de 50
      } else if (tipo === 'ensayo') {
        price = 5;
        if (paginas > 3) price += (paginas - 3) * 0.15;
      }
    }

    if (complejidad === 'alta') price += 2;
    if (urgencia === 'urgente') price += 2;
    
    // Aplicar límites máximos exigidos
    if (tipo === 'infografia') {
      if (price > 8) price = 8;
      if (price < 5) price = 5;
    } else if (tipo === 'diapositivas') {
      if (price > 12) price = 12; // Tope máximo absoluto
      if (price < 7) price = 7;   // Tope mínimo absoluto
    } else if (tipo === 'diapositivas_informe') {
      const totalHojas = paginas + pagsInforme;
      if (totalHojas <= 50 && price > 15) price = 15; // Tope máximo 15 a menos que el combinado pase de 50 hojas
    } else if (tipo === 'ensayo') {
      if (paginas > 100) {
        price = 35; // Regla especial: arriba de 100 vale 35
      } else if (price > 18) {
        price = 18; // Tope máximo 18 normal
      }
    }

    // Round to nearest 0.5
    price = Math.round(price * 2) / 2;
    calcPrecio.textContent = `~$${price.toFixed(2)}`;
  };

  [calcTipo, calcPaginas, calcInforme, calcComplejidad, calcUrgencia].forEach(el => {
    if(el) el.addEventListener('input', updateCalculator);
  });
  
  if (calcTipo) updateCalculator();

  const setupCalcBtn = (btn, phone) => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      const tipoText = calcTipo.options[calcTipo.selectedIndex].text;
      const paginas = calcPaginas.value;
      const compText = calcComplejidad.options[calcComplejidad.selectedIndex].text;
      const urgText = calcUrgencia.options[calcUrgencia.selectedIndex].text;
      const precio = calcPrecio.textContent.replace('~', '');
      
      let msg = `Buenas, quiero cotizar un trabajo.\n`;
      msg += `Tipo: ${tipoText}\n`;
      if (calcTipo.value === 'diapositivas_informe') {
        msg += `Diapositivas: ${paginas}\n`;
        msg += `Páginas del Informe: ${calcInforme.value}\n`;
      } else if (calcTipo.value !== 'infografia') {
        msg += `Cantidad/Páginas: ${paginas}\n`;
      }
      msg += `Complejidad: ${compText}\n`;
      msg += `Plazo: ${urgText}\n`;
      msg += `El cotizador aproximado indica ${precio}. ¿Podemos proceder?`;
      
      const wUrl = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
      window.open(wUrl, '_blank');
    });
  };

  setupCalcBtn(btnCotizarCalc1, '593960957348');
  setupCalcBtn(btnCotizarCalc2, '593968097631');

});
