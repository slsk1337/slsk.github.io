/* Homepage: pinned phone showcase, before/after wipe, headline reveals, contact form. */
(function () {
  'use strict';
  var cine = false; /* true when js/film.js is drawing the page */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  document.addEventListener('DOMContentLoaded', function () {
    var moving = window.gsap && window.ScrollTrigger && !SLSK.calm;
    if (moving) { gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true }); }
    else document.documentElement.classList.add('still');
    cine = document.documentElement.classList.contains('cine');
    phone(moving); wipe(moving); form();
    if (moving) reveals();
  });

  /* ---------------- Phone showcase ---------------- */
  function phone(moving) {
    var sect = $('#works'), device = $('.phone'), feed = $('.feed'), slides = $$('.slide'), vids = $$('.slide video');
    var ticks = $$('.ticks button'), tap = $('.tap'), hint = $('.sound');
    vids.forEach(function (v) { v.dataset.src = SLSK.cut(v.dataset.src); });
    var now = -1, near = false, lively = false, loud = false, st = null;
    var STOPS = [.25, .45, .63, .8], CUTS = [.36, .55, .72];
    /* Pose of the phone: scale, turns in degrees, and the lean toward the pointer. */
    var small = innerWidth <= 760, pose = SLSK.pose = { s: 1, rx: small ? 2 : 4, ry: small ? -10 : -20, rz: 0, lx: 0, ly: 0 };
    function put() {
      if (!near) return;
      if (SLSK.phone3d) { SLSK.phone3d(pose); return; }
      var y = ((pose.ry + pose.ly) % 360 + 540) % 360 - 180;
      device.style.transform = 'perspective(1100px) rotateY(' + Math.max(-24, Math.min(24, y)) + 'deg) rotateX(' + (-pose.rx - pose.lx) + 'deg) rotateZ(' + -pose.rz + 'deg) scale(' + pose.s + ')';
    }

    function show(i) {
      if (i === now) return;
      now = i;
      ticks.forEach(function (t, n) { t.classList.toggle('on', n === i); if (n === i) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
      sync();
    }
    /* Only the edit on screen ever loads or plays. */
    function sync() {
      vids.forEach(function (v, n) {
        var here = near && n === now;
        v.muted = !(loud && here);
        if (here && (!SLSK.calm && !SLSK.frugal || lively)) SLSK.play(v);
        else if (!v.paused) { v.pause(); if (n !== now) v.currentTime = 0; }
        if (near && n === now + 1 && !SLSK.calm && !SLSK.frugal && !SLSK.lite) { v.preload = 'auto'; SLSK.load(v); }
      });
    }
    new IntersectionObserver(function (e) {
      near = e[0].isIntersecting;
      if (!near && loud) setLoud(false);
      sync();
    }, { rootMargin: '10% 0px' }).observe(sect);

    function setLoud(on) {
      loud = on; lively = lively || on;
      device.classList.toggle('loud', on);
      tap.setAttribute('aria-pressed', on);
      $('span', hint).textContent = on ? 'Sound on' : 'Tap for sound';
      hint.classList.remove('gone'); clearTimeout(hint._t);
      if (on) hint._t = setTimeout(function () { hint.classList.add('gone'); }, 900);
      sync();
    }
    tap.addEventListener('click', function () { setLoud(!loud); });

    ticks.forEach(function (t, i) {
      t.addEventListener('click', function () {
        if (st) scrollTo({ top: st.start + (st.end - st.start) * STOPS[i], behavior: 'smooth' });
        else { feed.style.transform = 'translateY(' + -100 * i + '%)'; show(i); }
      });
    });
    show(0);

    /* The phone leans toward the pointer. */
    if (moving && matchMedia('(hover: hover)').matches) {
      var rx = gsap.quickTo(pose, 'lx', { duration: .7, ease: 'power3' }), ry = gsap.quickTo(pose, 'ly', { duration: .7, ease: 'power3' });
      sect.addEventListener('pointermove', function (e) { ry((e.clientX / innerWidth - .5) * 26); rx((e.clientY / innerHeight - .5) * 16); });
    }

    /* Reels buttons */
    var ui = $('.screen'), like = $('.acts .like'), save = $('.acts .save'), chat = $('.acts .chat'), bar = $('.say');
    function toggle(b) { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); return on; }
    like.addEventListener('click', function () {
      if (!toggle(like) || SLSK.calm) return;
      var a = like.getBoundingClientRect(), b = ui.getBoundingClientRect();
      for (var i = 0; i < 7; i++) {
        var h = document.createElement('span'), an = Math.PI * 2 * i / 7 + Math.random(), d = 34 + Math.random() * 34;
        h.className = 'fly heart'; h.textContent = '\u2665';
        h.style.cssText = 'left:' + (a.left - b.left + a.width / 2 - 8) + 'px;top:' + (a.top - b.top) + 'px;--tx:' + Math.cos(an) * d + 'px;--ty:' + Math.sin(an) * d + 'px';
        ui.appendChild(h); setTimeout(h.remove.bind(h), 900);
      }
    });
    save.addEventListener('click', function () { toggle(save); });
    chat.addEventListener('click', function () {
      var open = bar.classList.toggle('open');
      chat.setAttribute('aria-expanded', open);
      if (open) setTimeout(function () { $('input', bar).focus({ preventScroll: true }); }, 60);
    });
    bar.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('input', bar), text = input.value.trim();
      if (!text) return;
      var b = document.createElement('div');
      b.className = 'fly bubble'; b.textContent = text;
      ui.appendChild(b); setTimeout(b.remove.bind(b), 3200);
      input.value = ''; bar.classList.remove('open'); chat.setAttribute('aria-expanded', 'false');
    });

    if (!moving) return;

    /* One scrubbed timeline, 100 units long, the same story on every screen size. */
    gsap.set('.w-title, .w-cap, .c-teach, .c-hang, .c-end', { autoAlpha: 0 });
    var rest = pose.ry, lean = small ? 8 : 16;
    gsap.set(device, { autoAlpha: 0 }); pose.s = .03; pose.rz = 150; pose.ry = rest - 540; pose.rx = 26;
    gsap.ticker.add(put);
    gsap.set('.ticks', { autoAlpha: 0 });
    var tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: {
        trigger: sect, start: 'top top', end: 'bottom bottom', scrub: .6,
        onUpdate: function (s) { var p = s.progress, i = 0; while (i < 3 && p > CUTS[i]) i++; show(i); }
      }
    });
    st = tl.scrollTrigger;
    /* He gets pulled into the coil, and the phone comes out of it. */
    tl.to('.c-start p', { autoAlpha: 0, duration: 2 }, 2)
      .to('.c-start', { scale: 0, rotation: 320, duration: 7, ease: 'power2.in' }, 2.5)
      .to(device, { autoAlpha: 1, duration: 1 }, 8.5)
      .to(pose, { s: 1, rz: 0, duration: 9, ease: 'power3.out' }, 8.5)
      .to(pose, { ry: rest, rx: small ? 2 : 4, duration: 13, ease: 'power2.out' }, 8.5)
      .fromTo('.w-title', { x: -50 }, { autoAlpha: 1, x: 0, duration: 7 }, 13)
      .fromTo('.c-hang', { y: -260 }, { autoAlpha: 1, y: 0, duration: 8 }, 15)
      .to('.ticks', { autoAlpha: 1, duration: 4 }, 17)
      .to('.w-title', { autoAlpha: 0, x: -40, duration: 5 }, 30)
      .fromTo('.c-teach', { y: 90 }, { autoAlpha: 1, y: 0, duration: 7 }, 34)
      .fromTo('.w-cap', { y: 34 }, { autoAlpha: 1, y: 0, duration: 6 }, 35);
    /* First and last change are a swipe. The middle one happens behind its back, during a full turn. */
    tl.to(feed, { yPercent: -100, duration: 5, ease: 'power3.inOut' }, 34)
      .to(pose, { ry: lean, duration: 7 }, 33)
      .to(pose, { ry: 360 + rest, duration: 13, ease: 'power2.inOut' }, 48.5)
      .set(feed, { yPercent: -200 }, 55)
      .to(feed, { yPercent: -300, duration: 5, ease: 'power3.inOut' }, 70)
      .to(pose, { ry: 360 + lean, duration: 7 }, 69);
    tl.to('.c-teach, .w-cap, .ticks', { autoAlpha: 0, y: 40, duration: 5 }, 85)
      .to('.c-hang', { autoAlpha: 0, y: -260, duration: 6 }, 84)
      .to(device, { autoAlpha: .16, duration: 6 }, 86).to(pose, { s: .9, duration: 6 }, 86)
      .fromTo('.c-end', { y: -420 }, { autoAlpha: 1, y: 0, duration: 7, ease: 'back.out(1.2)' }, 89)
      .fromTo('.c-end p', { scale: 0 }, { scale: 1, duration: 3, ease: 'back.out(2)' }, 95)
      .to({}, { duration: 2 }, 98);
  }

  /* ---------------- Before / after ---------------- */
  function wipe(moving) {
    var box = $('.wipe'), knob = $('.knob'), a = $('.v-before'), b = $('.v-after'), auto = null, held = false;
    SLSK.wipe = { pos: 50 };
    function set(p) {
      p = Math.max(0, Math.min(100, p));
      SLSK.wipe.pos = p;
      box.style.setProperty('--pos', p + '%');
      knob.setAttribute('aria-valuenow', Math.round(p));
      knob.setAttribute('aria-valuetext', Math.round(100 - p) + '% edited');
    }
    function pos() { return SLSK.wipe.pos; }
    function take() { if (auto) { auto.scrollTrigger.kill(); auto.kill(); auto = null; } }
    function at(e) { var r = box.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); }
    box.addEventListener('pointerdown', function (e) { if (e.button) return; take(); held = true; box.setPointerCapture(e.pointerId); at(e); });
    box.addEventListener('pointermove', function (e) { if (held) at(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { box.addEventListener(n, function () { held = false; }); });
    knob.addEventListener('keydown', function (e) {
      var step = { ArrowLeft: -3, ArrowDown: -3, ArrowRight: 3, ArrowUp: 3, PageDown: -15, PageUp: 15 }[e.key];
      if (e.key === 'Home') { take(); set(0); } else if (e.key === 'End') { take(); set(100); }
      else if (step) { take(); set(pos() + step); } else return;
      e.preventDefault();
    });
    /* Keep both takes on the same frame while they are playing. */
    b.addEventListener('timeupdate', function () {
      if (a.readyState > 2 && !a.seeking && Math.abs(a.currentTime - b.currentTime) > .12) a.currentTime = b.currentTime;
    });
    set(50);
    if (!moving || cine) return;
    var o = { p: 88 };
    auto = gsap.to(o, { p: 42, ease: 'none', onUpdate: function () { set(o.p); }, scrollTrigger: { trigger: box, start: 'top 75%', end: 'top 8%', scrub: .8 } });
  }

  /* ---------------- Reveals ---------------- */
  function reveals() {
    $$('[data-lines]').forEach(function (h) {
      if (cine && !h.closest('.contact')) return;
      gsap.from($$('.mask > span', h), { yPercent: 108, duration: .95, stagger: .12, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 86%' } });
    });
    if (cine) return;
    gsap.from('.portal h2 .a', { xPercent: -45, ease: 'none', scrollTrigger: { trigger: '.portal', start: 'top bottom', end: 'top top', scrub: .5 } });
    gsap.from('.portal h2 .b', { xPercent: 45, ease: 'none', scrollTrigger: { trigger: '.portal', start: 'top bottom', end: 'top top', scrub: .5 } });
    gsap.fromTo('.community .cover video', { scale: 1.16 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.community', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  }

  /* ---------------- Contact ---------------- */
  function form() {
    var f = $('#contact-form'), btn = $('#sendBtn'), out = $('#form-status');
    var MSG = { name: 'Add your name so I know who is writing.', email: 'Add an email I can reply to, like name@mail.com.', message: 'Write a short message.' };
    function check(el) {
      var bad = !el.value.trim() || !el.checkValidity();
      if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
      $('#' + el.id + '-err').textContent = bad ? MSG[el.name] : '';
      return !bad;
    }
    var fields = ['name', 'email', 'message'].map(function (n) { return $('#' + n); });
    fields.forEach(function (el) { el.addEventListener('input', function () { if (el.hasAttribute('aria-invalid')) check(el); }); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = fields.filter(function (el) { return !check(el); });
      if (bad.length) { bad[0].focus(); return; }
      btn.disabled = true; btn.textContent = 'Sending\u2026'; out.textContent = '';
      fetch(f.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(f) })
        .then(function (r) { if (!r.ok) throw new Error('rejected'); f.reset(); out.textContent = 'Message sent. I\u2019ll reply by email.'; })
        .catch(function (err) { out.textContent = err.message === 'rejected' ? 'The form service rejected the message. Check your email address, or write to me on Telegram.' : 'No connection. Your message is still here, so try again in a moment.'; })
        .then(function () { btn.disabled = false; btn.textContent = 'Send message'; });
    });
  }
})();
