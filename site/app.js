(function () {
  // Copy buttons: icon swaps to a check for 2s.
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); }
      ta.remove();
    });
  }
  document.querySelectorAll('.copy').forEach(function (b) {
    var label = b.getAttribute('aria-label'), timer = 0;
    b.addEventListener('click', function () {
      copyText(b.getAttribute('data-copy')).then(function () {
        b.classList.add('done'); b.setAttribute('aria-label', 'Copied'); b.title = 'Copied';
        clearTimeout(timer);
        timer = setTimeout(function () { b.classList.remove('done'); b.setAttribute('aria-label', label); b.title = 'Copy'; }, 2000);
      }, function () { b.title = 'Copy failed, select the text instead'; });
    });
  });

  // Accessible tabs: click, arrows, Home/End. onChange gets the selected tab.
  function tabs(list, onChange) {
    var ts = [].slice.call(list.querySelectorAll('[role=tab]'));
    function select(t, focus) {
      ts.forEach(function (x) {
        var on = x === t;
        x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) t.focus();
      if (onChange) onChange(t);
    }
    ts.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t, false); });
      t.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? ts.length - 1 : null;
        if (n === null) return;
        e.preventDefault(); select(ts[(n + ts.length) % ts.length], true);
      });
    });
    if (onChange) onChange(list.querySelector('[aria-selected=true]'));
  }

  // Preview tabs: the reel plays only while its tab is open, muted unless the viewer asked for sound.
  var reel = document.getElementById('reel'), unmute = document.getElementById('unmute');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  tabs(document.querySelector('.tabs'), function (t) {
    if (t.id === 't-reel') { if (!reduce || !reel.muted) reel.play().catch(function () {}); }
    else reel.pause();
  });
  function syncSound() {
    var on = !reel.muted;
    unmute.setAttribute('aria-pressed', String(on));
    unmute.lastElementChild.textContent = on ? 'Sound on' : 'Sound off';
  }
  unmute.addEventListener('click', function () { reel.muted = !reel.muted; if (reel.paused) reel.play().catch(function () {}); syncSound(); });
  reel.addEventListener('click', function () { reel.paused ? reel.play().catch(function () {}) : reel.pause(); });
  // No reel shipped (e.g. built with --no-video): keep the poster frame, drop the dead sound control.
  reel.addEventListener('error', function () { unmute.hidden = true; });

  // Terminal tabs: lime underline slides between tabs; copy follows the open command.
  var tlist = document.querySelector('.term-tabs'), ind = tlist.querySelector('.term-ind'), tcopy = document.getElementById('term-copy');
  var cmds = { 'tt-human': 'npx vibewrap', 'tt-agent': 'npx vibewrap --agent --png' }, current = null;
  function place() {
    if (!current) return;
    ind.style.transform = 'translateX(' + current.offsetLeft + 'px) scaleX(' + current.offsetWidth + ')';
  }
  tabs(tlist, function (t) { current = t; place(); tcopy.setAttribute('data-copy', cmds[t.id]); });
  addEventListener('resize', place);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
})();
