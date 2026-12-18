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

  function onPref() { park(); applyMotion(); }
  if (reduce.addEventListener) reduce.addEventListener('change', onPref);
  else if (reduce.addListener) reduce.addListener(onPref);
})();
