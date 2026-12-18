/* di.3D — движение по макету. Без библиотек. */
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
    v.dataset.desktopPoster = v.getAttribute('poster');
    v.muted = true;
  });

  function pickVersion() {
    videos.forEach(function (v) {
      var src = phone.matches ? v.dataset.mobileSrc : v.dataset.desktopSrc;
      var poster = phone.matches ? v.dataset.mobilePoster : v.dataset.desktopPoster;
      if (v.getAttribute('src') !== src) {
        var playing = !v.paused;
        v.setAttribute('poster', poster);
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

  /* ---------- Форма заявки ---------- */
  var form = document.getElementById('order-form');
  var done = document.getElementById('order-done');
  if (!form || !done) return;
  var nameInput = document.getElementById('f-name');
  var contactInput = document.getElementById('f-contact');
  var comment = document.getElementById('f-comment');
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
  function nameOk() { return nameInput.value.trim().length > 0; }
  function contactOk() { return contactInput.value.trim().length >= 3; }
  nameInput.addEventListener('input', function () { if (nameOk()) setError(nameInput, false); });
  contactInput.addEventListener('input', function () { if (contactOk()) setError(contactInput, false); });

  /* Файлы: фото, PDF, 3D-модели. Держим список сами, чтобы можно было
     добавлять по одному и убирать лишние. */
  var MAX_FILES = 5;
  var MAX_SIZE = 20 * 1024 * 1024;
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
    /* Чтобы в Блоке 9 файлы ушли вместе с формой, кладём список обратно в input */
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
      if (f.size > MAX_SIZE) { problems.push(f.name + ': більше 20 МБ'); return; }
      if (files.some(function (g) { return g.name === f.name && g.size === f.size; })) return;
      if (files.length >= MAX_FILES) { problems.push('Можна додати до ' + MAX_FILES + ' файлів'); return; }
      files.push(f);
    });
    fileErr.textContent = problems.filter(function (p, i) { return problems.indexOf(p) === i; }).join('. ');
    fileErr.hidden = problems.length === 0;
    syncInput();
    render();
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

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var okName = nameOk();
    var okContact = contactOk();
    setError(nameInput, !okName);
    setError(contactInput, !okContact);
    if (!okName) { nameInput.focus(); return; }
    if (!okContact) { contactInput.focus(); return; }

    /* Блок 9: здесь подключить отправку заявки (name, contact, comment, files).
       Пока данные никуда не уходят: показываем сообщение со ссылкой на Telegram. */

    var title = document.getElementById('done-title');
    title.textContent = 'Дякуємо, ' + nameInput.value.trim();
    form.hidden = true;
    done.hidden = false;
    title.focus();
  });
})();
