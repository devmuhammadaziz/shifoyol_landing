
const API_URL = window.API_URL || 'https://api.shifoyol.uz';
let currentTranslations = null;
let clinicCache = [];
let clinicSliderFrame = 0;
let clinicSliderHover = false;
let clinicSliderPointer = false;
let clinicSliderFocus = false;
let clinicSliderHoldUntil = 0;
let clinicPaintGeneration = 0;

function t(key, fallback) {
    const value = currentTranslations ? getNestedTranslation(currentTranslations, key) : null;
    return value || fallback || '';
}

// Function to set the language
async function setLanguage(lang) {
    let translations = null;
    try {
        if (window.__i18nPre) {
            // Early fetch started by the inline <head> script (no flash of Uzbek on ?lang=ru).
            translations = await window.__i18nPre;
            window.__i18nPre = null;
        }
        if (!translations) {
            const response = await fetch(`locales/${lang}/translation.json?v=79`);
            if (!response.ok) throw new Error('missing locale');
            translations = await response.json();
        }
    } catch {
        document.documentElement.classList.remove('i18n-pending');
        if (lang !== 'uz') switchLanguage('uz');
        return;
    }
    currentTranslations = translations;
    document.documentElement.lang = lang;

    applyTranslations(translations);
    if (document.body.classList.contains('clinics-page')) {
        const pageTitle = getNestedTranslation(translations, 'b2bpage.metaTitle');
        if (pageTitle) document.title = pageTitle;
    }
    syncThemeToggle();
    if (clinicCache.length) paintClinics();
    updateDealCalcs();

    // Update the lang attribute of the html tag
    document.documentElement.lang = lang;
    document.documentElement.classList.remove('i18n-pending');
}

function applyTranslations(translations) {
    document.querySelectorAll('[data-i18n]').forEach(element => {
        const key = element.getAttribute('data-i18n');
        const translation = getNestedTranslation(translations, key);
        // Skip identical markup: re-writing the same text replaces the LCP text node and delays LCP.
        if (translation && element.innerHTML !== translation) {
            element.innerHTML = translation;
        }
    });

    document.querySelectorAll('[data-i18n-aria]').forEach(element => {
        const translation = getNestedTranslation(translations, element.getAttribute('data-i18n-aria'));
        if (translation) element.setAttribute('aria-label', translation);
    });

    document.querySelectorAll('[data-i18n-alt]').forEach(element => {
        const translation = getNestedTranslation(translations, element.getAttribute('data-i18n-alt'));
        if (translation) element.setAttribute('alt', translation);
    });

    // <title> and <meta content> per language (tab title, search snippet, link previews).
    const titleEl = document.querySelector('[data-i18n-title]');
    if (titleEl) {
        const title = getNestedTranslation(translations, titleEl.getAttribute('data-i18n-title'));
        if (title) document.title = title;
    }
    document.querySelectorAll('[data-i18n-content]').forEach(element => {
        const translation = getNestedTranslation(translations, element.getAttribute('data-i18n-content'));
        if (translation) element.setAttribute('content', translation);
    });
    const ogLocale = document.querySelector('meta[data-og-locale]');
    if (ogLocale) {
        const lang = document.documentElement.lang;
        ogLocale.setAttribute('content', lang === 'ru' ? 'ru_UZ' : lang === 'en' ? 'en_US' : 'uz_UZ');
    }

    document.querySelectorAll('[data-i18n-placeholder]').forEach(element => {
        const translation = getNestedTranslation(translations, element.getAttribute('data-i18n-placeholder'));
        if (translation) element.setAttribute('placeholder', translation);
    });
}

function prepareServiceMarquee() {
    const track = document.querySelector('.service-marquee-track');
    const group = track?.querySelector('.service-marquee-group');
    if (!track || !group) return;
    const seed = Array.from(group.children).map(node => node.cloneNode(true));
    if (!seed.length) return;

    const build = () => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        group.replaceChildren();
        track.querySelectorAll('.service-marquee-group[aria-hidden="true"]').forEach(node => node.remove());
        const limit = reduce ? 1 : 8;
        do {
            seed.forEach(node => group.appendChild(node.cloneNode(true)));
        } while (!reduce && group.scrollWidth < window.innerWidth + 48 && group.childElementCount < seed.length * limit);
        if (!reduce) {
            const copy = group.cloneNode(true);
            copy.setAttribute('aria-hidden', 'true');
            track.appendChild(copy);
        }
        if (currentTranslations) applyTranslations(currentTranslations);
    };

    build();
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(build, 160);
    });
}

// Helper function to get nested translation values
function getNestedTranslation(translations, key) {
    return key.split('.').reduce((obj, i) => (obj ? obj[i] : null), translations);
}

// Function to switch language and update active button
function langFromUrl() {
    const value = new URLSearchParams(window.location.search).get('lang');
    return value === 'uz' || value === 'ru' || value === 'en' ? value : '';
}

function switchLanguage(lang, options) {
    localStorage.setItem('language', lang);
    if (options && options.updateUrl) {
        const url = new URL(window.location.href);
        url.searchParams.set('lang', lang);
        history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
    setLanguage(lang);

    // Update active state for language switcher buttons
    document.querySelectorAll('.language-switcher button').forEach(button => {
        const active = button.dataset.lang === lang;
        button.classList.toggle('bg-blue-600', active);
        button.classList.toggle('text-white', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const THEME_KEY = 'theme';

function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#071422' : '#ffffff');
    if (persist) localStorage.setItem(THEME_KEY, theme);
    syncThemeToggle();
}

function syncThemeToggle() {
    const dark = currentTheme() === 'dark';
    const key = dark ? 'theme.toLight' : 'theme.toDark';
    const fallback = dark ? "Kunduzgi mavzuga o'tish" : "Tungi mavzuga o'tish";
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
        button.setAttribute('aria-pressed', dark ? 'true' : 'false');
        const label = button.querySelector('[data-theme-label]');
        if (!label) return;
        label.setAttribute('data-i18n', key);
        label.textContent = t(key, fallback);
    });
}

function bindTheme() {
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
        button.addEventListener('click', () => {
            applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
        });
    });
    // Default is always light unless the user explicitly toggled before.
    if (!localStorage.getItem(THEME_KEY)) applyTheme('light', false);
    syncThemeToggle();
}

function handleNavbarScroll() {
    const navbar = document.getElementById('navbar');
    if (!navbar) return;
    navbar.classList.toggle('is-scrolled', window.scrollY > 8);
}

function updateScrollProgress() {
    const bar = document.getElementById('scrollProgress');
    if (!bar) return;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? window.scrollY / scrollable : 0;
    bar.style.width = `${Math.min(1, Math.max(0, progress)) * 100}%`;
}

function updateShowcaseDrift() {
    if (reduceMotion) return;
    document.querySelectorAll('[data-drift]').forEach(node => {
        const rect = node.getBoundingClientRect();
        const view = window.innerHeight || 1;
        if (rect.bottom < -20 || rect.top > view + 20) return;
        const progress = (rect.top + rect.height * 0.5 - view * 0.5) / view;
        const shift = Math.max(-14, Math.min(14, progress * -18));
        node.style.transform = `translate3d(0, ${shift}px, 0)`;
    });
}

function updateStageTilt() {
    const stage = document.getElementById('appStage');
    if (!stage || reduceMotion) return;
    const rect = stage.getBoundingClientRect();
    const view = window.innerHeight || 1;
    if (rect.bottom < -40 || rect.top > view + 40) return;
    const progress = (rect.top + rect.height * 0.5 - view * 0.5) / view;
    const ry = Math.max(-6, Math.min(6, progress * -8));
    const rx = Math.max(-3, Math.min(3, progress * 3));
    stage.style.setProperty('--stage-ry', `${ry.toFixed(2)}deg`);
    stage.style.setProperty('--stage-rx', `${rx.toFixed(2)}deg`);
}

function setHeroPhoneFocus(phone, focus) {
    if (!phone) return;
    const narrow = reduceMotion || window.innerWidth < 960;
    const next = narrow ? 'center' : (focus || 'center');
    const targetClass = `is-focus-${next}`;
    const changed = phone.dataset.scrollFocus !== next || !phone.classList.contains(targetClass);
    if (!changed) return;

    if (!narrow) {
        phone.querySelectorAll('.iphone').forEach(el => {
            el.style.setProperty('animation', 'none', 'important');
            el.style.setProperty('translate', '0px');
        });
        void phone.offsetWidth;
    }

    phone.dataset.scrollFocus = next;
    phone.classList.remove('is-focus-left', 'is-focus-right', 'is-focus-center');
    phone.classList.add(targetClass);

    if (narrow) return;

    phone.querySelectorAll('.iphone').forEach(el => {
        el.style.removeProperty('animation');
        el.style.removeProperty('translate');
    });
    const front = phone.querySelector(`.iphone-${next}`);
    const glint = front?.querySelector('.iphone-glint');
    if (!glint) return;
    glint.style.animation = 'none';
    void glint.offsetWidth;
    glint.style.animation = '';
}

function updateHeroScroll() {
    const phone = document.getElementById('heroPhone');
    if (!phone) return;
    const view = window.innerHeight || 1;

    if (reduceMotion) {
        phone.style.setProperty('--ry', '0deg');
        phone.style.setProperty('--rx', '0deg');
        phone.style.setProperty('--lift', '0px');
        setHeroPhoneFocus(phone, 'center');
        return;
    }

    // Continuous cluster turn/tilt while the film (hero + story) scrolls.
    const film = document.getElementById('film') || phone;
    const filmRect = film.getBoundingClientRect();
    const span = Math.max(filmRect.height - view * 0.4, view);
    const travel = Math.min(1, Math.max(0, (view * 0.4 - filmRect.top) / span));
    // Keep tilt gentle so 3D rotation stays inside the stage column.
    const ry = (travel - 0.45) * 10;
    const rx = (0.5 - travel) * 4;
    const lift = travel * -8;
    phone.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    phone.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    phone.style.setProperty('--lift', `${lift.toFixed(1)}px`);

    const narrow = window.innerWidth < 960;
    if (narrow) {
        setHeroPhoneFocus(phone, 'center');
        return;
    }

    // Keep the default three-phone hero composition until story beats enter the reading band.
    const hero = document.querySelector('.film .hero');
    const heroBottom = hero?.getBoundingClientRect().bottom ?? 0;
    if (heroBottom > view * 0.58) {
        setHeroPhoneFocus(phone, 'center');
        return;
    }

    const mark = view * 0.42;
    let focus = 'center';
    let best = Infinity;
    let found = false;
    const active = document.querySelector('#story .beat.is-active');
    document.querySelectorAll('#story .beat').forEach(beat => {
        const rect = beat.getBoundingClientRect();
        if (rect.top > view * 0.72 || rect.bottom < view * 0.22) return;
        const mid = (rect.top + rect.bottom) * 0.5;
        const dist = Math.abs(mid - mark);
        if (dist < best) {
            best = dist;
            focus = beat.dataset.phone || 'center';
            found = true;
        }
    });
    if (!found && active?.dataset.phone) focus = active.dataset.phone;
    setHeroPhoneFocus(phone, focus);
}

function updateStoryParallax() {
    if (reduceMotion) return;
    document.querySelectorAll('[data-story-parallax]').forEach(node => {
        const rect = node.getBoundingClientRect();
        const view = window.innerHeight || 1;
        if (rect.bottom < -40 || rect.top > view + 40) return;
        const progress = (rect.top + rect.height * 0.5 - view * 0.5) / view;
        const shift = Math.max(-16, Math.min(16, progress * -22));
        node.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
    });
}

function updateParallax() {
    if (reduceMotion || !finePointer) return;
    document.querySelectorAll('[data-parallax]').forEach(layer => {
        const depth = Number(layer.dataset.parallax) || 0.08;
        const rect = layer.getBoundingClientRect();
        const offset = (rect.top - window.innerHeight / 2) * depth;
        layer.style.transform = `translate3d(0, ${offset}px, 0)`;
    });
}

// Modal handling
let registrationReturnFocus = null;

function setModalInert(on) {
    document.querySelector('main')?.toggleAttribute('inert', on);
    document.getElementById('navbar')?.toggleAttribute('inert', on);
    document.querySelector('.site-footer')?.toggleAttribute('inert', on);
    document.querySelector('.floating-contact')?.toggleAttribute('inert', on);
    document.body.style.overflow = on ? 'hidden' : '';
}

function openRegistrationModal() {
    const modal = document.getElementById('registrationModal');
    if (!modal) return;
    registrationReturnFocus = document.activeElement;
    modal.hidden = false;
    setModalInert(true);
    document.getElementById('clinicName')?.focus();
}

function closeRegistrationModal() {
    const modal = document.getElementById('registrationModal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    setModalInert(false);
    if (registrationReturnFocus && typeof registrationReturnFocus.focus === 'function') {
        registrationReturnFocus.focus();
    }
}

function trapModalFocus(event) {
    const modal = document.getElementById('registrationModal');
    if (!modal || modal.hidden || event.key !== 'Tab') return;
    const focusable = [...modal.querySelectorAll('button, [href], input, textarea, select')]
        .filter(el => !el.disabled && !el.hidden);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}

// Spotlight card effect
function handleSpotlight(event) {
    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    card.style.setProperty('--spotlight-x', `${x}px`);
    card.style.setProperty('--spotlight-y', `${y}px`);
}

// DOMContentLoaded event listener
function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

function clinicInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    const letters = [];
    for (const part of parts) {
        const char = [...part].find(ch => /\p{L}/u.test(ch));
        if (char) letters.push(char);
        if (letters.length === 2) break;
    }
    return letters.join('').toLocaleUpperCase() || '•';
}

function safeLogoUrl(url) {
    const value = String(url || '').trim();
    if (/^https?:\/\//i.test(value)) return value;
    return '';
}

function clinicSlide(clinic, hiddenCopy) {
    const name = String(clinic.name || '').trim();
    const logo = safeLogoUrl(clinic.logoUrl);
    const safeName = escapeHtml(name);
    const media = logo
        ? `<img src="${escapeHtml(logo)}" alt="" width="160" height="160" loading="lazy" decoding="async" data-clinic-logo data-clinic-name="${safeName}">`
        : `<div class="clinic-fallback" aria-hidden="true">${escapeHtml(clinicInitials(name))}</div>`;
    const hidden = hiddenCopy ? ' aria-hidden="true"' : '';
    return `<li class="clinic-card clinic-slide"${hidden}>
        <div class="clinic-logo">${media}</div>
        <h3>${safeName}</h3>
    </li>`;
}

function bindClinicLogoFallbacks(root) {
    root.querySelectorAll('img[data-clinic-logo]').forEach(img => {
        if (img.dataset.bound === '1') return;
        img.dataset.bound = '1';
        img.addEventListener('error', () => {
            const fallback = document.createElement('div');
            fallback.className = 'clinic-fallback';
            fallback.setAttribute('aria-hidden', 'true');
            fallback.textContent = clinicInitials(img.getAttribute('data-clinic-name') || '');
            img.replaceWith(fallback);
        });
    });
}

function setClinicsVisible(visible) {
    const section = document.getElementById('clinics');
    if (section) section.hidden = !visible;
    document.querySelectorAll('a[href="#clinics"]').forEach(link => {
        if (link.id === 'details-button') return;
        link.hidden = !visible;
    });
}

function stopClinicSlider() {
    if (clinicSliderFrame) cancelAnimationFrame(clinicSliderFrame);
    clinicSliderFrame = 0;
}

function startClinicSlider() {
    if (clinicSliderFrame || reduceMotion) return;
    const tick = () => {
        const section = document.getElementById('clinics');
        const viewport = document.getElementById('clinicViewport');
        const track = document.getElementById('clinicTrack');
        const running = section && !section.hidden && viewport && track && track.dataset.loop === '1';
        if (!running) {
            clinicSliderFrame = 0;
            return;
        }
        clinicSliderFrame = requestAnimationFrame(tick);
        const held = clinicSliderHover || clinicSliderPointer || clinicSliderFocus || Date.now() < clinicSliderHoldUntil;
        if (held || document.hidden) return;
        viewport.scrollLeft += 0.75;
        const half = track.scrollWidth / 2;
        if (half > 0 && viewport.scrollLeft >= half) viewport.scrollLeft -= half;
    };
    clinicSliderFrame = requestAnimationFrame(tick);
}

function nudgeClinicSlider(direction) {
    const viewport = document.getElementById('clinicViewport');
    const card = viewport?.querySelector('.clinic-slide');
    if (!viewport || !card || viewport.closest('[hidden]')) return;
    const delta = (card.getBoundingClientRect().width + 16) * direction;
    clinicSliderHoldUntil = Date.now() + (reduceMotion ? 0 : 700);
    viewport.scrollBy({ left: delta, behavior: reduceMotion ? 'auto' : 'smooth' });
    window.setTimeout(() => {
        const track = document.getElementById('clinicTrack');
        if (track?.dataset.loop === '1') {
            const half = track.scrollWidth / 2;
            if (half > 0 && viewport.scrollLeft >= half) viewport.scrollLeft -= half;
            if (viewport.scrollLeft < 0) viewport.scrollLeft += half;
        }
    }, reduceMotion ? 0 : 700);
}

function bindClinicSlider() {
    const slider = document.getElementById('clinicSlider');
    const viewport = document.getElementById('clinicViewport');
    if (!slider || !viewport || slider.dataset.bound === '1') return;
    slider.dataset.bound = '1';

    slider.addEventListener('mouseenter', () => { clinicSliderHover = true; });
    slider.addEventListener('mouseleave', () => { clinicSliderHover = false; });
    slider.addEventListener('focusin', () => { clinicSliderFocus = true; });
    slider.addEventListener('focusout', event => {
        if (!slider.contains(event.relatedTarget)) clinicSliderFocus = false;
    });
    viewport.addEventListener('pointerdown', () => { clinicSliderPointer = true; });
    viewport.addEventListener('pointerup', () => {
        window.setTimeout(() => { clinicSliderPointer = false; }, 900);
    });
    viewport.addEventListener('pointercancel', () => { clinicSliderPointer = false; });

    document.getElementById('clinicPrev')?.addEventListener('click', () => nudgeClinicSlider(-1));
    document.getElementById('clinicNext')?.addEventListener('click', () => nudgeClinicSlider(1));

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
            if (clinicCache.length) paintClinics();
        }, 180);
    });
}

function paintClinics() {
    const track = document.getElementById('clinicTrack');
    const viewport = document.getElementById('clinicViewport');
    if (!track || !viewport || !clinicCache.length) return;
    const generation = ++clinicPaintGeneration;
    stopClinicSlider();
    track.dataset.loop = '';
    track.innerHTML = clinicCache.map(clinic => clinicSlide(clinic, false)).join('');
    viewport.scrollLeft = 0;
    bindClinicLogoFallbacks(track);
    setClinicsVisible(true);

    window.requestAnimationFrame(() => {
        if (generation !== clinicPaintGeneration) return;
        const overflows = track.scrollWidth > viewport.clientWidth + 8;
        if (!reduceMotion && overflows && clinicCache.length > 1) {
            track.insertAdjacentHTML('beforeend', clinicCache.map(clinic => clinicSlide(clinic, true)).join(''));
            track.dataset.loop = '1';
            bindClinicLogoFallbacks(track);
        }
        const canSlide = track.scrollWidth > viewport.clientWidth + 8;
        const prev = document.getElementById('clinicPrev');
        const next = document.getElementById('clinicNext');
        if (prev) prev.disabled = !canSlide;
        if (next) next.disabled = !canSlide;
        const status = document.getElementById('clinicStatus');
        if (status) {
            status.textContent = t('clinics_section.results', '{count}').replace('{count}', String(clinicCache.length));
        }
        startClinicSlider();
    });
}

function hideClinics() {
    clinicPaintGeneration += 1;
    stopClinicSlider();
    clinicCache = [];
    const track = document.getElementById('clinicTrack');
    if (track) track.innerHTML = '';
    setClinicsVisible(false);
}

async function loadClinics() {
    const track = document.getElementById('clinicTrack');
    if (!track) return;
    try {
        const response = await fetch(`${API_URL}/v1/landing/clinics`, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(12000)
        });
        if (!response.ok) throw new Error(`GET /v1/landing/clinics failed (${response.status})`);
        const data = await response.json();
        if (data?.success === false) throw new Error('GET /v1/landing/clinics returned success:false');
        const clinics = data?.data?.clinics;
        if (!Array.isArray(clinics)) throw new Error('GET /v1/landing/clinics payload missing clinics');
        clinicCache = clinics.filter(clinic => clinic && String(clinic.name || '').trim());
        if (!clinicCache.length) {
            hideClinics();
            return;
        }
        paintClinics();
    } catch (error) {
        console.error(error);
        hideClinics();
    }
}

function bindCursorLight() {
    const node = document.getElementById('cursorLight');
    if (!node || !finePointer || reduceMotion) return;
    node.hidden = false;
    window.addEventListener('pointermove', event => {
        node.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    }, { passive: true });
}

function bindTilt(cards) {
    if (!finePointer || reduceMotion) return;
    cards.forEach(card => {
        card.addEventListener('mousemove', event => {
            const rect = card.getBoundingClientRect();
            const px = (event.clientX - rect.left) / rect.width;
            const py = (event.clientY - rect.top) / rect.height;
            const rotateY = (px - 0.5) * 8;
            const rotateX = (0.5 - py) * 8;
            card.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
        });
        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
        });
    });
}

function bindHeroTilt() {
    const stage = document.getElementById('heroStage');
    const phone = document.getElementById('heroPhone');
    if (!stage || !phone || !finePointer || reduceMotion) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    let frame = 0;
    const resetTilt = () => {
        phone.classList.remove('is-tilting');
        phone.style.setProperty('--tilt-rx', '0deg');
        phone.style.setProperty('--tilt-ry', '0deg');
        stage.querySelectorAll('[data-depth]').forEach(layer => {
            layer.style.transform = '';
        });
    };
    stage.addEventListener('mousemove', event => {
        if (!desktop.matches) return;
        const rect = stage.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            phone.classList.add('is-tilting');
            phone.style.setProperty('--tilt-ry', `${((px - 0.5) * -3).toFixed(2)}deg`);
            phone.style.setProperty('--tilt-rx', `${((0.5 - py) * 2).toFixed(2)}deg`);
            stage.querySelectorAll('[data-depth]').forEach(layer => {
                const depth = Number(layer.dataset.depth) || 8;
                layer.style.transform = `translate3d(${((px - 0.5) * depth).toFixed(1)}px, ${((py - 0.5) * depth).toFixed(1)}px, 0)`;
            });
        });
    });
    stage.addEventListener('mouseleave', resetTilt);
}

function bindFlowSteps() {
    const steps = [...document.querySelectorAll('#patientFlow .flow-step')];
    if (!steps.length) return;

    const markAll = () => {
        steps.forEach((step, index) => {
            step.classList.add('is-in');
            step.classList.toggle('is-active', index === steps.length - 1);
        });
    };

    if (reduceMotion || !('IntersectionObserver' in window)) {
        markAll();
        return;
    }

    let next = 0;
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const step = entry.target;
            const index = steps.indexOf(step);
            if (index < 0 || step.classList.contains('is-in')) return;
            window.setTimeout(() => {
                step.classList.add('is-in');
                steps.forEach((node, i) => node.classList.toggle('is-active', i === index));
            }, index * 120);
            observer.unobserve(step);
            next = Math.max(next, index + 1);
            if (next >= steps.length) observer.disconnect();
        });
    }, { threshold: 0.45, rootMargin: '0px 0px -8% 0px' });

    steps.forEach(step => observer.observe(step));
}

function formatMoney(amount) {
    const rounded = Math.round(Number(amount) || 0);
    const grouped = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const signed = rounded < 0 ? `-${grouped}` : grouped;
    return `${signed} ${t('landing.calcs.currency', 'so‘m')}`;
}

function formatPercent(value) {
    const n = Number(value);
    const text = Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
    return `${text}%`;
}

function readCalcNumber(input, fallback) {
    if (!input) return fallback;
    const raw = Number(input.value);
    if (!Number.isFinite(raw)) return fallback;
    let value = raw;
    if (input.min !== '') {
        const min = Number(input.min);
        if (Number.isFinite(min)) value = Math.max(min, value);
    }
    if (input.max !== '') {
        const max = Number(input.max);
        if (Number.isFinite(max)) value = Math.min(max, value);
    }
    return value;
}

function syncRangeOutput(range, output) {
    if (!range) return;
    const text = formatPercent(range.value);
    if (output) output.textContent = text;
    range.setAttribute('aria-valuenow', range.value);
    range.setAttribute('aria-valuetext', text);
}

function updateDealCalcs() {
    const root = document.getElementById('dealCalcs');
    if (!root) return;

    const commPrice = readCalcNumber(document.getElementById('commPrice'), 200000);
    const commRate = readCalcNumber(document.getElementById('commRate'), 4);
    const commShifo = commPrice * (commRate / 100);
    const commClinic = commPrice - commShifo;
    syncRangeOutput(document.getElementById('commRate'), document.getElementById('commRateOut'));
    const commShifoEl = document.getElementById('commShifo');
    const commClinicEl = document.getElementById('commClinic');
    if (commShifoEl) commShifoEl.textContent = formatMoney(commShifo);
    if (commClinicEl) commClinicEl.textContent = formatMoney(commClinic);

    const promoPrice = readCalcNumber(document.getElementById('promoPrice'), 200000);
    const promoRate = readCalcNumber(document.getElementById('promoRate'), 10);
    const patientRate = promoRate / 2;
    const clinicReturnRate = promoRate * 0.2;
    const shifoRate = promoRate * 0.3;
    const patientPays = promoPrice * (1 - patientRate / 100);
    const clinicRevenue = promoPrice * (1 - shifoRate / 100);
    const shifoNet = promoPrice * (shifoRate / 100);
    syncRangeOutput(document.getElementById('promoRate'), document.getElementById('promoRateOut'));
    const splitHint = document.getElementById('promoSplitHint');
    if (splitHint) {
        const template = t(
            'landing.calcs.promoSplitHint',
            '{rate}% = {patient}% chegirma · {clinic}% klinikaga qaytadi · {shifo}% ShifoYo‘lda'
        );
        splitHint.textContent = template
            .replace('{rate}', formatPercent(promoRate).replace('%', ''))
            .replace('{patient}', formatPercent(patientRate).replace('%', ''))
            .replace('{clinic}', formatPercent(clinicReturnRate).replace('%', ''))
            .replace('{shifo}', formatPercent(shifoRate).replace('%', ''));
    }
    const promoPatientEl = document.getElementById('promoPatient');
    const promoClinicEl = document.getElementById('promoClinic');
    const promoShifoEl = document.getElementById('promoShifo');
    if (promoPatientEl) promoPatientEl.textContent = formatMoney(patientPays);
    if (promoClinicEl) promoClinicEl.textContent = formatMoney(clinicRevenue);
    if (promoShifoEl) promoShifoEl.textContent = formatMoney(shifoNet);
}

function bindDealCalcs() {
    const root = document.getElementById('dealCalcs');
    if (!root) return;

    const onInput = (event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement)) return;
        if (target.type === 'number') {
            const min = Number(target.min);
            if (Number.isFinite(min) && Number(target.value) < min && target.value !== '') {
                // Keep typing free; clamp only on blur / calc via readCalcNumber.
            }
        }
        updateDealCalcs();
    };

    root.querySelectorAll('input').forEach(input => {
        input.addEventListener('input', onInput);
        input.addEventListener('change', onInput);
        if (input.type === 'number') {
            input.addEventListener('blur', () => {
                const value = readCalcNumber(input, Number(input.defaultValue) || 200000);
                if (String(value) !== input.value) input.value = String(Math.round(value));
                updateDealCalcs();
            });
        }
    });

    root.querySelectorAll('form').forEach(form => {
        form.addEventListener('submit', event => event.preventDefault());
    });

    updateDealCalcs();
}

function bindClinicFlow() {
    const root = document.getElementById('clinicFlow');
    if (!root) return;
    const steps = [...root.querySelectorAll('.clinic-flow-step')];
    const arrows = [...root.querySelectorAll('.clinic-flow-arrow')];

    const activate = () => {
        root.classList.add('is-in');
        steps.forEach((step, index) => {
            window.setTimeout(() => step.classList.add('is-on'), reduceMotion ? 0 : 180 + index * 220);
        });
        arrows.forEach((arrow, index) => {
            window.setTimeout(() => arrow.classList.add('is-on'), reduceMotion ? 0 : 280 + index * 220);
        });
    };

    if (reduceMotion || !('IntersectionObserver' in window)) {
        activate();
        return;
    }

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            activate();
            observer.disconnect();
        });
    }, { threshold: 0.35 });

    observer.observe(root);
}

function bindAppDemo() {
    const root = document.getElementById('appDemo');
    if (!root) return;
    const screen = document.getElementById('demoScreen');
    const img = screen?.querySelector('[data-demo-img]');
    const tabs = [...root.querySelectorAll('.demo-tab')];
    if (!screen || !img || !tabs.length) return;

    const shots = {
        home: {
            src: 'images/shifoyol-app-home.webp',
            altKey: 'landing.phones.home',
            fallback: "ShifoYo‘l ilovasining bosh sahifasi"
        },
        map: {
            src: 'images/app-clinic-map.webp',
            altKey: 'landing.phones.map',
            fallback: "ShifoYo‘l ilovasidagi klinikalar xaritasi"
        },
        ai: {
            src: 'images/shifoyol-ai-consultant.webp',
            altKey: 'landing.phones.ai',
            fallback: "ShifoYo‘l ilovasidagi AI konsultant"
        },
        book: {
            src: 'images/app-booking-confirm.webp',
            altKey: 'landing.phones.book',
            fallback: "ShifoYo‘l ilovasida tasdiqlangan qabul"
        }
    };

    let current = 'home';
    let swapping = false;

    const setShot = (name) => {
        const shot = shots[name];
        if (!shot || name === current || swapping) return;
        current = name;
        tabs.forEach(tab => {
            const on = tab.dataset.demo === name;
            tab.classList.toggle('is-active', on);
            tab.setAttribute('aria-pressed', on ? 'true' : 'false');
        });

        const apply = () => {
            img.src = shot.src;
            img.setAttribute('data-i18n-alt', shot.altKey);
            img.alt = t(shot.altKey, shot.fallback);
            screen.classList.remove('is-swapping');
            swapping = false;
        };

        if (reduceMotion) {
            apply();
            return;
        }

        swapping = true;
        screen.classList.add('is-swapping');
        window.setTimeout(apply, 160);
    };

    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => setShot(tab.dataset.demo));
        tab.addEventListener('keydown', event => {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
            event.preventDefault();
            let next = index;
            if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
            if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = tabs.length - 1;
            tabs[next].focus();
            setShot(tabs[next].dataset.demo);
        });
    });
}

function bindMagnetic() {
    if (!finePointer || reduceMotion) return;
    document.querySelectorAll('.magnetic').forEach(button => {
        button.addEventListener('mousemove', event => {
            const rect = button.getBoundingClientRect();
            const x = event.clientX - rect.left - rect.width / 2;
            const y = event.clientY - rect.top - rect.height / 2;
            button.style.transform = `translate(${x * 0.12}px, ${y * 0.16}px)`;
        });
        button.addEventListener('mouseleave', () => {
            button.style.transform = '';
        });
        button.addEventListener('blur', () => {
            button.style.transform = '';
        });
    });
}

function bindFaq() {
    const items = document.querySelectorAll('.faq-item');
    items.forEach(item => {
        const trigger = item.querySelector('.faq-trigger');
        if (!trigger) return;
        trigger.addEventListener('click', () => {
            const willOpen = !item.classList.contains('is-open');
            items.forEach(other => {
                other.classList.remove('is-open');
                other.querySelector('.faq-trigger')?.setAttribute('aria-expanded', 'false');
            });
            if (willOpen) {
                item.classList.add('is-open');
                trigger.setAttribute('aria-expanded', 'true');
            }
        });
    });
}

function bindMobileMenu() {
    const toggle = document.getElementById('menuToggle');
    const menu = document.getElementById('mobileMenu');
    if (!toggle || !menu) return;
    const setOpen = (open) => {
        menu.hidden = !open;
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    toggle.addEventListener('click', () => setOpen(menu.hidden));
    menu.querySelectorAll('a, button').forEach(element => {
        element.addEventListener('click', () => setOpen(false));
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            setOpen(false);
            closeRegistrationModal();
        }
    });
}

function bindStory() {
    const beats = [...document.querySelectorAll('.beat')];
    if (!beats.length) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const links = [...document.querySelectorAll('[data-story-link]')];
    const setShot = (name) => {
        const phone = document.getElementById('storyPhone');
        if (phone) {
            phone.querySelectorAll('.shot').forEach(img => {
                const on = img.getAttribute('data-shot') === name;
                img.classList.toggle('is-active', on);
                img.toggleAttribute('aria-hidden', !on);
            });
        }
        document.querySelectorAll('[data-shot-label]').forEach(label => {
            label.hidden = label.getAttribute('data-shot-label') !== name;
        });
    };
    const setActive = (id) => {
        links.forEach(link => {
            const on = link.getAttribute('href') === `#${id}`;
            link.classList.toggle('is-active', on);
            if (on) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
        beats.forEach(beat => {
            const on = beat.id === id;
            beat.classList.toggle('is-active', on);
            if (on) beat.classList.add('is-in');
        });
        const beat = document.getElementById(id);
        if (beat?.dataset.shot) setShot(beat.dataset.shot);
        const heroPhone = document.getElementById('heroPhone');
        if (heroPhone) {
            updateHeroScroll();
        }
    };

    if (!reduce) document.documentElement.classList.add('motion', 'story-ready');

    const revealVisible = () => {
        beats.forEach(beat => {
            const rect = beat.getBoundingClientRect();
            if (rect.top < window.innerHeight * 0.88 && rect.bottom > 40) beat.classList.add('is-in');
        });
    };

    if (reduce || !('IntersectionObserver' in window)) {
        beats.forEach(beat => beat.classList.add('is-in'));
        if (beats[0]) setActive(beats[0].id);
        return;
    }

    const syncStory = () => {
        const focus = window.innerHeight * 0.42;
        let active = null;
        let best = Infinity;
        beats.forEach(beat => {
            const rect = beat.getBoundingClientRect();
            if (rect.top < window.innerHeight * 0.82 && rect.bottom > 64) beat.classList.add('is-in');
            if (rect.bottom < 72 || rect.top > window.innerHeight - 72) return;
            const mid = (rect.top + rect.bottom) * 0.5;
            const dist = Math.abs(mid - focus);
            if (dist < best) {
                best = dist;
                active = beat;
            }
        });
        if (active) setActive(active.id);
    };

    const reveal = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-in');
            reveal.unobserve(entry.target);
        });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });

    links.forEach(link => {
        link.addEventListener('click', () => {
            const id = (link.getAttribute('href') || '').replace(/^#/, '');
            if (!id) return;
            window.requestAnimationFrame(() => setActive(id));
        });
    });

    window.requestAnimationFrame(() => {
        revealVisible();
        syncStory();
        if (beats[0] && !document.querySelector('.beat.is-active')) {
            beats[0].classList.add('is-in', 'is-active');
            setActive(beats[0].id);
        }
        beats.forEach(beat => {
            if (!beat.classList.contains('is-in')) reveal.observe(beat);
        });
    });
    window.addEventListener('scroll', syncStory, { passive: true });
    window.addEventListener('resize', syncStory);
}

function bindHow() {
    const stage = document.getElementById('howStage');
    if (!stage) return;
    const steps = [...stage.querySelectorAll('.how-step')];
    let holdUntil = 0;
    const setStep = (value) => {
        const next = String(value);
        stage.classList.remove('is-1', 'is-2', 'is-3', 'is-4');
        stage.classList.add(`is-${next}`);
        steps.forEach(step => {
            const on = step.dataset.how === next;
            step.classList.toggle('is-active', on);
            if (on) step.setAttribute('aria-current', 'step');
            else step.removeAttribute('aria-current');
        });
    };
    steps.forEach(step => {
        step.addEventListener('click', () => {
            holdUntil = Date.now() + 1600;
            setStep(step.dataset.how);
        });
    });
    if (reduceMotion) return;
    const onScroll = () => {
        if (Date.now() < holdUntil) return;
        const rect = stage.getBoundingClientRect();
        if (rect.bottom < 80 || rect.top > window.innerHeight - 80) return;
        const span = Math.max(rect.height - window.innerHeight * 0.35, 1);
        const passed = Math.min(0.999, Math.max(0, (window.innerHeight * 0.42 - rect.top) / span));
        setStep(Math.floor(passed * steps.length) + 1);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
}

function bindBenefitsReveal() {
    const section = document.getElementById('benefits');
    if (!section) return;

    const items = [...section.querySelectorAll('[data-benefit-order]')];
    if (!items.length) return;

    if (reduceMotion || !('IntersectionObserver' in window)) {
        items.forEach(item => item.classList.add('is-in'));
        return;
    }

    document.documentElement.classList.add('motion');

    const queue = [];
    let playing = false;
    let previous = null;

    const revealNext = () => {
        const item = queue.shift();
        if (!item) {
            playing = false;
            return;
        }
        playing = true;
        const sameGroup = previous && previous.dataset.benefitGroup === item.dataset.benefitGroup;
        const delay = previous ? (sameGroup ? 200 : 240) : 0;
        previous = item;
        window.setTimeout(() => {
            item.classList.add('is-in');
            revealNext();
        }, delay);
    };

    const enqueue = (item) => {
        if (item.dataset.benefitQueued === '1') return;
        item.dataset.benefitQueued = '1';
        queue.push(item);
        queue.sort((a, b) => Number(a.dataset.benefitOrder) - Number(b.dataset.benefitOrder));
        if (!playing) revealNext();
    };

    section.classList.add('benefits-ready');

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            enqueue(entry.target);
        });
    }, { threshold: 0.25, rootMargin: '0px 0px -8% 0px' });

    const revealVisible = () => {
        const viewBottom = window.innerHeight * 0.62;
        items.forEach(item => {
            if (item.dataset.benefitQueued === '1') return;
            const rect = item.getBoundingClientRect();
            if (rect.top > viewBottom || rect.bottom < 24) return;
            observer.unobserve(item);
            enqueue(item);
        });
        if (items.every(item => item.dataset.benefitQueued === '1')) {
            window.removeEventListener('scroll', revealVisible);
            window.removeEventListener('resize', revealVisible);
        }
    };

    items.forEach(item => observer.observe(item));
    window.addEventListener('scroll', revealVisible, { passive: true });
    window.addEventListener('resize', revealVisible, { passive: true });
    window.requestAnimationFrame(revealVisible);
}

function bindReveal() {
    const targets = [...document.querySelectorAll('.reveal, .faq-item, .device, #contact .section-head, #clinics .section-head')];
    if (!targets.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
        targets.forEach(target => target.classList.add('is-in'));
        return;
    }
    document.documentElement.classList.add('motion');

    let batch = [];
    let batchTimer = 0;
    const flush = () => {
        const items = batch.splice(0).sort((a, b) => {
            if (a === b) return 0;
            return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
        });
        items.forEach((el, index) => {
            el.style.setProperty('--reveal-delay', `${Math.min(index, 3) * 90}ms`);
            el.classList.add('is-in');
        });
    };

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            batch.push(entry.target);
        });
        if (!batch.length) return;
        window.clearTimeout(batchTimer);
        batchTimer = window.setTimeout(flush, 24);
    }, { threshold: 0.16, rootMargin: '0px 0px -8% 0px' });

    targets.forEach(target => {
        const rect = target.getBoundingClientRect();
        const seen = rect.top < window.innerHeight * 0.72 && rect.bottom > 24;
        if (seen) target.classList.add('is-in');
        else observer.observe(target);
    });
    document.documentElement.classList.add('has-reveal');
}

function loadAnalytics() {
    if (window.__analyticsLoaded) return;
    window.__analyticsLoaded = true;
    const amplitudeScript = document.createElement('script');
    amplitudeScript.src = 'https://cdn.amplitude.com/script/b22d7dd7890a5c8e5aec95701817435e.js';
    amplitudeScript.onload = () => {
        try {
            if (window.amplitude && window.sessionReplay && typeof window.amplitude.add === 'function') {
                window.amplitude.add(window.sessionReplay.plugin({ sampleRate: 0.1 }));
                window.amplitude.init('b22d7dd7890a5c8e5aec95701817435e', {
                    fetchRemoteConfig: true,
                    autocapture: {
                        attribution: true,
                        fileDownloads: true,
                        formInteractions: true,
                        pageViews: true,
                        sessions: true,
                        elementInteractions: true,
                        webVitals: true
                    }
                });
                window.amplitude.track('landing_visit');
            }
        } catch (e) {}
    };
    document.head.appendChild(amplitudeScript);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', 'G-XWDFW6MCDQ', { anonymize_ip: true });
    const gtagScript = document.createElement('script');
    gtagScript.async = true;
    gtagScript.src = 'https://www.googletagmanager.com/gtag/js?id=G-XWDFW6MCDQ';
    document.head.appendChild(gtagScript);
}

function bindJourney() {
    const root = document.getElementById('journey');
    if (!root) return;
    const stage = root.querySelector('.journey-stage');
    const steps = [...root.querySelectorAll('.journey-step')];
    const screens = [...root.querySelectorAll('.journey-screen')];
    const dots = [...root.querySelectorAll('.journey-dots li')];
    let current = '1';
    const activate = id => {
        if (!id || id === current) return;
        current = id;
        stage.dataset.active = id;
        steps.forEach(step => step.classList.toggle('is-active', step.dataset.step === id));
        screens.forEach(screen => screen.classList.toggle('is-active', screen.dataset.screen === id));
        dots.forEach((dot, i) => dot.classList.toggle('is-active', String(i + 1) === id));
    };
    stage.dataset.active = '1';
    const setTop = () => {
        const nav = document.getElementById('navbar');
        if (nav) root.style.setProperty('--journey-top', `${Math.round(nav.getBoundingClientRect().height) + 8}px`);
    };
    setTop();
    window.addEventListener('resize', setTop, { passive: true });
    const sync = () => {
        // The step whose box crosses the focus line becomes active.
        const focus = window.innerHeight * (window.innerWidth <= 900 ? 0.72 : 0.5);
        let best = null;
        let bestDist = Infinity;
        steps.forEach(step => {
            const r = step.getBoundingClientRect();
            const dist = r.top <= focus && r.bottom >= focus ? 0 : Math.min(Math.abs(r.top - focus), Math.abs(r.bottom - focus));
            if (dist < bestDist) { bestDist = dist; best = step; }
        });
        if (best) activate(best.dataset.step);
    };
    let ticking = false;
    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => { sync(); ticking = false; });
    }, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    sync();
}

function bindCounters() {
    const nums = [...document.querySelectorAll('.free-num[data-count]')];
    if (!nums.length) return;
    const run = el => {
        const target = Number(el.dataset.count) || 0;
        const suffix = el.dataset.suffix || '';
        if (reduceMotion || target === 0) { el.textContent = `${target}${suffix}`; return; }
        const start = performance.now();
        const step = now => {
            const k = Math.min(1, (now - start) / 1100);
            el.textContent = `${Math.round(target * (1 - Math.pow(1 - k, 3)))}${suffix}`;
            if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    };
    if (!('IntersectionObserver' in window)) { nums.forEach(run); return; }
    const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            run(entry.target);
            io.unobserve(entry.target);
        });
    }, { threshold: 0.6 });
    nums.forEach(el => io.observe(el));
}

function bindClinicPath() {
    const path = document.getElementById('clinicPath');
    if (!path) return;
    const items = [...path.children];
    const sync = () => {
        const r = path.getBoundingClientRect();
        const vh = window.innerHeight;
        // 0 when the path enters the lower part of the screen, 1 when it reaches the upper third.
        const p = reduceMotion ? 1 : Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.55 + r.height * 0.4)));
        path.style.setProperty('--progress', p.toFixed(3));
        items.forEach((li, i) => li.classList.toggle('is-on', p >= i / (items.length - 1) - 0.001));
    };
    let ticking = false;
    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => { sync(); ticking = false; });
    }, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    sync();
}

function bindCrm() {
    const section = document.getElementById('crm');
    if (!section) return;
    const tabs = [...section.querySelectorAll('.crm-tab')];
    const panels = [...section.querySelectorAll('.crm-panel')];
    const INTERVAL = 7000;
    section.style.setProperty('--crm-interval', `${INTERVAL}ms`);
    let index = 0;
    let timer = null;
    let userPicked = false;
    let visible = false;

    const show = (i, focus) => {
        index = (i + tabs.length) % tabs.length;
        tabs.forEach((tab, n) => {
            const on = n === index;
            tab.classList.toggle('is-active', on);
            tab.setAttribute('aria-selected', String(on));
            tab.tabIndex = on ? 0 : -1;
            // restart the progress underline
            if (on) { tab.style.animation = 'none'; void tab.offsetWidth; tab.style.animation = ''; }
        });
        panels.forEach((panel, n) => {
            const on = n === index;
            panel.hidden = !on;
            panel.classList.toggle('is-active', on);
        });
        if (focus) tabs[index].focus();
    };
    const stop = () => { window.clearInterval(timer); timer = null; section.classList.remove('is-playing'); };
    const play = () => {
        if (userPicked || reduceMotion || timer || !visible) return;
        section.classList.add('is-playing');
        timer = window.setInterval(() => show(index + 1), INTERVAL);
    };

    tabs.forEach((tab, n) => {
        tab.addEventListener('click', () => { userPicked = true; stop(); show(n); });
        tab.addEventListener('keydown', event => {
            const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
            if (event.key in keys) {
                event.preventDefault();
                userPicked = true;
                stop();
                show(index + keys[event.key], true);
            }
        });
    });
    section.addEventListener('mouseenter', stop);
    section.addEventListener('mouseleave', play);

    if (!('IntersectionObserver' in window)) { section.classList.add('is-seen'); return; }
    new IntersectionObserver(entries => {
        entries.forEach(entry => {
            visible = entry.isIntersecting;
            if (visible) { section.classList.add('is-seen'); play(); } else { stop(); }
        });
    }, { threshold: 0.3 }).observe(section);
}

function syncTelegramLinks() {
    const tg = window.SHIFOYOL_TELEGRAM;
    if (!tg) return;

    // Allowlist: only the public handles below may appear on the site.
    // Any other t.me link falls back to the patient bot (no internal names shipped).
    const handleOf = (url) => {
        try { return new URL(url).pathname.replace(/^\//, '').split('/')[0].toLowerCase(); }
        catch { return ''; }
    };
    const allowed = new Set([tg.patientBot, tg.clinicAdmin, tg.channel].map(handleOf).filter(Boolean));
    const isBlocked = (href) => {
        if (!href) return false;
        try {
            const u = new URL(href, window.location.origin);
            if (u.hostname !== 't.me' && u.hostname !== 'telegram.me') return false;
            const handle = u.pathname.replace(/^\//, '').split('/')[0].toLowerCase();
            return !allowed.has(handle);
        } catch {
            return false;
        }
    };

    document.querySelectorAll('a[href*="t.me/"], a[href*="telegram.me/"]').forEach(link => {
        const href = link.getAttribute('href') || '';
        if (isBlocked(href)) {
            link.setAttribute('href', tg.patientBotStart);
            return;
        }

        const patient =
            link.classList.contains('open-bot') ||
            link.classList.contains('floating-contact') ||
            link.classList.contains('contact-bot-cta') ||
            link.matches('a.icon-link[href*="shifoyol_bot"]') ||
            /@?shifoyol_bot\b/i.test(link.textContent || '');

        if (patient) {
            link.setAttribute('href', tg.patientBotStart);
            return;
        }

        const clinic =
            link.classList.contains('clinic-register') ||
            link.classList.contains('clinic-path-link') ||
            link.classList.contains('clinic-support-link') ||
            /@?shifoyol_admin\b/i.test(link.textContent || '');

        if (clinic) {
            link.setAttribute('href', tg.clinicAdmin);
            return;
        }

        if (/t\.me\/shifo_yol\b/i.test(href) || /telegram\.me\/shifo_yol\b/i.test(href)) {
            link.setAttribute('href', tg.channel);
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const revealFailsafe = window.setTimeout(() => {
        document.querySelectorAll('.reveal, .faq-item, .device, #contact .section-head, #clinics .section-head').forEach(el => {
            el.classList.add('is-in');
        });
    }, 2500);

    try {
    document.documentElement.classList.toggle('reduced-motion', reduceMotion);

    prepareServiceMarquee();

    const urlLang = langFromUrl();
    switchLanguage(urlLang || localStorage.getItem('language') || 'uz', { updateUrl: Boolean(urlLang) });
    syncTelegramLinks();
    bindJourney();
    bindCounters();
    bindClinicPath();
    bindCrm();

    if (document.getElementById('navbar')) {
        let ticking = false;
        const onScroll = () => {
            handleNavbarScroll();
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                updateScrollProgress();
                updateShowcaseDrift();
                updateStageTilt();
                updateHeroScroll();
                updateStoryParallax();
                ticking = false;
            });
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll, { passive: true });
        onScroll();
    }

    // Add click listeners for language switcher
    document.querySelectorAll('.language-switcher button').forEach(button => {
        button.addEventListener('click', () => switchLanguage(button.dataset.lang, { updateUrl: true }));
    });

    document.querySelectorAll('a.clinic-register, button.open-registration').forEach(control => {
        control.addEventListener('click', event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            openRegistrationModal();
        });
    });

    document.querySelector('.logo-text')?.addEventListener('click', event => {
        const path = window.location.pathname;
        const onHome = path.endsWith('/') || path.endsWith('/index.html') || path.endsWith('index.html');
        if (!onHome || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        if (window.location.hash) history.pushState(null, '', path);
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });

    // Finish the trip to true top — hash anchors / scroll-anchoring can leave you stuck ~40–120px down.
    {
        let lastY = window.scrollY || 0;
        let settling = false;
        const clearHash = () => {
            if (!window.location.hash) return;
            history.replaceState(null, '', window.location.pathname + window.location.search);
        };
        const settleTop = () => {
            const y = window.scrollY || document.documentElement.scrollTop || 0;
            const goingUp = y < lastY - 0.5;
            lastY = y;
            if (!goingUp || settling || y <= 0 || y > 140) return;
            settling = true;
            clearHash();
            window.scrollTo({ top: 0, behavior: 'auto' });
            requestAnimationFrame(() => { settling = false; lastY = window.scrollY || 0; });
        };
        window.addEventListener('scroll', settleTop, { passive: true });
        window.addEventListener('scrollend', () => {
            const y = window.scrollY || 0;
            if (y > 0 && y < 140) {
                clearHash();
                window.scrollTo({ top: 0, behavior: 'auto' });
            }
        }, { passive: true });
    }

    // Clinic registration form submit
    const clinicForm = document.getElementById('clinicRegistrationForm');
    if (clinicForm) {
        clinicForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const clinicName = document.getElementById('clinicName')?.value?.trim();
            const phoneNumber = document.getElementById('clinicPhone')?.value?.trim();
            const consent = document.getElementById('clinicConsent');
            const honeypot = clinicForm.querySelector('input[name="website"]');
            const submitBtn = clinicForm.querySelector('button[type="submit"]');
            const successMsg = document.getElementById('successMessage');
            const showError = (key, fallback) => {
                const err = document.getElementById('clinicPhoneError');
                if (!err) return;
                err.textContent = t(key, fallback);
                err.hidden = false;
            };

            if (!clinicName || !phoneNumber) return;
            if (consent && !consent.checked) {
                showError('modal.error.consent', 'Davom etish uchun maxfiylik siyosatiga rozilik kerak.');
                return;
            }
            if (honeypot && honeypot.value) {
                clinicForm.reset();
                if (successMsg) successMsg.hidden = false;
                return;
            }
            const lastLead = Number(localStorage.getItem('clinicLeadAt') || 0);
            if (Date.now() - lastLead < 60000) {
                showError('modal.error.rate', 'So‘rov yuborildi. Bir daqiqadan keyin qayta urinib ko‘ring.');
                return;
            }
            const hideFields = () => {
                const nameError = document.getElementById('clinicNameError');
                const phoneError = document.getElementById('clinicPhoneError');
                if (nameError) nameError.hidden = true;
                if (phoneError) phoneError.hidden = true;
            };

            hideFields();
            submitBtn.disabled = true;

            try {
                const res = await fetch(`${API_URL}/v1/landing/contact`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ clinicName, phoneNumber })
                });

                if (res.ok) {
                    localStorage.setItem('clinicLeadAt', String(Date.now()));
                    clinicForm.reset();
                    if (successMsg) successMsg.hidden = false;
                    setTimeout(() => {
                        if (successMsg) successMsg.hidden = true;
                        closeRegistrationModal();
                    }, 2000);
                } else {
                    const err = document.getElementById('clinicPhoneError');
                    if (err) { err.textContent = t('modal.error.generic', 'Xatolik yuz berdi. Qaytadan urinib ko\'ring.'); err.hidden = false; }
                }
            } catch {
                const err = document.getElementById('clinicPhoneError');
                if (err) { err.textContent = t('modal.error.network', 'Tarmoq xatosi. Qaytadan urinib ko\'ring.'); err.hidden = false; }
            } finally {
                submitBtn.disabled = false;
            }
        });
    }

    // Modal: close button and overlay
    const closeBtn = document.getElementById('closeRegistrationModal');
    if (closeBtn) closeBtn.addEventListener('click', closeRegistrationModal);
    const modal = document.getElementById('registrationModal');
    if (modal) {
        modal.addEventListener('click', (e) => { if (e.target === modal) closeRegistrationModal(); });
        document.addEventListener('keydown', trapModalFocus);
    }

    bindCursorLight();
    bindTheme();
    bindStory();
    bindHow();
    bindClinicSlider();

    if (finePointer) {
        document.querySelectorAll('.spotlight-card').forEach(card => {
            card.addEventListener('mousemove', handleSpotlight);
        });
    }
    bindTilt(document.querySelectorAll('.tilt-card, .spotlight-card'));
    bindHeroTilt();
    bindAppDemo();
    bindFlowSteps();
    bindClinicFlow();
    bindDealCalcs();
    bindMagnetic();
    bindFaq();
    bindMobileMenu();
    bindReveal();
    bindBenefitsReveal();
    loadClinics();

    // Add click listener for details button tracking
    const detailsButton = document.getElementById('details-button');
    if (detailsButton) {
        detailsButton.addEventListener('click', (event) => {
            if (typeof amplitude !== 'undefined') {
                amplitude.track('clicked_details_button');
            }
            const clinics = document.getElementById('clinics');
            if (!clinics || !clinics.hidden) return;
            event.preventDefault();
            document.getElementById('story')?.scrollIntoView({
                behavior: reduceMotion ? 'auto' : 'smooth',
                block: 'start'
            });
        });
    }

    // Mobile app section: cycle steps and phone mockup slides
    const appSteps = document.querySelectorAll('.app-step');
    const appSlides = document.querySelectorAll('.app-screen-slide');
    if (!reduceMotion && appSteps.length) {
        let stepIndex = 0;
        setInterval(() => {
            appSteps.forEach((el, i) => el.classList.toggle('active', i === stepIndex));
            if (appSlides.length) {
                appSlides.forEach((el, i) => el.classList.toggle('active', i === stepIndex));
            }
            stepIndex = (stepIndex + 1) % appSteps.length;
        }, 3200);
    }
    window.clearTimeout(revealFailsafe);
    } catch (err) {
        window.clearTimeout(revealFailsafe);
        document.documentElement.classList.remove('has-reveal');
        document.querySelectorAll('.reveal, .faq-item, .device, #contact .section-head, #clinics .section-head').forEach(el => {
            el.classList.add('is-in');
        });
        console.error('Landing init failed', err);
    }
});
