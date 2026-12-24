/* di.3D — движение по макету. Без библиотек. */

/* События для аналитики: кладём в dataLayer, дальше их забирает Google Tag Manager.
   Личные данные (текст идеи, контакт, имена файлов) сюда не попадают. */
function track(name, params) {
  var e = { event: name };
  for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k)) e[k] = params[k];
  (window.dataLayer = window.dataLayer || []).push(e);
}

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var layers = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));

  /* Параллакс декора первого экрана: 25% прокрутки, не больше 80px */
  var raf = 0;
  function park() {
    var y = reduce.matches ? 0 : Math.max(0, Math.min(80, window.scrollY * 0.25));
    layers.forEach(function (l) { l.style.transform = y ? 'translate3d(0,' + y + 'px,0)' : ''; });
  }
  window.addEventListener('scroll', function () {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; park(); });
  }, { passive: true });

  /* ---------- Видео друку в «Прямо з принтера» ----------
     Работают как GIF: без звука, по кругу, только пока видны на экране.
     Ниже 900px берётся версия из media/works/mobile/, иначе из desktop/.
     При «уменьшить движение» не играют сами: виден кадр-обложка и кнопки плеера. */
  var phone = window.matchMedia('(max-width: 899px)');
  var videos = Array.prototype.slice.call(document.querySelectorAll('.work-video'));
  videos.forEach(function (v) {
    v.dataset.desktopSrc = v.getAttribute('src');
    v.dataset.desktopPoster = v.dataset.poster;
    v.muted = true;
  });

  function pickVersion() {
    videos.forEach(function (v) {
      var src = phone.matches ? v.dataset.mobileSrc : v.dataset.desktopSrc;
      var poster = phone.matches ? v.dataset.mobilePoster : v.dataset.desktopPoster;
      if (v.dataset.near) v.setAttribute('poster', poster);
      if (v.getAttribute('src') !== src) {
        var playing = !v.paused;
        v.setAttribute('src', src);
        v.load();
        if (playing) tryPlay(v);
      }
    });
  }
  function tryPlay(v) {
    if (reduce.matches) return;
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }
  var onScreen = new Map();
  var vio = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      onScreen.set(en.target, en.isIntersecting);
      if (en.isIntersecting) tryPlay(en.target); else en.target.pause();
    });
  }, { threshold: 0.25 }) : null;

  function applyMotion() {
    videos.forEach(function (v) {
      if (reduce.matches) {
        v.pause();
        v.controls = true;
      } else {
        v.controls = false;
        if (!vio || onScreen.get(v)) tryPlay(v);
      }
    });
  }

  /* Обложка подгружается, когда до видео осталось примерно экран прокрутки. */
  var nearIo = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.dataset.near = '1';
      nearIo.unobserve(en.target);
      pickVersion();
    });
  }, { rootMargin: '600px' }) : null;
  videos.forEach(function (v) { if (nearIo) nearIo.observe(v); else v.dataset.near = '1'; });

  pickVersion();
  applyMotion();
  videos.forEach(function (v) { if (vio) vio.observe(v); });
  if (phone.addEventListener) phone.addEventListener('change', pickVersion);
  else if (phone.addListener) phone.addListener(pickVersion);

  /* ---------- Горизонтальные ряды (видео и фигурки) ----------
     Колесо мыши над рядом листает его вбок, пока есть куда.
     Дошли до края — колесо снова прокручивает страницу. */
  Array.prototype.slice.call(document.querySelectorAll('[data-rail]')).forEach(function (rail) {
    var track = rail.querySelector('.rail-track');
    var prev = rail.querySelector('[data-dir="-1"]');
    var next = rail.querySelector('[data-dir="1"]');
    if (!track) return;

    function maxLeft() { return track.scrollWidth - track.clientWidth; }
    function update() {
      var fits = maxLeft() <= 1;
      if (prev) prev.disabled = fits || track.scrollLeft <= 1;
      if (next) next.disabled = fits || track.scrollLeft >= maxLeft() - 1;
      rail.classList.toggle('rail-fits', fits);
    }
    function step() {
      var item = track.firstElementChild;
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return item ? item.getBoundingClientRect().width + gap : track.clientWidth;
    }
    function go(dir) {
      track.scrollBy({ left: dir * step(), behavior: reduce.matches ? 'auto' : 'smooth' });
    }
    if (prev) prev.addEventListener('click', function () { go(-1); });
    if (next) next.addEventListener('click', function () { go(1); });

    track.addEventListener('wheel', function (e) {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      var dy = e.deltaY;
      if ((dy > 0 && track.scrollLeft < maxLeft() - 1) || (dy < 0 && track.scrollLeft > 1)) {
        e.preventDefault();
        track.scrollBy({ left: dy, behavior: 'auto' });
      }
    }, { passive: false });

    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  });

  /* ---------- Наклон карточек услуг за мышью ----------
     До ±5°, только мышь на компьютере; на телефоне и при «уменьшить движение» нет. */
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.svc'));
  function resetCard(card) { card.style.transition = ''; card.style.transform = ''; }
  cards.forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      if (reduce.matches || !finePointer.matches || phone.matches) return;
      var r = card.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5;
      var py = (e.clientY - r.top) / r.height - 0.5;
      card.style.transition = 'transform .1s ease-out, border-color .2s ease';
      card.style.transform = 'perspective(900px) rotateX(' + (-py * 10).toFixed(2) + 'deg) rotateY(' + (px * 10).toFixed(2) + 'deg) translateY(-4px)';
    });
    card.addEventListener('pointerleave', function () { resetCard(card); });
  });

  function onPref() {
    park();
    applyMotion();
    if (reduce.matches) cards.forEach(resetCard);
  }
  if (reduce.addEventListener) reduce.addEventListener('change', onPref);
  else if (reduce.addListener) reduce.addListener(onPref);

  /* ---------- Меню на телефоне ---------- */
  var header = document.querySelector('.site-header');
  var menuBtn = document.querySelector('.menu-btn');
  var siteNav = document.getElementById('site-nav');
  if (header && menuBtn && siteNav) {
    var menuLabel = menuBtn.querySelector('.menu-label');
    var setMenu = function (open) {
      header.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuLabel.textContent = open ? 'Закрити' : 'Меню';
    };
    menuBtn.hidden = false;
    menuBtn.addEventListener('click', function () { setMenu(!header.classList.contains('menu-open')); });
    siteNav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('click', function (e) {
      if (header.classList.contains('menu-open') && !header.contains(e.target)) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); }
    });
    var closeOnWide = function () { if (!phone.matches) setMenu(false); };
    if (phone.addEventListener) phone.addEventListener('change', closeOnWide);
    else if (phone.addListener) phone.addListener(closeOnWide);
  }

  /* ---------- Ползунок у цен на телефоне ---------- */
  var svcRow = document.querySelector('.cards');
  var svcThumb = document.getElementById('svc-thumb');
  if (svcRow && svcThumb) {
    var moveThumb = function () {
      var max = svcRow.scrollWidth - svcRow.clientWidth;
      if (max <= 0) return;
      var w = Math.max(20, Math.min(100, svcRow.clientWidth / svcRow.scrollWidth * 100));
      var x = Math.min(1, Math.max(0, svcRow.scrollLeft / max)) * (100 - w);
      svcThumb.style.width = w + '%';
      svcThumb.style.left = x + '%';
    };
    svcRow.addEventListener('scroll', moveThumb, { passive: true });
    window.addEventListener('resize', moveThumb);
    moveThumb();
  }

  /* ---------- Появление блоков при прокрутке ---------- */
  /* Прячем только то, что при загрузке ниже экрана, и только из скрипта:
     без JS и при «уменьшить движение» всё видно сразу. */
  var targets = [];
  Array.prototype.forEach.call(document.querySelectorAll('main > section'), function (sec) {
    if (sec.id === 'hero') return;
    var box = sec.querySelector('.wrap');
    if (!box) return;
    var kids = box.classList.contains('biz-grid') ? [box] : Array.prototype.slice.call(box.children);
    kids.forEach(function (ch) {
      if (getComputedStyle(ch).display === 'grid') {
        Array.prototype.forEach.call(ch.children, function (c, i) { targets.push({ el: c, i: i, kind: 'rv' }); });
      } else {
        targets.push({ el: ch, i: 0, kind: 'rv' });
      }
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-draw]'), function (el) { targets.push({ el: el, i: 0, kind: 'dr' }); });

  var hidden = [];
  var io = null;
  function hideCls(k) { return k === 'dr' ? 'dr-h' : 'rv-h'; }
  function timeCls(k) { return k === 'dr' ? 'dr-t' : 'rv-t'; }

  function reveal(t) {
    var el = t.el;
    /* Карточки в сетке идут друг за другом на компьютере, на телефоне без задержек */
    el.style.transitionDelay = (t.kind === 'rv' && !phone.matches ? Math.min(t.i, 3) * 80 : 0) + 'ms';
    el.classList.add(timeCls(t.kind));
    requestAnimationFrame(function () { el.classList.remove(hideCls(t.kind)); });
    setTimeout(function () { el.classList.remove(timeCls(t.kind)); el.style.transitionDelay = ''; }, 1400);
  }

  function showAll() {
    if (io) { io.disconnect(); io = null; }
    hidden.forEach(function (t) {
      t.el.classList.remove('rv-h', 'rv-t', 'dr-h', 'dr-t');
      t.el.style.transitionDelay = '';
    });
    hidden.length = 0;
  }

  function arm() {
    /* Открыли по ссылке с якорем (#zayavka и т.п.): показываем всё сразу */
    if (reduce.matches || location.hash || !('IntersectionObserver' in window)) return;
    var vh = window.innerHeight;
    var items = new Map();
    targets.forEach(function (t) {
      if (t.el.getBoundingClientRect().top > vh) {
        t.el.classList.add(hideCls(t.kind));
        hidden.push(t);
        items.set(t.el, t);
      }
    });
    if (!items.size) return;
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var t = items.get(en.target);
        if (!en.isIntersecting || !t) return;
        reveal(t);
        io.unobserve(en.target);
        items.delete(en.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (t, el) { io.observe(el); });
  }
  arm();
  function onReduce() { if (reduce.matches) showAll(); }
  if (reduce.addEventListener) reduce.addEventListener('change', onReduce);
  else if (reduce.addListener) reduce.addListener(onReduce);

  /* ---------- Форма заявки ---------- */
  var form = document.getElementById('order-form');
  var done = document.getElementById('order-done');
  if (!form || !done) return;
  var contactInput = document.getElementById('f-contact');
  var comment = document.getElementById('f-comment');
  var serviceSelect = document.getElementById('f-service');
  var lastWant = '';

  /* «Хочу таке саме»: подставляем название работы в поле идеи */
  Array.prototype.forEach.call(document.querySelectorAll('[data-want]'), function (a) {
    a.addEventListener('click', function () {
      var text = 'Хочу таке саме: ' + a.getAttribute('data-want');
      if (!comment.value.trim() || comment.value === lastWant) {
        comment.value = text;
        lastWant = text;
      }
      if (!done.hidden) { done.hidden = true; form.hidden = false; }
    });
  });

  function setError(input, show) {
    var err = document.getElementById(input.id.replace('f-', 'e-'));
    input.setAttribute('aria-invalid', show ? 'true' : 'false');
    if (err) err.hidden = !show;
  }
  /* Идея: текст или хотя бы один файл */
  function ideaOk() { return comment.value.trim().length > 0 || files.length > 0; }
  function contactOk() { return contactInput.value.trim().length >= 3; }
  function serviceOk() { return serviceSelect.value !== ''; }
  comment.addEventListener('input', function () { if (ideaOk()) setError(comment, false); });
  contactInput.addEventListener('input', function () { if (contactOk()) setError(contactInput, false); });
  serviceSelect.addEventListener('change', function () { if (serviceOk()) setError(serviceSelect, false); });

  /* Файлы: фото, PDF, 3D-модели. Держим список сами, чтобы можно было
     добавлять по одному и убирать лишние. */
  var MAX_FILES = 5;
  var MAX_TOTAL = 40 * 1024 * 1024; /* общий размер, как на сервере */
  var OK_EXT = /\.(jpe?g|png|webp|gif|heic|heif|pdf|stl|obj|3mf|step|stp)$/i;
  var fileInput = document.getElementById('f-files');
  var drop = document.querySelector('.drop');
  var list = document.getElementById('file-list');
  var fileErr = document.getElementById('e-files');
  var files = [];

  function sizeText(b) {
    return b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' КБ' : (b / 1024 / 1024).toFixed(1).replace('.', ',') + ' МБ';
  }
  function syncInput() {
    /* Список файлов живёт в files; в input кладём его же, чтобы поле показывало то же самое */
    try {
      var dt = new DataTransfer();
      files.forEach(function (f) { dt.items.add(f); });
      fileInput.files = dt.files;
    } catch (e) { /* старые браузеры: список живёт только в files */ }
  }
  function render() {
    list.innerHTML = '';
    files.forEach(function (f, i) {
      var li = document.createElement('li');
      var name = document.createElement('span');
      name.className = 'file-name';
      name.textContent = f.name;
      var size = document.createElement('span');
      size.className = 'file-size';
      size.textContent = sizeText(f.size);
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'file-remove';
      rm.setAttribute('aria-label', 'Прибрати файл ' + f.name);
      rm.textContent = '×';
      rm.addEventListener('click', function () {
        files.splice(i, 1);
        fileErr.hidden = true;
        syncInput();
        render();
        fileInput.focus();
      });
      li.appendChild(name); li.appendChild(size); li.appendChild(rm);
      list.appendChild(li);
    });
    list.hidden = files.length === 0;
  }
  function addFiles(incoming) {
    var problems = [];
    Array.prototype.forEach.call(incoming, function (f) {
      if (!OK_EXT.test(f.name)) { problems.push(f.name + ': такий формат не підходить'); return; }
      if (files.some(function (g) { return g.name === f.name && g.size === f.size; })) return;
      if (files.length >= MAX_FILES) { problems.push('Можна додати до ' + MAX_FILES + ' файлів'); return; }
      var total = files.reduce(function (sum, g) { return sum + g.size; }, 0);
      if (total + f.size > MAX_TOTAL) { problems.push(f.name + ': разом файли не більше 40 МБ'); return; }
      files.push(f);
    });
    fileErr.textContent = problems.filter(function (p, i) { return problems.indexOf(p) === i; }).join('. ');
    fileErr.hidden = problems.length === 0;
    syncInput();
    render();
    if (ideaOk()) setError(comment, false);
  }
  fileInput.addEventListener('change', function () {
    var picked = Array.prototype.slice.call(fileInput.files);
    addFiles(picked);
  });
  fileInput.addEventListener('focus', function () { if (fileInput.matches(':focus-visible')) drop.classList.add('is-focus'); });
  fileInput.addEventListener('blur', function () { drop.classList.remove('is-focus'); });
  ['dragenter', 'dragover'].forEach(function (t) {
    drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('is-over'); });
  });
  ['dragleave', 'drop'].forEach(function (t) {
    drop.addEventListener(t, function () { drop.classList.remove('is-over'); });
  });
  drop.addEventListener('drop', function (e) {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
  });

  /* ---------- Отправка ---------- */
  /* Адрес берём из data-endpoint у формы. Пустой адрес = отправка не подключена. */
  var endpoint = (form.getAttribute('data-endpoint') || '').trim();
  var openedAt = Date.now();
  var sending = false;
  var sendErr = document.getElementById('e-send');
  var submitBtn = form.querySelector('button[type="submit"]');
  var doneTitle = document.getElementById('done-title');
  var doneText = document.getElementById('done-text');
  var NOT_SENT = { title: 'Заявку ще не надіслано', text: 'Поки що форма не передає заявки нам. Спробуйте, будь ласка, пізніше.' };
  var SENT = { title: 'Дякуємо', text: 'Ми отримали вашу заявку й незабаром зв\'яжемося з вами.' };
  var SENT_NO_FILES = { title: 'Заявку надіслано', text: 'Текст дійшов, а файли ні. Ми зв\'яжемося з вами й попросимо надіслати їх ще раз.' };

  function showDone(msg) {
    doneTitle.textContent = msg.title;
    doneText.textContent = msg.text;
    form.hidden = true;
    done.hidden = false;
    doneTitle.focus();
  }
  function showSendError(text) {
    sendErr.textContent = (text || 'Не вдалося надіслати заявку. Перевірте з\'єднання й спробуйте ще раз.') + ' Поки що можна ';
    var more = document.createElement('a');
    more.href = 'https://t.me/di3Dworkshop';
    more.target = '_blank';
    more.rel = 'noopener';
    more.textContent = 'подивитися наші роботи в каналі';
    sendErr.appendChild(more);
    sendErr.appendChild(document.createTextNode('.'));
    sendErr.hidden = false;
  }
  function resetForm() {
    form.reset();
    files = [];
    lastWant = '';
    fileErr.hidden = true;
    syncInput();
    render();
    setError(serviceSelect, false);
    setError(comment, false);
    setError(contactInput, false);
  }

  /* Метки из адреса страницы (?utm_source=...): откуда пришёл человек. Уходят вместе с заявкой на наш сервер. */
  function utmFromUrl() {
    var q = window.location.search || '';
    var out = [];
    ['source', 'medium', 'campaign', 'content'].forEach(function (k) {
      var m = q.match(new RegExp('[?&]utm_' + k + '=([^&#]*)'));
      var v = '';
      if (m) { try { v = decodeURIComponent(m[1]); } catch (e) { v = ''; } }
      out.push(v.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40));
    });
    while (out.length && !out[out.length - 1]) out.pop();
    return out.some(Boolean) ? out.map(function (v) { return v || '-'; }).join(' / ') : '';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var okIdea = ideaOk();
    var okContact = contactOk();
    var okService = serviceOk();
    setError(serviceSelect, !okService);
    setError(comment, !okIdea);
    setError(contactInput, !okContact);
    if (!okService) { serviceSelect.focus(); return; }
    if (!okIdea) { comment.focus(); return; }
    if (!okContact) { contactInput.focus(); return; }

    sendErr.hidden = true;
    if (!endpoint) { showDone(NOT_SENT); return; }  /* отправка не подключена */
    if (sending) return;
    sending = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Надсилаємо…';

    var data = new FormData();
    data.append('service', serviceSelect.value);
    data.append('idea', comment.value.trim());
    data.append('contact', contactInput.value.trim());
    data.append('website', form.elements.website.value);
    data.append('t', String(Date.now() - openedAt));
    var utm = utmFromUrl();
    if (utm) data.append('utm', utm);
    files.forEach(function (f) { data.append('files', f, f.name); });

    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 90000);
    fetch(endpoint, { method: 'POST', body: data, signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        return r.json().catch(function () { return { ok: false }; });
      })
      .then(function (body) {
        if (body && body.ok) {
          /* Событие только если сервер подтвердил запись (recorded), а не просто ok: так не считаем ботов. */
          if (body.recorded) track('generate_lead', { service: serviceSelect.value });
          showDone(body.files_failed ? SENT_NO_FILES : SENT);
          resetForm();
        } else {
          showSendError(body && body.error === 'too_big' ? 'Файли завеликі: разом не більше 40 МБ.' : '');
        }
      })
      .catch(function () { showSendError(''); })
      .then(function () {
        clearTimeout(timer);
        sending = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Надіслати';
      });
  });
})();

/* Клики: главная кнопка первого экрана и ссылки в Telegram-канал. */
(function () {
  'use strict';
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest ? ev.target.closest('a') : null;
    if (!a) return;
    var section = a.closest('section, header, footer');
    var place = section ? (section.id || section.tagName.toLowerCase()) : 'page';
    if (a.matches('.hero .btn-primary')) track('hero_cta_click', { place: place });
    if ((a.getAttribute('href') || '').indexOf('t.me/di3Dworkshop') !== -1) track('telegram_channel_click', { place: place });
  });
})();

/* Баннер согласия на аналитику. Сам выбор и загрузка Google Tag Manager — в <head> (di3dConsent). */
(function () {
  'use strict';
  var box = document.getElementById('consent');
  if (!box || typeof window.di3dConsent !== 'function') return;
  var saved = null;
  try { saved = localStorage.getItem('di3d-consent'); } catch (e) {}
  if (saved !== 'granted' && saved !== 'denied') box.hidden = false;
  function choose(granted) {
    window.di3dConsent(granted);
    box.hidden = true;
  }
  document.getElementById('consent-accept').addEventListener('click', function () { choose(true); });
  document.getElementById('consent-decline').addEventListener('click', function () { choose(false); });
  document.getElementById('consent-open').addEventListener('click', function () {
    box.hidden = false;
    document.getElementById('consent-accept').focus();
  });
})();
