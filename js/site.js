/* Shared behaviour: lazy video, timeline dock, page curtain. No dependencies. */
(function () {
  'use strict';
  var root = document.documentElement;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var frugal = !!(navigator.connection && navigator.connection.saveData);
  /* Light mode: on from the start for devices with little memory or few cores, or after a page here proved too slow. */
  var lite = (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  try { lite = lite || sessionStorage.slskLite === '1'; } catch (e) { /* private mode */ }
  var SLSK = window.SLSK = { calm: calm, frugal: frugal, lite: lite };
  SLSK.goLite = function () { if (SLSK.lite) return; SLSK.lite = true; try { sessionStorage.slskLite = '1'; } catch (e) { /* private mode */ } dispatchEvent(new Event('slsk-lite')); };
  /* Small screens and light mode get the small copy of a video. */
  SLSK.cut = function (src) { return SLSK.lite || Math.min(innerWidth, innerHeight) < 700 ? src.replace(/\.mp4$/, '-s.mp4') : src; };

  /* ---- Video: nothing downloads until it is nearly on screen ---- */
  SLSK.load = function (v) {
    if (v.dataset.src && !v.getAttribute('src')) { v.src = v.dataset.src; }
  };
  SLSK.play = function (v) {
    SLSK.load(v);
    var p = v.play();
    if (p) p.catch(function () { /* autoplay refused: the poster stays */ });
  };
  SLSK.watch = function (videos) {
    if (calm || frugal) return;
    var io = new IntersectionObserver(function (list) {
      list.forEach(function (e) {
        if (e.isIntersecting) SLSK.play(e.target); else if (!e.target.paused) e.target.pause();
      });
    }, { rootMargin: '25% 0px' });
    videos.forEach(function (v) { v.muted = true; io.observe(v); });
  };

  /* ---- Curtain between pages ---- */
  var curtain = document.querySelector('.curtain');
  SLSK.leave = function (href, wait) {
    if (curtain) curtain.classList.add('on');
    setTimeout(function () { location.href = href; }, calm ? 0 : (wait || 420));
  };
  /* Coming back with the browser's Back button must not land on a black curtain. */
  addEventListener('pageshow', function (e) {
    if (e.persisted && curtain) curtain.classList.remove('on');
    if (e.persisted) document.body.style.overflow = '';
  });

  /* ---- Timeline dock ---- */
  SLSK.dock = function () {
    var dock = document.querySelector('.dock');
    if (!dock) return;
    var track = dock.querySelector('.dock-track'), head = dock.querySelector('.dock-head'), time = dock.querySelector('.dock-time');
    var clips = Array.prototype.slice.call(dock.querySelectorAll('.dock-clip'));
    var marks = [], max = 1, W = 1, queued = false, drag = null;
    var FPS = 24, SECONDS = 60;

    function measure() {
      max = Math.max(1, root.scrollHeight - innerHeight);
      W = track.clientWidth;
      marks = clips.map(function (c) {
        var el = document.querySelector(c.getAttribute('href'));
        return Math.min(max, Math.max(0, el.getBoundingClientRect().top + scrollY));
      });
      marks[0] = 0;
      clips.forEach(function (c, i) {
        var end = i < marks.length - 1 ? marks[i + 1] : max;
        c.style.flex = Math.max(.045, (end - marks[i]) / max) + ' 1 0';
        c.style.setProperty('--x', -i * 340 + 'px');
      });
      /* Read the real clip edges so the playhead agrees with them exactly. */
      var left = track.getBoundingClientRect().left;
      edges = clips.map(function (c) { var r = c.getBoundingClientRect(); return [r.left - left, r.width]; });
      draw();
    }
    var edges = [];
    function draw() {
      queued = false;
      var y = Math.min(max, Math.max(0, scrollY)), i = marks.length - 1;
      while (i > 0 && y < marks[i] - 2) i--;
      var end = i < marks.length - 1 ? marks[i + 1] : max;
      var k = end > marks[i] ? (y - marks[i]) / (end - marks[i]) : 1;
      var x = edges[i] ? edges[i][0] + edges[i][1] * Math.min(1, k) : 0;
      head.style.transform = 'translateX(' + Math.min(W - 2, x) + 'px)';
      clips.forEach(function (c, n) { c.classList.toggle('on', n === i); });
      if (time) {
        var f = Math.round(y / max * SECONDS * FPS), s = Math.floor(f / FPS);
        time.textContent = '00:' + pad(Math.floor(s / 60)) + ':' + pad(s % 60) + ':' + pad(f % FPS);
      }
    }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function seek(x) {
      x -= track.getBoundingClientRect().left;
      var i = edges.length - 1;
      while (i > 0 && x < edges[i][0]) i--;
      var end = i < marks.length - 1 ? marks[i + 1] : max;
      var k = Math.min(1, Math.max(0, (x - edges[i][0]) / edges[i][1]));
      scrollTo({ top: marks[i] + (end - marks[i]) * k, behavior: 'instant' });
    }
    track.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { x: e.clientX, on: false }; });
    addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (!drag.on && Math.abs(e.clientX - drag.x) > 5) { drag.on = true; track.setPointerCapture(e.pointerId); }
      if (drag.on) seek(e.clientX);
    });
    function up() { if (drag && drag.on) { killClick = true; setTimeout(function () { killClick = false; }, 60); } drag = null; }
    var killClick = false;
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    track.addEventListener('click', function (e) { if (killClick) { e.preventDefault(); e.stopPropagation(); } }, true);
    track.addEventListener('dragstart', function (e) { e.preventDefault(); });

    addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(draw); } }, { passive: true });
    new ResizeObserver(measure).observe(document.body);
    addEventListener('resize', measure);
    measure();
  };

  document.addEventListener('DOMContentLoaded', function () {
    SLSK.watch(Array.prototype.slice.call(document.querySelectorAll('video[data-auto]')));
    SLSK.dock();
    var nav = document.querySelector('.nav'), past = function () { nav.classList.toggle('past', scrollY > 60); };
    if (nav) { past(); addEventListener('scroll', past, { passive: true }); }
    var y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
  });
})();
