/* Coverflow of recent edits. A video only downloads when someone presses play. */
document.addEventListener('DOMContentLoaded', function () {
  'use strict';
  var flow = document.getElementById('flow'), name = document.getElementById('flow-name'), kind = document.getElementById('flow-kind');
  var list = EDITS.list, at = 0;
  var cards = list.map(function (e, i) {
    var c = document.createElement('button'), v = document.createElement('video'), s = document.createElement('span');
    c.type = 'button'; c.className = 'card';
    v.poster = 'assets/poster/' + e.id + '.webp'; v.dataset.src = EDITS.base + e.file; v.preload = 'none'; v.loop = true; v.playsInline = true; v.tabIndex = -1;
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z"/></svg>';
    c.append(v, s);
    c.addEventListener('click', function () { if (swiped) return; if (i !== at) go(i); else if (v.paused) SLSK.play(v); else v.pause(); });
    v.addEventListener('play', label); v.addEventListener('pause', label);
    function label() { c.classList.toggle('playing', !v.paused); c.setAttribute('aria-label', (v.paused ? 'Play ' : 'Pause ') + e.name); }
    label(); flow.append(c);
    return { el: c, v: v };
  });
  function go(i) { at = (i + list.length) % list.length; lay(); }
  function lay() {
    var w = cards[0].el.offsetWidth, n = list.length, half = Math.floor(n / 2);
    cards.forEach(function (c, i) {
      var o = i - at; if (o > half) o -= n; if (o < -half) o += n;
      var a = Math.abs(o), far = a > 3;
      c.el.style.transform = 'translateX(' + o * w * .66 + 'px) translateZ(' + -a * 190 + 'px) rotateY(' + o * -24 + 'deg)';
      c.el.style.opacity = far ? 0 : 1; c.el.style.zIndex = 20 - a; c.el.style.filter = a ? 'brightness(' + (.62 - a * .1) + ')' : 'none';
      c.el.style.visibility = far ? 'hidden' : 'visible'; c.el.tabIndex = a ? -1 : 0;
      c.el.classList.toggle('mid', !a);
      if (a && !c.v.paused) c.v.pause();
    });
    name.textContent = list[at].name; kind.textContent = list[at].kind;
  }
  document.getElementById('prev').onclick = function () { go(at - 1); };
  document.getElementById('next').onclick = function () { go(at + 1); };
  flow.addEventListener('keydown', function (e) {
    var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return;
    e.preventDefault(); go(at + d); cards[at].el.focus({ preventScroll: true });
  });
  var x0 = null, swiped = false;
  flow.addEventListener('pointerdown', function (e) { x0 = e.clientX; swiped = false; });
  addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var d = e.clientX - x0; x0 = null;
    if (Math.abs(d) > 45) { swiped = true; go(at + (d < 0 ? 1 : -1)); setTimeout(function () { swiped = false; }, 50); }
  });
  addEventListener('pointercancel', function () { x0 = null; });
  new IntersectionObserver(function (e) { if (!e[0].isIntersecting) cards.forEach(function (c) { if (!c.v.paused) c.v.pause(); }); }).observe(flow);
  addEventListener('resize', lay); lay();
});
