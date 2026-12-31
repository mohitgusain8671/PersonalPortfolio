/* Shared behaviors + page renderers. No frameworks, no build step. */
(function () {
  'use strict';

  var page = document.body.getAttribute('data-page') || '';
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- tiny helpers ---------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function getJSON(url) {
    return fetch(url, { headers: { 'Accept': 'application/json' } }).then(function (r) {
      if (!r.ok) throw new Error('Failed to load ' + url);
      return r.json();
    });
  }

  /* ---------- navbar ---------- */
  var nav = $('.nav');
  var toggle = $('.nav-toggle');
  var links = $('.nav-links');
  function onScrollNav() {
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 24);
  }
  window.addEventListener('scroll', onScrollNav, { passive: true });
  onScrollNav();
  if (toggle && links) {
    toggle.addEventListener('click', function () { links.classList.toggle('open'); });
    $all('a', links).forEach(function (a) {
      a.addEventListener('click', function () { links.classList.remove('open'); });
    });
  }

  /* ---------- reveal: groups stagger in together ---------- */
  function armReveal(scope) {
    var targets = $all('.rv, .group, .journey, .section-head', scope || document);
    if (reduced || !('IntersectionObserver' in window)) {
      targets.forEach(function (t) { t.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    targets.forEach(function (t) {
      if (t.classList.contains('group')) {
        Array.prototype.forEach.call(t.children, function (c, i) { c.style.setProperty('--i', i); });
      }
      io.observe(t);
    });
  }

  /* ---------- M / G letters docking into the navbar ---------- */
  function armDocking() {
    var heroM = $('#dockM'), heroG = $('#dockG');
    var slotM = $('#slotM'), slotG = $('#slotG');
    if (!heroM || !heroG || !slotM || !slotG) return;
    if (reduced) {
      var brandFallback = $('.brand');
      if (brandFallback) brandFallback.classList.add('docked');
      return;
    }

    var pairs = [
      { src: heroM, slot: slotM },
      { src: heroG, slot: slotG }
    ];

    /* One fixed clone per letter, always in the DOM while docking is armed.
       We move it via transform — no layout thrash. */
    var clones = pairs.map(function (p) {
      var c = document.createElement('span');
      c.className = 'fly-letter';
      c.textContent = p.src.textContent;
      c.style.cssText = 'display:none;position:fixed;top:0;left:0;pointer-events:none;z-index:60;color:#2F6BFF;font-weight:700;line-height:1;transform-origin:top left;will-change:transform,font-size;';
      document.body.appendChild(c);
      return c;
    });

    var brand = $('.brand');
    var docked = false;
    var ticking = false;

    /* Capture source rects once at arm-time (before any scroll).
       These are the positions the clones depart FROM.             */
    var srcRects = pairs.map(function (pair) {
      return pair.src.getBoundingClientRect();
    });
    /* Keep them scroll-relative so we can recover them on scroll  */
    var srcRectsAbs = srcRects.map(function (r) {
      return { top: r.top + window.scrollY, left: r.left + window.scrollX, width: r.width, height: r.height };
    });

    function frame() {
      ticking = false;
      var vh = window.innerHeight;
      var heroEl = heroM.closest('h1');
      if (!heroEl) return;
      var hr = heroEl.getBoundingClientRect();
      var navH = nav ? nav.getBoundingClientRect().bottom : 72;

      /* p = 0: title fully visible below navbar
         p = 1: title top has reached the navbar bottom (letters fully docked)
         Travel window = title height so the animation spans the full scroll
         through the title.                                                     */
      var titleH  = Math.max(1, hr.height);
      var traveled = navH - hr.top;          /* how many px the title top has moved above navH */
      var p = Math.min(1, Math.max(0, traveled / titleH));

      /* ease-out cubic so the letters decelerate into the slot */
      var e = 1 - Math.pow(1 - p, 3);

      pairs.forEach(function (pair, i) {
        var clone  = clones[i];

        if (p <= 0) {
          clone.style.display = 'none';
          pair.src.style.opacity  = '1';
          pair.slot.style.opacity = '0';  /* back to hidden, CSS will manage via .docked */
          return;
        }

        /* Use absolute source rect adjusted back to current viewport */
        var absR  = srcRectsAbs[i];
        var srTop  = absR.top  - window.scrollY;
        var srLeft = absR.left - window.scrollX;
        var srH    = absR.height;

        /* Target rect — where the slot sits in the navbar */
        var tr = pair.slot.getBoundingClientRect();

        var srcSize = absR.height > 0 ? absR.height * 0.75 : 48; /* approx font-size from cap height */
        var tgtSize = parseFloat(window.getComputedStyle(pair.slot).fontSize) || 22;

        /* Scale factor at destination */
        var scaleFinal = tgtSize / Math.max(1, srcSize);

        /* Interpolate position: clone starts at sr, ends at tr */
        var x = srLeft + (tr.left - srLeft) * e;
        var y = srTop  + (tr.top  - srTop)  * e;
        /* Interpolate scale: 1 → scaleFinal */
        var s = 1 + (scaleFinal - 1) * e;

        clone.style.display    = 'block';
        clone.style.fontSize   = srcSize + 'px';
        clone.style.transform  = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';

        /* Hero source letter invisible once travel starts — clone IS the letter */
        pair.src.style.opacity = '0';
        /* Brand slot must stay hidden while clone is in flight */
        pair.slot.style.opacity = '0';
      });

      /* Enforce clone / slot visibility every frame based on p */
      var nowDocked = p >= 1;

      if (nowDocked) {
        /* Fully docked: static slots visible, clones gone */
        clones.forEach(function (c) { c.style.display = 'none'; });
        pairs.forEach(function (pair) {
          pair.src.style.opacity  = '0';
          pair.slot.style.opacity = '1';  /* override any in-flight inline style */
        });
      }

      if (nowDocked !== docked) {
        docked = nowDocked;
        if (brand) brand.classList.toggle('docked', docked);
      }
    }

    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(frame); }
    }, { passive: true });
    window.addEventListener('resize', function () {
      /* recapture source rects after layout reflows on resize */
      if (window.scrollY === 0) {
        pairs.forEach(function (pair, i) {
          var r = pair.src.getBoundingClientRect();
          srcRectsAbs[i] = { top: r.top + window.scrollY, left: r.left + window.scrollX, width: r.width, height: r.height };
        });
      }
      frame();
    });
    frame(); /* run once so initial state is correct */
  }

  /* ---------- journey timeline fill ---------- */
  function armJourney() {
    var rails = $all('.tl-rail');
    rails.forEach(function (rail) {
      var dot = rail.parentNode.querySelector('.tl-dot');
      function frame() {
        var r = rail.getBoundingClientRect();
        var vh = window.innerHeight;
        var p = Math.min(1, Math.max(0, (vh * 0.78 - r.top) / r.height));
        rail.style.setProperty('--tl', p.toFixed(4));
        if (dot) dot.style.setProperty('--y', (p * 100).toFixed(2));
      }
      frame();
      if (!rail._armed) {
        rail._armed = true;
        window.addEventListener('scroll', function () {
          window.requestAnimationFrame(frame);
        }, { passive: true });
        window.addEventListener('resize', frame);
      }
    });
  }

  /* ---------- social icons ---------- */
  var ICONS = {
    github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .5A11.5 11.5 0 0 0 .5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.54-3.87-1.54-.53-1.34-1.3-1.7-1.3-1.7-1.05-.72.08-.7.08-.7 1.17.08 1.78 1.2 1.78 1.2 1.04 1.78 2.73 1.27 3.4.97.1-.75.4-1.27.73-1.56-2.55-.3-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.05.78 2.12v3.14c0 .31.2.67.8.56A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.98 3.5A2.49 2.49 0 1 1 2.5 6a2.49 2.49 0 0 1 2.48-2.5zM3 8.75h4V21H3zM9.5 8.75h3.83v1.54h.05a4.2 4.2 0 0 1 3.78-2.08c4.04 0 4.79 2.66 4.79 6.12V21h-4v-5.9c0-1.4-.03-3.22-1.96-3.22-1.96 0-2.26 1.53-2.26 3.12V21h-4z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9A5.5 5.5 0 0 1 16.5 22h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm5.5-3.25a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z"/></svg>',
    gmail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1.6 2L12 12.3 19.4 7H4.6zM20 8.4l-8 5.5-8-5.5V17h16z"/></svg>'
  };
  function socialLink(s) {
    var icon = ICONS[s.id] || ICONS.gmail;
    var isMail = (s.url || '').indexOf('mailto:') === 0;
    var extras = isMail ? '' : ' target="_blank" rel="noopener noreferrer"';
    return '<li><a href="' + esc(s.url) + '"' + extras + '>' +
      icon + '<span>' + esc(s.label || s.id) + '</span></a></li>';
  }

  /* ---------- renderers ---------- */
  function renderHome(profile) {
    var hero = $('#home') || $('#hero');
    if (!hero || !profile) return;

    var first = (profile.heroNameParts && profile.heroNameParts.first) || 'MOHIT';
    var last = (profile.heroNameParts && profile.heroNameParts.last) || 'Gusain';
    var title = $('#heroTitle');
    if (title) {
      title.innerHTML =
        '<span class="ln"><span id="dockM" class="dock">' + esc(first.charAt(0)) + '</span>' + esc(first.slice(1)) + '</span>' +
        '<span class="ln"><span id="dockG" class="dock">' + esc(last.charAt(0)) + '</span>' + esc(last.slice(1)) + '</span>';
    }
    var role = $('#heroRole');
    if (role) role.textContent = profile.tagline || '';
    var intro = $('#heroIntro');
    if (intro) intro.textContent = profile.intro || '';

    var img = $('#portraitImg');
    if (img && profile.portrait) { img.src = profile.portrait; img.alt = 'Portrait of ' + esc(profile.name); }
    var avatarImg = $('#portraitAvatarImg');
    if (avatarImg && profile.portrait) { avatarImg.src = profile.portrait; avatarImg.alt = esc(profile.name); }
    var floats = $('#heroFloats');
    if (floats) floats.innerHTML =
      '<span class="mono">' + esc((profile.location || '')) + '</span>' + esc(profile.name);

    var resumeBtn = $('#resumeBtn');
    if (resumeBtn && profile.resume) resumeBtn.href = profile.resume;

    var socials = $('#socials');
    if (socials && Array.isArray(profile.socials)) {
      socials.innerHTML = profile.socials.map(socialLink).join('');
    }
    armDocking();
  }

  function visible(items) {
    /* entries carry an explicit show/hide flag — hidden ones stay in the JSON */
    return (Array.isArray(items) ? items : []).filter(function (it) {
      return it.active !== false;
    });
  }

  function renderJourney(items, kind, sel) {
    var wrap = $(sel || '#journeyList');
    if (!wrap) return;
    var shown = visible(items);
    if (!shown.length) {
      wrap.innerHTML = '<p class="form-note">Nothing here yet — add entries from the admin page.</p>';
      return;
    }
    wrap.innerHTML = shown.map(function (it) {
      var title = kind === 'education' ? (it.title || '') : (it.role || '');
      var org = kind === 'education' ? (it.org || '') : (it.company || '');
      var pts = (Array.isArray(it.points) && it.points.length)
        ? '<ul class="points">' + it.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>'
        : '';
      var hl = (Array.isArray(it.highlights) && it.highlights.length)
        ? '<ul class="points">' + it.highlights.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>'
        : '';
      var tags = (Array.isArray(it.tags) && it.tags.length)
        ? '<ul class="tags">' + it.tags.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'
        : '';
      return '<article class="stop rv">' +
        '<span class="period">' + esc(it.period || '') + '</span>' +
        '<h3>' + esc(title) + '</h3>' +
        '<p class="org">' + esc(org) + '</p>' +
        (it.description ? '<p>' + esc(it.description) + '</p>' : '') +
        pts + hl + tags +
        '</article>';
    }).join('');
    armReveal(wrap);
    armJourney();
  }

  /* ---- Google Drive URL → direct image URL ---- */
  function normaliseImgUrl(url) {
    if (!url) return '';
    // drive.google.com/file/d/ID/view  →  drive.google.com/uc?export=view&id=ID
    var m = url.match(/drive\.google\.com\/file\/d\/([^/?&#]+)/);
    if (m) return 'https://drive.google.com/uc?export=view&id=' + m[1];
    // drive.google.com/open?id=ID
    var m2 = url.match(/drive\.google\.com\/open\?id=([^&]+)/);
    if (m2) return 'https://drive.google.com/uc?export=view&id=' + m2[1];
    return url;
  }

  /* ---- modal ---- */
  var modalBackdrop = null;
  var closeTimer = null;

  function buildModal() {
    if (modalBackdrop) return;
    modalBackdrop = document.createElement('div');
    modalBackdrop.className = 'modal-backdrop';
    modalBackdrop.setAttribute('role', 'dialog');
    modalBackdrop.setAttribute('aria-modal', 'true');
    modalBackdrop.setAttribute('aria-label', 'Project details');
    modalBackdrop.innerHTML = '<div class="modal"><button class="modal-close" aria-label="Close">✕</button><div class="modal-hero"></div><div class="modal-content"></div></div>';
    document.body.appendChild(modalBackdrop);

    modalBackdrop.addEventListener('click', function (e) {
      if (e.target === modalBackdrop) closeModal();
    });
    modalBackdrop.querySelector('.modal-close').addEventListener('click', closeModal);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });
  }

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.classList.remove('open');
    document.body.style.overflow = '';
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      if (modalBackdrop && !modalBackdrop.classList.contains('open')) {
        modalBackdrop.hidden = true;
      }
      closeTimer = null;
    }, 360);
  }

  function openModal(project) {
    buildModal();
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    var hero = modalBackdrop.querySelector('.modal-hero');
    var content = modalBackdrop.querySelector('.modal-content');

    /* build image list: lead image first, then extras, deduplicated */
    var allImgs = [];
    if (project.image) allImgs.push(normaliseImgUrl(project.image));
    (Array.isArray(project.images) ? project.images : []).forEach(function (u) {
      var n = normaliseImgUrl(u);
      if (n && allImgs.indexOf(n) === -1) allImgs.push(n);
    });

    /* ---- slides ---- */
    var slideIdx = 0;
    var slidesEl;

    function goTo(i) {
      if (!slidesEl) return;
      slideIdx = Math.max(0, Math.min(allImgs.length - 1, i));
      slidesEl.style.transform = 'translateX(-' + (slideIdx * 100) + '%)';
      var dots = hero.querySelectorAll('.dot');
      dots.forEach(function (d, di) { d.classList.toggle('active', di === slideIdx); });
      var prev = hero.querySelector('.slide-btn.prev');
      var next = hero.querySelector('.slide-btn.next');
      if (prev) prev.hidden = slideIdx === 0;
      if (next) next.hidden = slideIdx === allImgs.length - 1;
    }

    if (allImgs.length) {
      var slidesHTML = '<div class="modal-slides">' +
        allImgs.map(function (u) {
          return '<div class="modal-slide"><img src="' + esc(u) + '" alt="' + esc(project.title) + '" loading="lazy" /></div>';
        }).join('') +
        '</div>';
      var prevBtn = allImgs.length > 1 ? '<button class="slide-btn prev" aria-label="Previous image">‹</button>' : '';
      var nextBtn = allImgs.length > 1 ? '<button class="slide-btn next" aria-label="Next image">›</button>' : '';
      var dotsHTML = allImgs.length > 1
        ? '<div class="slide-dots">' + allImgs.map(function (_, i) {
            return '<button class="dot' + (i === 0 ? ' active' : '') + '" aria-label="Slide ' + (i+1) + '"></button>';
          }).join('') + '</div>' : '';
      hero.innerHTML = slidesHTML + prevBtn + nextBtn + dotsHTML;
      slidesEl = hero.querySelector('.modal-slides');

      var pBtn = hero.querySelector('.slide-btn.prev');
      var nBtn = hero.querySelector('.slide-btn.next');
      if (pBtn) pBtn.addEventListener('click', function () { goTo(slideIdx - 1); });
      if (nBtn) nBtn.addEventListener('click', function () { goTo(slideIdx + 1); });
      hero.querySelectorAll('.dot').forEach(function (d, i) {
        d.addEventListener('click', function () { goTo(i); });
      });
      /* swipe */
      var touchX = null;
      hero.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
      hero.addEventListener('touchend', function (e) {
        if (touchX === null) return;
        var dx = e.changedTouches[0].clientX - touchX;
        touchX = null;
        if (Math.abs(dx) > 40) goTo(dx < 0 ? slideIdx + 1 : slideIdx - 1);
      });
      goTo(0); /* initial prev hidden state */
    } else {
      hero.innerHTML = '<div class="modal-slide-placeholder">No images for this project</div>';
    }

    var techHtml = (Array.isArray(project.tech) && project.tech.length)
      ? '<ul class="tags">' + project.tech.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '';
    var linkHtml = '';
    if (project.repo) linkHtml += '<a class="btn btn-ghost" href="' + esc(project.repo) + '" target="_blank" rel="noopener noreferrer">Source →</a>';
    if (project.link) linkHtml += '<a class="btn btn-primary" href="' + esc(project.link) + '" target="_blank" rel="noopener noreferrer">Live site →</a>';

    content.innerHTML =
      '<h2>' + esc(project.title) + '</h2>' +
      (project.longDescription
        ? '<p class="modal-long">' + esc(project.longDescription) + '</p>'
        : (project.description ? '<p class="modal-long">' + esc(project.description) + '</p>' : '')) +
      techHtml +
      (linkHtml ? '<div class="modal-footer">' + linkHtml + '</div>' : '');

    modalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { modalBackdrop.classList.add('open'); });
    });
  }

  function renderProjects(items, sel) {
    var wrap = $(sel || '#projectsGrid');
    if (!wrap) return;
    var shown = visible(items);
    if (!shown.length) {
      wrap.innerHTML = '<p class="form-note">Nothing here yet — add entries from the admin page.</p>';
      return;
    }
    wrap.innerHTML = shown.map(function (p, idx) {
      var imgUrl = normaliseImgUrl(p.image);
      var cover = imgUrl
        ? '<img class="card-cover" src="' + esc(imgUrl) + '" alt="' + esc(p.title) + '" loading="lazy" />'
        : '<div class="card-cover-placeholder">No image</div>';
      var tech = (Array.isArray(p.tech) && p.tech.length)
        ? '<ul class="tags">' + p.tech.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'
        : '';
      return '<article class="card rv" style="--i:' + idx + '" role="button" tabindex="0" aria-label="Open ' + esc(p.title) + ' project details" data-pid="' + esc(p.id) + '">' +
        cover +
        '<div class="card-body">' +
        '<h3>' + esc(p.title || 'Untitled') + '</h3>' +
        '<p>' + esc(p.description || '') + '</p>' +
        tech +
        '</div></article>';
    }).join('');

    /* store for modal lookups */
    wrap._projects = shown;

    function openByEl(el) {
      var pid = el.getAttribute('data-pid');
      var proj = (wrap._projects || []).filter(function (x) { return x.id === pid; })[0];
      if (proj) openModal(proj);
    }

    wrap.addEventListener('click', function (e) {
      var card = e.target.closest('.card');
      if (card) openByEl(card);
    });
    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        var card = e.target.closest('.card');
        if (card) { e.preventDefault(); openByEl(card); }
      }
    });

    armReveal(wrap);
  }

  function renderContact(profile) {
    if (!profile) return;

    var emailText = $('#contactEmailText');
    if (emailText) {
      emailText.textContent = profile.email || '';
      emailText.href = 'mailto:' + (profile.email || '');
    }

    var locEl = $('#contactLocation');
    if (locEl && profile.location) locEl.textContent = profile.location + ' · Open to remote opportunities';

    /* show GitHub + LinkedIn only */
    var contactSocials = $('#contactSocials');
    if (contactSocials && Array.isArray(profile.socials)) {
      var primary = profile.socials.filter(function (s) {
        return s.id === 'github' || s.id === 'linkedin';
      });
      contactSocials.innerHTML = primary.map(socialLink).join('');
    }

    var form = $('#contactForm');
    var status = $('#formStatus');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var submitBtn = form.querySelector('button[type="submit"]');
        var originalText = submitBtn ? submitBtn.textContent : '';

        /* basic client-side validation */
        var name    = ($('#fName')  || {}).value || '';
        var email   = ($('#fEmail') || {}).value || '';
        var message = ($('#fMsg')   || {}).value || '';
        if (!name || !email || !message) {
          status.textContent = 'Please fill in every field.';
          status.className = 'form-status err';
          return;
        }

        if (submitBtn) { submitBtn.textContent = 'Sending…'; submitBtn.disabled = true; }
        status.textContent = '';
        status.className = 'form-status';

        var formData = new FormData(form);
        formData.append('access_key', '1b673219-6a34-4162-b800-9d153bf98a48');

        fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          body: formData
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
          .then(function (res) {
            if (res.ok) {
              status.textContent = 'Message sent — I\'ll get back to you shortly.';
              status.className = 'form-status ok';
              form.reset();
            } else {
              status.textContent = 'Error: ' + ((res.d && res.d.message) || 'Something went wrong.');
              status.className = 'form-status err';
            }
          })
          .catch(function () {
            status.textContent = 'Something went wrong. Please try again.';
            status.className = 'form-status err';
          })
          .finally(function () {
            if (submitBtn) { submitBtn.textContent = originalText; submitBtn.disabled = false; }
          });
      });
    }
  }

  function safeUrl(u) {
    var s = String(u == null ? '' : u).trim();
    if (!s) return '';
    return /^(https?:\/\/|\/)/i.test(s) ? s : '';
  }

  /* ---------- Chapter 04: skills orbit, cert ledger & achievement pills ---------- */
  function renderSkills(data) {
    var root = $('#skillsSectionRoot') || $('#skills');
    if (!root || !data) return;

    var domains = visible(data.domains);
    var certs = visible(data.certifications);
    var achievements = visible(data.achievements);

    /* ---- 1. Orbit + Spotlight ---- */
    var orbitWrap = $('#orbitWrap');
    var nodesHost = $('#orbitNodes');
    var beam = $('#orbitBeam');
    var hubCount = $('#orbitHubCount');
    var spotContent = $('#spotContent');
    var spotFooter = $('#spotFooter');
    var domainStrip = $('#domainStrip');
    var toggleBtn = $('#orbitToggle');
    var orbitStage = $('#orbitStage');

    if (domains.length && spotContent && spotFooter) {
      if (hubCount) hubCount.textContent = domains.length + (domains.length === 1 ? ' Domain' : ' Domains');

      if (nodesHost) {
        nodesHost.innerHTML = domains.map(function (d, i) {
          var num = String(i + 1).padStart(2, '0');
          return '<button type="button" class="orbit-node' + (i === 0 ? ' active' : '') + '" data-idx="' + i + '">' +
            '<span class="n-num">' + esc(num) + '</span>' +
            '<span>' + esc(d.short || d.title || 'Domain') + '</span>' +
          '</button>';
        }).join('');
      }
      if (domainStrip) {
        domainStrip.innerHTML = domains.map(function (d, i) {
          return '<button type="button" class="' + (i === 0 ? 'active' : '') + '" data-idx="' + i + '">' +
            esc(d.short || d.title || 'Domain') +
          '</button>';
        }).join('');
      }

      var nodeEls = nodesHost ? $all('.orbit-node', nodesHost) : [];
      var stripBtns = domainStrip ? $all('button', domainStrip) : [];
      var activeIdx = 0;
      var angleOffset = -Math.PI / 2;
      var paused = reduced;
      var hovered = false;

      function renderSpotlight(idx, instant) {
        var d = domains[idx];
        var num = String(idx + 1).padStart(2, '0');
        var total = String(domains.length).padStart(2, '0');
        var skills = Array.isArray(d.skills) ? d.skills : [];
        function fill() {
          spotContent.innerHTML =
            '<span class="spot-count">' + esc(num) + ' / ' + esc(total) + ' · Active Domain</span>' +
            '<h3>' + esc(d.title || d.short || '') + '</h3>' +
            (d.description ? '<p class="spot-desc">' + esc(d.description) + '</p>' : '') +
            '<ul class="spot-skills">' + skills.map(function (s, i) {
              return '<li style="--i:' + i + '">' + esc(s) + '</li>';
            }).join('') + '</ul>';
          spotFooter.innerHTML =
            '<span class="spot-used">' + (d.usedIn ? 'Applied in: <strong>' + esc(d.usedIn) + '</strong>' : '') + '</span>' +
            '<span>' + skills.length + (skills.length === 1 ? ' skill' : ' skills') + '</span>';
          spotContent.classList.remove('swap');
        }
        if (instant || reduced) {
          fill();
        } else {
          spotContent.classList.add('swap');
          window.setTimeout(fill, 140);
        }
      }

      function layoutNodes() {
        if (!orbitWrap || orbitWrap.offsetParent === null) return;
        var rect = orbitWrap.getBoundingClientRect();
        var size = rect.width || 490;
        var radiusPx = size * (192 / 500);
        domains.forEach(function (_, i) {
          var a = angleOffset + (i * Math.PI * 2) / domains.length;
          var nx = Math.cos(a) * radiusPx;
          var ny = Math.sin(a) * radiusPx;
          if (nodeEls[i]) {
            nodeEls[i].style.setProperty('--nx', nx.toFixed(1) + 'px');
            nodeEls[i].style.setProperty('--ny', ny.toFixed(1) + 'px');
          }
          if (i === activeIdx && beam) {
            var sx = 250 + Math.cos(a) * 192;
            var sy = 250 + Math.sin(a) * 192;
            beam.setAttribute('d', 'M250,250 L' + sx.toFixed(1) + ',' + sy.toFixed(1));
          }
        });
      }

      function selectDomain(idx) {
        if (idx === activeIdx || idx < 0 || idx >= domains.length) return;
        activeIdx = idx;
        nodeEls.forEach(function (n, i) { n.classList.toggle('active', i === idx); });
        stripBtns.forEach(function (b, i) { b.classList.toggle('active', i === idx); });
        renderSpotlight(idx, false);
        layoutNodes();
      }

      nodeEls.forEach(function (el) {
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        el.addEventListener('click', function () { selectDomain(idx); });
        el.addEventListener('mouseenter', function () { hovered = true; selectDomain(idx); });
        el.addEventListener('mouseleave', function () { hovered = false; });
      });
      stripBtns.forEach(function (b) {
        b.addEventListener('click', function () {
          selectDomain(parseInt(b.getAttribute('data-idx'), 10));
        });
      });

      if (toggleBtn) {
        toggleBtn.textContent = paused ? 'Play orbit' : 'Pause orbit';
        toggleBtn.addEventListener('click', function () {
          paused = !paused;
          toggleBtn.textContent = paused ? 'Play orbit' : 'Pause orbit';
        });
      }

      renderSpotlight(0, true);
      layoutNodes();
      window.addEventListener('resize', layoutNodes);

      var last = performance.now();
      function tick(now) {
        var dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (!paused && !hovered && orbitWrap && orbitWrap.offsetParent !== null) {
          angleOffset += dt * 0.085;
          layoutNodes();
        }
        window.requestAnimationFrame(tick);
      }
      if (!reduced && domains.length > 1) window.requestAnimationFrame(tick);
    } else if (orbitStage) {
      orbitStage.innerHTML = '<p class="form-note">No skill domains added yet — add entries from the admin page.</p>';
    }

    /* ---- 2. Dual-Row Marquee (desktop only via CSS) ---- */
    var mqBand = $('#skillsMarquee');
    var mqRow1 = $('#mqRow1');
    var mqRow2 = $('#mqRow2');
    var allSkills = [];
    domains.forEach(function (d) {
      (Array.isArray(d.skills) ? d.skills : []).forEach(function (s) {
        if (s && allSkills.indexOf(s) === -1) allSkills.push(s);
      });
    });
    if (mqBand && mqRow1 && mqRow2 && allSkills.length) {
      var half = Math.ceil(allSkills.length / 2);
      var setA = allSkills.slice(0, half);
      var setB = allSkills.slice(half);
      if (!setB.length) setB = setA.slice().reverse();
      function fillRow(el, items) {
        var list = items.slice();
        while (list.length < 12) list = list.concat(items);
        var html = list.map(function (s) {
          return '<span class="mq-item"><i></i>' + esc(s) + '</span>';
        }).join('');
        el.innerHTML = html + html;
      }
      fillRow(mqRow1, setA);
      fillRow(mqRow2, setB);
    } else if (mqBand) {
      mqBand.hidden = true;
    }

    /* ---- 3. Certifications Verified Ledger (Draft 3) ---- */
    var ledger = $('#certLedger');
    if (ledger) {
      if (!certs.length) {
        ledger.innerHTML = '<div style="padding:1.4rem;"><p class="form-note">No certifications yet — add entries from the admin page.</p></div>';
      } else {
        ledger.innerHTML = certs.map(function (c, i) {
          var code = c.code || ('CERT-' + String(i + 1).padStart(2, '0'));
          var topics = (Array.isArray(c.topics) && c.topics.length)
            ? '<ul class="tags">' + c.topics.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'
            : '';
          var url = safeUrl(c.url);
          var linkBtn = url
            ? '<div class="ledger-actions"><a class="btn btn-ghost cert-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">View credential ↗</a></div>'
            : '';
          var open = i === 0;
          return '<div class="ledger-row' + (open ? ' open' : '') + '">' +
            '<button type="button" class="ledger-trigger" aria-expanded="' + (open ? 'true' : 'false') + '">' +
              '<span class="l-code" data-scramble="' + esc(code) + '">' + esc(code) + '</span>' +
              '<span class="l-title"><strong>' + esc(c.title || 'Certification') + '</strong><span>' + esc(c.issuer || '') + '</span></span>' +
              '<span class="l-status"><i></i>Verified</span>' +
              '<span class="l-chev" aria-hidden="true">+</span>' +
            '</button>' +
            '<div class="ledger-panel"><div class="ledger-inner"><div class="ledger-pad">' +
              (c.description ? '<p>' + esc(c.description) + '</p>' : '') +
              topics +
              linkBtn +
            '</div></div></div>' +
          '</div>';
        }).join('');

        ledger.addEventListener('click', function (e) {
          var btn = e.target.closest('.ledger-trigger');
          if (!btn) return;
          var row = btn.closest('.ledger-row');
          var isOpen = row.classList.contains('open');
          $all('.ledger-row', ledger).forEach(function (r) {
            r.classList.remove('open');
            var trig = r.querySelector('.ledger-trigger');
            if (trig) trig.setAttribute('aria-expanded', 'false');
          });
          if (!isOpen) {
            row.classList.add('open');
            btn.setAttribute('aria-expanded', 'true');
          }
        });

        /* terminal decode / scramble on code badges */
        if (!reduced && 'IntersectionObserver' in window) {
          var CHARS = '01ABCDEF/#-_';
          var scObs = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              var el = entry.target;
              scObs.unobserve(el);
              if (el._scrambled) return;
              el._scrambled = true;
              var target = el.getAttribute('data-scramble') || el.textContent;
              var frame = 0;
              var total = 14;
              var timer = window.setInterval(function () {
                frame++;
                var out = '';
                for (var j = 0; j < target.length; j++) {
                  if (target[j] === ' ' || target[j] === '-' || target[j] === '/') out += target[j];
                  else if (frame / total > j / target.length) out += target[j];
                  else out += CHARS[Math.floor(Math.random() * CHARS.length)];
                }
                el.textContent = out;
                if (frame >= total) { el.textContent = target; window.clearInterval(timer); }
              }, 30);
            });
          }, { threshold: 0.2 });
          $all('[data-scramble]', ledger).forEach(function (el) { scObs.observe(el); });
        }
      }
    }

    /* ---- 4. Achievement Pills / Stats Strip (Draft 1) ---- */
    var statsStrip = $('#achievementsStrip');
    if (statsStrip) {
      if (!achievements.length) {
        statsStrip.hidden = true;
      } else {
        statsStrip.hidden = false;
        statsStrip.innerHTML = achievements.map(function (a) {
          return '<div class="stat-tile">' +
            '<span class="stat-num" data-val="' + esc(a.value || '') + '">' + esc(a.value || '') + '</span>' +
            '<div class="stat-label">' +
              '<strong>' + esc(a.label || '') + '</strong>' +
              (a.detail ? '<span>' + esc(a.detail) + '</span>' : '') +
            '</div>' +
          '</div>';
        }).join('');

        function animateValue(el) {
          var raw = el.getAttribute('data-val') || '';
          var m = raw.match(/^(\d+(?:\.\d+)?)(.*)$/);
          if (!m || reduced) { el.textContent = raw; return; }
          var numStr = m[1];
          var suffix = m[2] || '';
          var target = parseFloat(numStr);
          var decimals = (numStr.split('.')[1] || '').length;
          var start = performance.now();
          var dur = 1050;
          function step(now) {
            var p = Math.min(1, (now - start) / dur);
            var e = 1 - Math.pow(1 - p, 3);
            el.textContent = (target * e).toFixed(decimals) + suffix;
            if (p < 1) window.requestAnimationFrame(step);
            else el.textContent = raw;
          }
          window.requestAnimationFrame(step);
        }

        if (!reduced && 'IntersectionObserver' in window) {
          var stObs = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              $all('.stat-num', entry.target).forEach(function (num) {
                if (!num._counted) { num._counted = true; animateValue(num); }
              });
              stObs.unobserve(entry.target);
            });
          }, { threshold: 0.25 });
          stObs.observe(statsStrip);
        }
        armReveal(statsStrip);
      }
    }

    armReveal(root);
  }

  /* ---------- scroll-spy: navbar follows the section on screen ---------- */
  function armSpy() {
    var sections = $all('main section[id]');
    if (!sections.length || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = e.target.id;
        var link = $('.nav-links a[data-nav="' + id + '"]');
        if (!link) return;
        $all('.nav-links a').forEach(function (a) { a.classList.remove('active'); });
        link.classList.add('active');
      });
    }, { rootMargin: '-42% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { io.observe(s); });
  }

  /* ---------- boot ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    armReveal(document);

    if (page === 'home') {
      /* one long scroll: hero → education → experience → projects → skills → contact */
      getJSON('/data/profile.json').then(renderHome).catch(function () {});
      getJSON('/data/education.json')
        .then(function (d) { renderJourney(d, 'education', '#eduList'); })
        .catch(function () {});
      getJSON('/data/experience.json')
        .then(function (d) { renderJourney(d, 'experience', '#expList'); })
        .catch(function () {});
      getJSON('/data/projects.json')
        .then(function (d) { renderProjects(d, '#projectsGrid'); })
        .catch(function () {});
      getJSON('/data/skills.json').then(renderSkills).catch(function () {});
      getJSON('/data/profile.json').then(renderContact).catch(function () {});
      armSpy();
    } else if (page === 'education') {
      getJSON('/data/education.json').then(function (d) { renderJourney(d, 'education'); }).catch(function () {});
    } else if (page === 'experience') {
      getJSON('/data/experience.json').then(function (d) { renderJourney(d, 'experience'); }).catch(function () {});
    } else if (page === 'projects') {
      getJSON('/data/projects.json').then(renderProjects).catch(function () {});
    } else if (page === 'skills') {
      getJSON('/data/skills.json').then(renderSkills).catch(function () {});
    } else if (page === 'contact') {
      getJSON('/data/profile.json').then(renderContact).catch(function () {});
    }

    var y = $('#year');
    if (y) y.textContent = String(new Date().getFullYear());
  });
})();
