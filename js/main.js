/**
 * Aitmaad Engineering - Main JavaScript Orchestration
 * Spec: Sections 5, 6, 8, 12
 */

import { i18n } from './i18n.js?v=4';
import { Hero3DScene } from './hero3d.js?v=6';
import { ProjectsManager } from './projects.js?v=4';
import { QuoteFormHandler } from './forms.js';
import { testimonials } from '../data/testimonials.js';
import { AnimationEngine } from './animations.js?v=6';


class AitmaadApp {
  constructor() {
    this.initPreloader();
    this.initHeader();
    this.initMobileMenu();
    this.initScrollReveal();
    this.initScrollProgress();

    this.initBackToTop();
    this.initCustomCursor();
    this.initCookieNotice();
    this.initCounters();
    this.initWordRotator();
    this.initTestimonialSlider();
    this.initAccordions();
    this.initCardTilt();
    this.initDynamicCMS();
    this.initModules();
  }

  // Preloader (Spec 5.5: Fast, non-blocking, once per session)
  initPreloader() {
    const preloader = document.getElementById('site-preloader');
    if (!preloader) return;

    const hasSeen = sessionStorage.getItem('aitmaad_preloader_seen');
    const isMobile = window.matchMedia('(max-width: 768px)').matches;
    if (hasSeen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      preloader.style.display = 'none';
      preloader.remove();
      return;
    }

    setTimeout(() => {
      preloader.classList.add('fade-out');
      sessionStorage.setItem('aitmaad_preloader_seen', 'true');
      setTimeout(() => {
        preloader.remove();
      }, 450);
    }, isMobile ? 250 : 600);
  }

  // Header Scroll Transformation (Spec 5.1)
  initHeader() {
    const header = document.querySelector('.site-header');
    if (!header) return;

    const onScroll = () => {
      if (window.scrollY > 60) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Language Toggle Click Handlers
    document.querySelectorAll('.lang-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        i18n.toggleLanguage();
      });
    });
  }

  // Mobile Menu (Spec 5.2)
  initMobileMenu() {
    const toggleBtn = document.querySelector('.mobile-nav-toggle');
    const menu = document.querySelector('.mobile-menu');
    if (!toggleBtn || !menu) return;

    const closeMenu = () => {
      menu.classList.remove('active');
      toggleBtn.classList.remove('active');
      document.body.style.overflow = '';
    };

    toggleBtn.addEventListener('click', () => {
      const isOpen = menu.classList.contains('active');
      if (isOpen) {
        closeMenu();
      } else {
        menu.classList.add('active');
        toggleBtn.classList.add('active');
        document.body.style.overflow = 'hidden';
      }
    });

    // Close on link click, Escape key, resize to desktop, or bfcache restore
    menu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', closeMenu);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.classList.contains('active')) closeMenu();
    });
    window.addEventListener('pageshow', closeMenu);
    window.addEventListener('resize', () => {
      if (window.innerWidth >= 1024 && menu.classList.contains('active')) closeMenu();
    }, { passive: true });
  }

  // Scroll Reveal Animations (Phase 2 Animation System)
  initScrollReveal() {
    const revealElements = document.querySelectorAll('.reveal-up, .reveal-scale, .reveal-stagger');
    if (revealElements.length === 0) return;

    const isMobile = window.matchMedia('(max-width: 768px)').matches;
    if (isMobile || !('IntersectionObserver' in window)) {
      revealElements.forEach(el => el.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          obs.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.05,
      rootMargin: '0px 0px 40px 0px'
    });

    revealElements.forEach(el => observer.observe(el));
  }

  // Scroll Progress Bar (Spec 5.5)
  initScrollProgress() {

    const progressBar = document.getElementById('scroll-progress-bar');
    if (!progressBar) return;

    window.addEventListener('scroll', () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        const progress = (window.scrollY / totalHeight) * 100;
        progressBar.style.width = `${progress}%`;
      }
    }, { passive: true });
  }

  // Back to Top (Spec 5.5: after 600px)
  initBackToTop() {
    const btn = document.getElementById('back-to-top-btn');
    if (!btn) return;

    window.addEventListener('scroll', () => {
      if (window.scrollY > 600) {
        btn.classList.add('visible');
      } else {
        btn.classList.remove('visible');
      }
    }, { passive: true });

    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Custom Cursor for Desktop (Spec 5.5)
  initCustomCursor() {
    if (window.matchMedia('(hover: none) or (pointer: coarse)').matches) return;

    const dot = document.querySelector('.cursor-dot');
    const ring = document.querySelector('.cursor-ring');
    if (!dot || !ring) return;

    let mouseX = -100, mouseY = -100;
    let ringX = -100, ringY = -100;

    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
    });

    const loop = () => {
      ringX += (mouseX - ringX) * 0.15;
      ringY += (mouseY - ringY) * 0.15;
      ring.style.transform = `translate(${ringX}px, ${ringY}px)`;
      requestAnimationFrame(loop);
    };
    loop();

    // Hover effect on links and buttons
    const interactive = 'a, button, input, select, textarea, .filter-chip, .project-card, .service-card';
    document.querySelectorAll(interactive).forEach(el => {
      el.addEventListener('mouseenter', () => ring.classList.add('active'));
      el.addEventListener('mouseleave', () => ring.classList.remove('active'));
    });
  }

  // Cookie Notice (Spec 5.5)
  initCookieNotice() {
    const banner = document.getElementById('cookie-notice');
    if (!banner) return;

    const accepted = localStorage.getItem('aitmaad_cookie_consent');
    if (!accepted) {
      setTimeout(() => {
        banner.classList.add('visible');
        document.body.classList.add('cookie-banner-active');
      }, 1500);
    }

    const acceptBtn = document.getElementById('cookie-accept-btn');
    if (acceptBtn) {
      acceptBtn.addEventListener('click', () => {
        localStorage.setItem('aitmaad_cookie_consent', 'true');
        banner.classList.remove('visible');
        document.body.classList.remove('cookie-banner-active');
      });
    }
  }

  // Animated Stats Counters (Spec 6.4: 1.8s ease-out)
  initCounters() {
    // If GSAP is loaded, AnimationEngine handles physics counters
    if (typeof window.gsap !== 'undefined') return;

    const targets = document.querySelectorAll('[data-target]');
    if (targets.length === 0) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          if (!el.classList.contains('counted')) {
            el.classList.add('counted');
            this.runCounter(el);
          }
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -10px 0px' });

    targets.forEach(t => observer.observe(t));
  }


  runCounter(el) {
    const target = parseFloat(el.getAttribute('data-target'));
    const isDecimal = target % 1 !== 0;
    const isLarge = target >= 1000;
    const duration = isLarge ? 2400 : 1800;
    const start = performance.now();

    const update = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out quartic
      const ease = 1 - Math.pow(1 - progress, 4);
      let current;
      if (isLarge) {
        current = Math.floor(target * ease).toLocaleString('en-US');
      } else if (isDecimal) {
        current = (target * ease).toFixed(1);
      } else {
        current = Math.floor(target * ease);
      }
      el.innerText = current;

      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        el.innerText = isLarge ? Math.round(target).toLocaleString('en-US') : (isDecimal ? target.toFixed(1) : target);
      }
    };

    requestAnimationFrame(update);
  }

  // Dynamic Rotating Keyword Animation for Hero Headline
  initWordRotator() {
    const el = document.querySelector('.hero-rotating-word');
    if (!el) return;

    let currentIndex = 0;
    const defaultEnWords = ["trust", "precision", "strength", "integrity", "excellence"];
    const defaultUrWords = ["اعتماد", "معیار", "مضبوطی", "امانت داری", "برتری"];

    const getWordList = () => {
      const isUr = document.documentElement.getAttribute('lang') === 'ur' || document.documentElement.getAttribute('dir') === 'rtl';
      return isUr ? defaultUrWords : defaultEnWords;
    };

    const rotate = () => {
      const words = getWordList();
      currentIndex = (currentIndex + 1) % words.length;
      const nextWord = words[currentIndex];

      el.classList.add('word-exit');

      setTimeout(() => {
        el.textContent = nextWord;
        el.classList.remove('word-exit');
        el.classList.add('word-enter');

        // Force reflow
        void el.offsetWidth;

        el.classList.remove('word-enter');
      }, 350);
    };

    let intervalId = setInterval(rotate, 2800);

    // Reset rotation on language switch
    window.addEventListener('aitmaad:langchange', () => {
      clearInterval(intervalId);
      currentIndex = 0;
      const words = getWordList();
      el.textContent = words[0];
      el.classList.remove('word-exit', 'word-enter');
      intervalId = setInterval(rotate, 2800);
    });
  }

  // Continuous Reviews Marquee (Spec 6.10: Infinite Dynamic Ticker, Pause on Hover)
  initTestimonialSlider() {
    const track1 = document.getElementById('reviews-marquee-track-1');
    const track2 = document.getElementById('reviews-marquee-track-2');
    const wrapper = document.getElementById('reviews-marquee-wrapper');

    if (!track1) {
      const legacyContainer = document.getElementById('testimonial-slider-container');
      if (!legacyContainer) return;
      legacyContainer.innerHTML = '';
      testimonials.forEach((t, i) => {
        const slide = document.createElement('div');
        slide.className = `testimonial-slide ${i === 0 ? 'active' : ''}`;
        slide.innerHTML = `
          <p class="testimonial-text">"${t.quote}"</p>
          <h4 class="testimonial-author">${t.author}</h4>
          <div class="testimonial-org">${t.designation}, ${t.company} (${t.location})</div>
        `;
        legacyContainer.appendChild(slide);
      });
      return;
    }

    const renderCard = (t) => {
      const stars = '★'.repeat(t.rating || 5);
      const initials = t.initials || t.author.split(' ').map(n => n[0]).slice(0, 2).join('');
      return `
        <div class="review-card">
          <div class="review-card-header">
            <div class="review-stars" aria-label="${t.rating || 5} out of 5 stars">${stars}</div>
            <span class="review-badge">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
              Verified Client
            </span>
          </div>
          <p class="review-quote">"${t.quote}"</p>
          <div class="review-card-footer">
            <div class="review-avatar">${initials}</div>
            <div class="review-meta">
              <h4 class="review-author">${t.author}</h4>
              <p class="review-org">${t.designation}, <strong>${t.company}</strong></p>
              <span class="review-location-chip">📍 ${t.location}</span>
            </div>
          </div>
        </div>
      `;
    };

    const reviewsHtml = testimonials.map(renderCard).join('');
    track1.innerHTML = reviewsHtml;
    if (track2) {
      track2.innerHTML = reviewsHtml;
    }

    // Touch support for mobile pause/resume
    if (wrapper) {
      wrapper.addEventListener('touchstart', () => {
        const tracks = wrapper.querySelectorAll('.reviews-marquee-track');
        tracks.forEach(t => t.style.animationPlayState = 'paused');
      }, { passive: true });

      wrapper.addEventListener('touchend', () => {
        const tracks = wrapper.querySelectorAll('.reviews-marquee-track');
        tracks.forEach(t => t.style.animationPlayState = 'running');
      }, { passive: true });
    }
  }

  // Accordion Expand/Collapse (Spec 7.2)
  initAccordions() {
    document.querySelectorAll('.accordion-header').forEach(header => {
      header.addEventListener('click', () => {
        const item = header.parentElement;
        const isActive = item.classList.contains('active');

        // Close siblings
        const parent = item.parentElement;
        parent.querySelectorAll('.accordion-item').forEach(sibling => {
          sibling.classList.remove('active');
          const body = sibling.querySelector('.accordion-body');
          if (body) body.style.maxHeight = null;
        });

        if (!isActive) {
          item.classList.add('active');
          const body = item.querySelector('.accordion-body');
          if (body) body.style.maxHeight = body.scrollHeight + 'px';
        }
      });
    });
  }

  // Card 3D Tilt on Desktop (Spec 6.5, 8: subtle 3.5 degrees)
  initCardTilt() {
    if (window.matchMedia('(hover: none) or (pointer: coarse)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const cards = document.querySelectorAll('.service-card, .bento-card, .showcase-card, .project-card');
    cards.forEach(card => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;

        const tiltX = -(y / (rect.height / 2)) * 3.5;
        const tiltY = (x / (rect.width / 2)) * 3.5;

        card.style.transform = `perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-5px)`;
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0)';
      });
    });
  }


  async initDynamicCMS() {
    try {
      let content = null;
      try {
        const res = await fetch('/api/content');
        if (res.ok) {
          const json = await res.json();
          if (json.success) content = json;
        }
      } catch (e) {}

      if (!content) {
        const isPagesDir = window.location.pathname.includes('/pages/');
        const jsonPath = isPagesDir ? '../data/site-content.json' : 'data/site-content.json';
        const res = await fetch(jsonPath);
        if (res.ok) content = await res.json();
      }

      if (!content) return;

      // 1. Dynamic Marquee Ticker
      if (content.clientsMarquee && content.clientsMarquee.length > 0) {
        const tracks = document.querySelectorAll('.marquee-track');
        if (tracks.length > 0) {
          const clientHtml = content.clientsMarquee.map(c => `
            <div class="client-logo-item"><span style="font-family: var(--font-heading); font-weight: 700; font-size: 1.15rem; letter-spacing: 0.08em; color: var(--pine-800);">${c.name}</span></div>
          `).join('');
          tracks.forEach(track => {
            track.innerHTML = clientHtml;
          });
        }
      }

      // 2. Dynamic Hero Content (if on homepage)
      if (content.heroContent) {
        const h = content.heroContent;
        const eyebrow = document.querySelector('.hero-eyebrow-text');
        if (eyebrow && h.eyebrow) eyebrow.textContent = h.eyebrow;

        const liveBadge = document.querySelector('.live-beacon-pill span:last-child');
        if (liveBadge && h.liveBadge) liveBadge.textContent = h.liveBadge;

        const sub = document.querySelector('.hero-sub-text');
        if (sub && h.sub) sub.textContent = h.sub;

        const pBtn = document.querySelector('.hero-actions .btn-primary');
        if (pBtn && h.primaryBtnText) {
          const span = pBtn.querySelector('span');
          if (span) span.textContent = h.primaryBtnText;
          if (h.primaryBtnLink) pBtn.setAttribute('href', h.primaryBtnLink);
        }
        const sBtn = document.querySelector('.hero-actions .btn-outline');
        if (sBtn && h.secondaryBtnText) {
          const span = sBtn.querySelector('span');
          if (span) span.textContent = h.secondaryBtnText;
          if (h.secondaryBtnLink) sBtn.setAttribute('href', h.secondaryBtnLink);
        }
      }

      // 3. Dynamic Company Contact Settings
      if (content.siteSettings) {
        const s = content.siteSettings;
        if (s.phoneRaw) {
          document.querySelectorAll('a[href^="tel:"]').forEach(a => {
            a.setAttribute('href', `tel:${s.phoneRaw}`);
          });
        }
        if (s.phone) {
          document.querySelectorAll('.contact-phone-text').forEach(el => {
            el.textContent = s.phone;
          });
        }
        if (s.email) {
          document.querySelectorAll('a[href^="mailto:"]').forEach(a => {
            a.setAttribute('href', `mailto:${s.email}`);
            a.textContent = s.email;
          });
        }
        if (s.whatsapp) {
          document.querySelectorAll('a[href*="wa.me"]').forEach(a => {
            a.setAttribute('href', `https://wa.me/${s.whatsapp}?text=Hello%20Aitmaad%20Engineering`);
          });
        }
      }
    } catch (err) {
      console.warn('CMS dynamic binding notice:', err);
    }
  }

  initModules() {
    // 3D Hero Scene
    if (document.getElementById('hero-3d-canvas')) {
      new Hero3DScene('hero-3d-canvas');
    }

    // Projects Grid / Lightbox
    new ProjectsManager();

    // Quote Form Handler
    new QuoteFormHandler('quote-request-form');
    new QuoteFormHandler('contact-quote-form');

    // GSAP Animation Engine
    new AnimationEngine();
  }

}

// Instantiate on DOMContentLoaded
document.addEventListener('DOMContentLoaded', () => {
  window.__AitmaadApp = new AitmaadApp();
});
