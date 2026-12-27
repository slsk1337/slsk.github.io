/* Player: categories, playlist, filmstrip scrubber. */
document.addEventListener('DOMContentLoaded', function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var v = $('video'), stage = $('stage'), haze = $('haze'), note = $('note'), seek = $('seek'), strip = $('strip'), time = $('time'), listEl = $('list');
  var cat = 'all', items = [], at = 0;

  function fmt(s) { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + s % 60; }
  function open(c, keep) {
    cat = EDITS.cats[c] ? c : 'all';
    items = EDITS.list.filter(function (e) { return cat === 'all' || e.cats.indexOf(cat) >= 0; });
    document.querySelectorAll('.tabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cat === cat); });
    $('title').textContent = EDITS.cats[cat];
    history.replaceState(null, '', (cat === 'all' ? location.pathname : '?category=' + cat) + (keep ? location.hash : ''));
    listEl.textContent = '';
    items.forEach(function (e, i) {
      var b = document.createElement('button'), img = new Image(), t = document.createElement('span'), n = document.createElement('b'), k = document.createElement('span');
      b.type = 'button'; img.src = 'assets/poster/' + e.id + '.webp'; img.alt = ''; img.loading = 'lazy';
      n.textContent = e.name; k.textContent = e.kind; t.append(n, k); b.append(img, t);
      b.onclick = function () { load(i, true); if (innerWidth <= 960) stage.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
      listEl.append(b);
    });
    load(0, false);
  }
  function load(i, go) {
    at = (i + items.length) % items.length;
    var e = items[at], art = 'assets/poster/' + e.id + '.webp';
    v.pause(); v.classList.toggle('turn', !!e.turn);
    v.poster = art; v.src = EDITS.base + e.file; note.textContent = '';
    haze.style.backgroundImage = strip.style.backgroundImage = 'url(' + art + ')';
    $('name').textContent = e.name; $('kind').textContent = e.kind;
    [].forEach.call(listEl.children, function (b, n) { if (n === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    draw(); state();
    if (go) play();
  }
  function play() { var p = v.play(); if (p) p.catch(function (e) { if (e.name === 'NotAllowedError') note.textContent = 'Press play to start.'; }); }
  function toggle() { if (v.paused) play(); else v.pause(); }
  function draw() {
    var d = v.duration || 0, p = d ? v.currentTime / d : 0;
    strip.style.setProperty('--p', p);
    if (document.activeElement !== seek || !held) seek.value = p * 1000;
    seek.setAttribute('aria-valuetext', fmt(v.currentTime) + ' of ' + fmt(d));
    time.textContent = fmt(v.currentTime) + ' / ' + (d ? fmt(d) : '–:––');
  }
  function state() {
    stage.classList.toggle('playing', !v.paused);
    $('hit').setAttribute('aria-label', v.paused ? 'Play' : 'Pause'); $('play').setAttribute('aria-label', v.paused ? 'Play' : 'Pause');
    $('i-play').toggleAttribute('hidden', !v.paused); $('i-pause').toggleAttribute('hidden', v.paused);
  }
  var held = false, raf = 0;
  function loop() { draw(); raf = v.paused ? 0 : requestAnimationFrame(loop); }
  v.addEventListener('play', function () { state(); if (!raf) loop(); });
  v.addEventListener('pause', state); v.addEventListener('loadedmetadata', draw); v.addEventListener('seeked', draw);
  v.addEventListener('waiting', function () { note.textContent = 'Loading…'; });
  v.addEventListener('playing', function () { note.textContent = ''; });
  v.addEventListener('ended', function () { load(at + 1, true); });
  v.addEventListener('error', function () { if (v.getAttribute('src')) note.textContent = 'This video did not load. Check your connection, or pick another edit.'; });
  seek.addEventListener('input', function () { held = true; if (v.duration) { v.currentTime = seek.value / 1000 * v.duration; strip.style.setProperty('--p', seek.value / 1000); } });
  seek.addEventListener('change', function () { held = false; });
  $('hit').onclick = $('play').onclick = toggle;
  $('prev').onclick = function () { if (v.currentTime > 3) v.currentTime = 0; else load(at - 1, !v.paused); };
  $('next').onclick = function () { load(at + 1, !v.paused); };
  $('mute').onclick = function () { v.muted = !v.muted; if (!v.muted && !v.volume) v.volume = .6; };
  $('vol').addEventListener('input', function () { v.volume = +this.value; v.muted = !v.volume; });
  v.addEventListener('volumechange', function () {
    var off = v.muted || !v.volume; $('vol').value = off ? 0 : v.volume;
    $('mute').setAttribute('aria-pressed', off); $('i-on').toggleAttribute('hidden', off); $('i-off').toggleAttribute('hidden', !off);
  });
  $('full').onclick = function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (stage.requestFullscreen) stage.requestFullscreen(); else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
  };
  addEventListener('keydown', function (e) {
    if (e.target.closest('button, a, input') || e.metaKey || e.ctrlKey || e.altKey || scrollY > innerHeight * .6) return;
    var k = e.key;
    if (k === ' ' || k === 'k') toggle(); else if (k === 'ArrowLeft') v.currentTime -= 3; else if (k === 'ArrowRight') v.currentTime += 3;
    else if (k === 'f') $('full').click(); else if (k === 'm') $('mute').click(); else return;
    e.preventDefault();
  });
  document.querySelectorAll('.tabs button').forEach(function (b) { b.onclick = function () { open(b.dataset.cat); }; });
  open(new URLSearchParams(location.search).get('category') || 'all', true);
  /* watch.html#rengoku opens that edit */
  function named() { var n = items.map(function (e) { return e.id; }).indexOf(location.hash.slice(1)); if (n >= 0) load(n, true); }
  named(); addEventListener('hashchange', named);
});
