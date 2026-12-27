/* Leaderboard submissions: unsigned upload to Cloudinary, remembered on this device. */
document.addEventListener('DOMContentLoaded', function () {
  'use strict';
  var CLOUD = 'dkipzawif', PRESET = 'slsk_upload', KEY = 'slsk-uploads';
  var $ = function (id) { return document.getElementById(id); };
  var form = $('up'), nick = $('nick'), input = $('file'), drop = $('drop'), out = $('up-status'), btn = $('up-btn'), stop = $('up-stop'), meter = $('meter'), file = null, xhr = null;
  function say(t) { out.textContent = t; }
  function pick(f) {
    if (!f) return;
    if (f.type.indexOf('video/') !== 0) { say('That file is not a video. Pick an MP4 or MOV.'); return; }
    file = f; $('drop-name').textContent = f.name; $('drop-hint').textContent = (f.size / 1048576).toFixed(1) + ' MB. Click to change.'; say('');
  }
  input.addEventListener('change', function () { pick(input.files[0]); });
  ['dragover', 'dragenter'].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { pick(e.dataTransfer.files[0]); });

  function busy(on) { btn.hidden = on; stop.hidden = !on; meter.hidden = !on; nick.disabled = input.disabled = on; }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = nick.value.trim();
    if (!name) { say('Add a nickname first, so SLSK knows whose edit it is.'); nick.focus(); return; }
    if (!file) { say('Choose the video you want to submit.'); input.focus(); return; }
    /* Cloudinary treats , | and = as separators inside tags and context. */
    var safe = function (s) { return s.replace(/[|=,]/g, ' '); };
    var d = new FormData();
    d.append('file', file); d.append('upload_preset', PRESET);
    d.append('tags', 'uploader_' + safe(name)); d.append('context', 'uploader=' + safe(name) + '|filename=' + safe(file.name));
    xhr = new XMLHttpRequest();
    xhr.upload.onprogress = function (p) { if (!p.lengthComputable) return; var k = Math.round(p.loaded / p.total * 100); meter.style.setProperty('--w', k + '%'); say(k < 100 ? 'Uploading, ' + k + '%' : 'Processing the video…'); };
    xhr.onload = function () {
      busy(false);
      var r = {}; try { r = JSON.parse(xhr.responseText); } catch (_) {}
      if (xhr.status !== 200 || !r.secure_url) { say('Upload refused' + (r.error && r.error.message ? ': ' + r.error.message : '. Try a smaller file.')); return; }
      var all = saved(); all.unshift({ n: file.name, u: r.secure_url, w: name }); try { localStorage.setItem(KEY, JSON.stringify(all.slice(0, 20))); } catch (_) {}
      file = null; input.value = ''; $('drop-name').textContent = 'Drop your edit here, or click to choose'; $('drop-hint').textContent = 'Any video from your phone or PC'; say('Submitted. Good luck, ' + name + '.'); mine();
    };
    xhr.onerror = function () { busy(false); say('No connection. Your video is still selected, so try again.'); };
    xhr.onabort = function () { busy(false); say('Upload cancelled.'); };
    meter.style.setProperty('--w', '0%'); busy(true); say('Uploading, 0%');
    xhr.open('POST', 'https://api.cloudinary.com/v1_1/' + CLOUD + '/video/upload'); xhr.send(d);
  });
  stop.addEventListener('click', function () { if (xhr) xhr.abort(); });

  function saved() { try { var a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch (_) { return []; } }
  function mine() {
    var all = saved().filter(function (x) { return /^https:\/\/res\.cloudinary\.com\//.test(x.u); }), box = $('mine');
    $('mine-wrap').hidden = !all.length; box.textContent = '';
    all.forEach(function (x) {
      var a = document.createElement('a'), s = document.createElement('span'), w = document.createElement('b');
      a.href = x.u; a.target = '_blank'; a.rel = 'noopener'; s.textContent = x.n; w.textContent = x.w; a.append(s, w); box.append(a);
    });
  }
  mine();
});
