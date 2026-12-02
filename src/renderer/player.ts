import type { WrappedReport } from "../schema.js";
import { C, MONO, SANS, esc, vibewrapMark, archetypeEmblemSvg, compactStat, providerStripSvg } from "./svgs.js";
import { SLIDE_CSS, renderShareCard, renderSlide } from "./slides.js";
import { BPM, CHORDS, SHIMMER, TRANSITION_SEC } from "./audio.js";

export const SLIDE_DURATION_SEC = 7;
const REPO = "https://github.com/deeflect/vibewrap";

/** Plain-text summary for "Copy summary". */
export function textSummary(r: WrappedReport): string {
  const sc = r.shareCard;
  return [
    `My ${r.year} in the terminal, wrapped.`,
    r.archetype.title,
    ...sc.stats.map((s) => `${s.label}: ${compactStat(s.value)}`),
    sc.headline,
    sc.rosterLine,
    sc.footerTag,
  ].filter(Boolean).join("\n");
}

const shortLabel = (label: string) =>
  /hour/i.test(label) ? "hrs" : /token/i.test(label) ? "tokens" : /api|value/i.test(label) ? "API value" : label.toLowerCase();

/** Prefilled X post: dry, real numbers, no hashtags or emoji, max 240 chars. */
export function tweetText(r: WrappedReport): string {
  const stats = r.shareCard.stats.slice(0, 3).map((s) => `${compactStat(s.value)} ${shortLabel(s.label)}`);
  const build = () => [`My ${r.year} in the terminal:`, "", stats.join(" · "), r.archetype.title, "", "run locally: npx vibewrap"].join("\n");
  while (build().length > 240 && stats.length > 1) stats.pop();
  return build().slice(0, 240);
}

/** JSON that is safe inside <script>: no "</script>", no U+2028/2029 surprises. */
const safeJson = (v: unknown) =>
  JSON.stringify(v).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

const ICON = {
  play: `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path class="i-pause" d="M5 3v10M11 3v10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="i-play" d="M5 3l8 5-8 5z" fill="currentColor"/></svg>`,
  sound: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 6h3l4-3v10L5 10H2z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path class="i-on" d="M11.5 5.5a3.5 3.5 0 0 1 0 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path class="i-off" d="M11 6l4 4M15 6l-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  save: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2v8M4.5 7L8 10.5 11.5 7M3 13h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  copy: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="5" y="5" width="8" height="8" rx="1.5" stroke="currentColor" stroke-width="1.5"/><path d="M3 10V4.5A1.5 1.5 0 0 1 4.5 3H10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  x: `<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
  image: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="1.5" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 11.5l3.5-3.5 3 3 2-2 2.5 2.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  lock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  github: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>`,
  replay: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.5v3h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

const PLAYER_CSS = `
html,body{margin:0;height:100%;background:${C.bg};color:${C.ink};font-family:${SANS};-webkit-font-smoothing:antialiased}
body{overflow:hidden}
.app{height:100%;display:flex;flex-direction:column;align-items:center;gap:16px;padding:0 16px 16px;box-sizing:border-box}
.ptop{width:100%;max-width:720px;height:56px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;font-size:13px;line-height:20px;color:${C.muted}}
.pbrand{display:flex;align-items:center;gap:10px;color:${C.ink};font-size:15px;font-weight:500}
.pbrand .pyr{font:13px/20px ${MONO};color:${C.muted};font-weight:400}
.ptop .pright{display:flex;align-items:center;gap:12px}
.plocal{display:inline-flex;align-items:center;gap:6px}
.pgh{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;margin-right:-10px;border-radius:8px;color:${C.sec};transition:background-color .14s ease-out,color .14s ease-out}
.pgh:focus-visible,.pfoot a:focus-visible{outline:2px solid ${C.lime};outline-offset:2px}
.stagewrap{position:relative;flex-shrink:0;margin:auto 0}
.stage{position:absolute;left:0;top:0;transform-origin:0 0;overflow:hidden;border-radius:16px;background:${C.bg};box-shadow:0 0 0 1px ${C.line};user-select:none;-webkit-user-select:none;touch-action:pan-y}
.deck{position:absolute;inset:0}
.cardhost[hidden],.deck[hidden]{display:none}
.progress{position:absolute;left:16px;right:16px;top:16px;display:flex;gap:4px;z-index:3;pointer-events:none}
.progress[hidden]{display:none}
.progress i{flex:1;height:2px;background:rgba(238,240,245,.16);border-radius:1px;overflow:hidden}
.progress b{display:block;height:100%;background:${C.ink};transform-origin:left center;transform:scaleX(0)}
.tap{position:absolute;top:0;bottom:0;z-index:2;background:transparent;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.tap.prev{left:0;width:35%}.tap.next{right:0;width:65%}
.tap:focus-visible{outline:2px solid ${C.lime};outline-offset:-6px;border-radius:16px}
.tap[hidden]{display:none}
.controls{display:flex;flex-wrap:wrap;gap:2px;justify-content:center;align-items:center;max-width:100%;padding:4px;box-sizing:border-box;border:1px solid ${C.line};border-radius:12px;background:${C.surface};flex-shrink:0}
.controls button{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 12px;border-radius:8px;border:0;background:transparent;color:${C.sec};font:500 13px/1 ${SANS};cursor:pointer;transition:background-color .14s ease-out,color .14s ease-out,transform .1s ease-out}
.controls button:active{transform:scale(.97)}
.controls button:focus-visible{outline:2px solid ${C.lime};outline-offset:2px}
.seg{display:inline-flex;gap:2px;padding-right:4px;margin-right:4px;border-right:1px solid ${C.line}}
.seg button[aria-pressed=true]{background:${C.line};color:${C.ink}}
.mono{font-family:${MONO}}
#play .i-play{display:none}#play.paused .i-play{display:inline}#play.paused .i-pause{display:none}
#sound .i-on{display:none}#sound[aria-pressed=true] .i-on{display:inline}#sound[aria-pressed=true] .i-off{display:none}
#sound[aria-pressed=true]{color:${C.lime}}
.controls #sharex{color:${C.ink}}
.controls #sharex.hot{background:${C.lime};color:${C.bg}}
@media (hover:hover) and (pointer:fine){
  .controls button:hover{background:${C.line};color:${C.ink}}
  .controls #sharex.hot:hover{background:#D6F76A;color:${C.bg}}
  .pgh:hover{background:${C.line};color:${C.ink}}
  .pfoot a:hover{color:${C.sec};text-decoration-color:currentColor}
}
.pfoot{margin:0;flex-shrink:0;font-size:12px;line-height:20px;color:${C.muted};text-align:center}
.pfoot a{color:inherit;text-decoration:underline;text-decoration-color:transparent;text-underline-offset:3px;transition:color .14s ease-out,text-decoration-color .14s ease-out;border-radius:2px}
.pfoot .pdot{padding:0 6px}
.wipe{position:absolute;left:0;right:0;bottom:0;height:3px;background:${C.lime};transform-origin:left center;transform:scaleX(0);opacity:0;z-index:3;pointer-events:none}
.soundpill{position:absolute;left:50%;top:36px;transform:translateX(-50%);z-index:4;display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 14px;border-radius:16px;border:1px solid rgba(200,240,74,.4);background:rgba(11,12,16,.82);color:${C.lime};font:500 13px/1 ${SANS};cursor:pointer;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.soundpill:focus-visible{outline:2px solid ${C.lime};outline-offset:2px}
.soundpill[hidden],.wipe[hidden]{display:none}
.toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,8px);opacity:0;background:${C.surface};border:1px solid ${C.line};color:${C.ink};font-size:13px;padding:10px 14px;border-radius:8px;transition:opacity .25s ease-out,transform .25s ease-out;pointer-events:none;z-index:6}
.toast.on{opacity:1;transform:translate(-50%,0)}
@media (prefers-reduced-motion:reduce){.toast{transform:translate(-50%,0)}.controls button:active{transform:none}}
@media (max-width:600px){
  .app{padding:0;gap:0;justify-content:flex-start}
  .ptop{height:48px;padding:0 16px;box-sizing:border-box}
  .ptop .plocal,.pfoot{display:none}
  .stagewrap{margin:0}
  .stage{border-radius:0;box-shadow:none}
  .controls{position:fixed;left:0;right:0;bottom:0;flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;padding:8px 12px calc(8px + env(safe-area-inset-bottom));background:rgba(18,21,29,.94);border-width:1px 0 0;border-radius:0;max-width:none;z-index:5}
  .controls button{flex-shrink:0}
}
html.capture,html.capture body{background:${C.bg}}
html.capture .app{display:block;padding:0}
html.capture .controls,html.capture .progress,html.capture .tap,html.capture .toast,html.capture .soundpill,html.capture .ptop,html.capture .pfoot{display:none!important}
html.capture .stagewrap{margin:0}
html.capture .stage{border-radius:0;box-shadow:none;transform:none!important}
`;

/* Client runtime. Plain ES5-ish string so it survives any bundler and opens from file://. */
const CLIENT_JS = String.raw`
(function(){
var D = JSON.parse(document.getElementById('vw-data').textContent);
var root = document.documentElement;
var stage = document.getElementById('stage'), wrap = document.getElementById('wrap');
var deck = document.getElementById('deck'), cardhost = document.getElementById('cardhost');
var progress = document.getElementById('progress'), controls = document.getElementById('controls');
var slides = [].slice.call(deck.querySelectorAll('.slide'));
var card = cardhost.querySelector('.card');
var segs = [].slice.call(progress.querySelectorAll('b'));
var N = slides.length;
var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
var reduce = mq.matches;
var capture = false, mode = 'story';
var idx = 0, el = 0, cardT = 0, playing = !reduce, held = false, hover = false, prev = 0;
var wipe = document.getElementById('wipe'), pill = document.getElementById('soundpill'), xbtn = document.getElementById('sharex');
var TR = D.audio.transition;
/* live transition: from = outgoing slide (-1 = intro sweep only), tt = seconds into it */
var trans = { from: -1, fromT: 0, tt: 0, on: true }, whooshed = -1;
/* off: a slide that arrived by auto-advance started its content clock TR early, while it was sweeping in. */
var off = 0;

function clamp01(x){ return x < 0 ? 0 : x > 1 ? 1 : x; }
function ease(x){ x = clamp01(x); return 1 - Math.pow(1 - x, 3); }
function prog(t, d, dur){ return ease((t - d) / dur); }

function countText(target, p){
  var re = /\d[\d,]*(?:\.\d+)?/g, m, best = null;
  while ((m = re.exec(target))) { var v = parseFloat(m[0].replace(/,/g, '')); if (!best || v > best.v) best = { v: v, s: m[0], i: m.index }; }
  if (!best || p >= 1) return target;
  var dec = (best.s.split('.')[1] || '').length, val = best.v * p;
  var out = val.toFixed(dec);
  if (best.s.indexOf(',') >= 0) out = Number(out).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return target.slice(0, best.i) + out + target.slice(best.i + best.s.length);
}

function each(rootEl, sel, fn){ var l = rootEl.querySelectorAll(sel); for (var i = 0; i < l.length; i++) fn(l[i], parseFloat(l[i].getAttribute(sel.slice(1, -1)) || '0')); }

/* Every visual is a pure function of local time t (seconds), so live playback and frame-by-frame capture match. */
function apply(rootEl, t, still){
  var travel = !reduce;
  each(rootEl, '[data-in]', function(e, d){ var p = prog(t, d, .5); e.style.opacity = p; e.style.transform = travel && p < 1 ? 'translateY(' + ((1 - p) * 14).toFixed(2) + 'px)' : ''; });
  each(rootEl, '[data-pop]', function(e, d){ var p = prog(t, d, .45); e.style.opacity = p; e.style.transform = travel && p < 1 ? 'scale(' + (.6 + .4 * p).toFixed(3) + ')' : ''; });
  each(rootEl, '[data-grow]', function(e, d){ var p = prog(t, d, .8); var ax = e.getAttribute('data-axis') === 'x' ? 'scaleX' : 'scaleY';
    if (travel) e.style.transform = p < 1 ? ax + '(' + p.toFixed(3) + ')' : ''; else e.style.opacity = p; });
  each(rootEl, '[data-draw]', function(e, d){ var p = prog(t, d, 1); if (travel) e.style.strokeDashoffset = (1 - p).toFixed(3); else e.style.opacity = p; });
  each(rootEl, '[data-count]', function(e, d){ if (e.__t == null) e.__t = e.textContent; e.textContent = reduce ? e.__t : countText(e.__t, prog(t, d, 1.2)); });
  var on = still || reduce || t < 1.4 || ((t - 1.4) % 1.1) < .7;
  var bl = rootEl.querySelectorAll('.blink'); for (var i = 0; i < bl.length; i++) bl[i].style.visibility = on ? '' : 'hidden';
}

function inOut(x){ x = clamp01(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
/* Cross-transition, a pure function of p (0..1): outgoing glides up -24px and shrinks to .965, incoming sweeps in from +28px at .97. */
function place(s, p, out){
  var e = inOut(p), travel = !reduce && p > 0 && p < 1;
  s.style.zIndex = out ? 1 : 2;
  s.style.opacity = (out ? 1 - e : e).toFixed(4);
  s.style.transform = !travel ? '' : out ? 'translateY(' + (-24 * e).toFixed(2) + 'px) scale(' + (1 - .035 * e).toFixed(4) + ')'
    : 'translateY(' + (28 * (1 - e)).toFixed(2) + 'px) scale(' + (.97 + .03 * e).toFixed(4) + ')';
}
/* Slide i at local time t, entering with progress p; slide "from" (if any) leaving at its frozen time fromT. */
function show(i, t, p, from, fromT, still){
  if (from === i) from = -1;
  for (var k = 0; k < N; k++) slides[k].classList.toggle('on', k === i || k === from);
  place(slides[i], still ? 1 : p, false);
  apply(slides[i], t, still);
  if (from >= 0) { place(slides[from], p, true); apply(slides[from], fromT, still); }
  var w = still || p >= 1 ? 0 : Math.sin(Math.PI * clamp01(p));
  wipe.style.opacity = w.toFixed(3); wipe.style.transform = 'scaleX(' + inOut(p).toFixed(4) + ')';
  var dur = api.slideDurationSec;
  for (var j = 0; j < segs.length; j++) segs[j].style.transform = 'scaleX(' + (j < i ? 1 : j > i ? 0 : clamp01(t / dur)).toFixed(4) + ')';
}
/* The timeline both seek() and autoplay use: the last TR seconds of slide i overlap slide i+1 sweeping in, its content already starting. */
function showAt(i, lt, introP, o){
  var d = api.slideDurationSec, c = reduce ? 10 : lt + o;
  if (i < N - 1 && lt > d - TR) show(i + 1, reduce ? 10 : lt - (d - TR), (lt - (d - TR)) / TR, i, c, false);
  else show(i, c, introP, -1, 0, false);
}

function setMode(m){
  mode = m === 'share16x9' ? 'share16x9' : 'story';
  var share = mode === 'share16x9';
  deck.hidden = share; cardhost.hidden = !share; progress.hidden = share; wipe.hidden = share;
  var taps = stage.querySelectorAll('.tap'); for (var i = 0; i < taps.length; i++) taps[i].hidden = share;
  stage.style.width = (share ? 1200 : 540) + 'px'; stage.style.height = (share ? 675 : 960) + 'px';
  var b = controls.querySelectorAll('[data-mode]'); for (var j = 0; j < b.length; j++) b[j].setAttribute('aria-pressed', String(b[j].getAttribute('data-mode') === mode));
  cardT = 0;
  if (share) apply(card, capture || reduce ? 10 : 0, capture);
  fit();
}

function fit(){
  var w = mode === 'share16x9' ? 1200 : 540, h = mode === 'share16x9' ? 675 : 960;
  if (capture) { wrap.style.width = w + 'px'; wrap.style.height = h + 'px'; stage.style.transform = 'none'; return; }
  var mobile = innerWidth <= 600, top = document.getElementById('topbar').offsetHeight, foot = document.getElementById('foot').offsetHeight;
  var ch = mobile ? controls.offsetHeight : controls.offsetHeight + foot + 48;
  var aw = innerWidth - (mobile ? 0 : 32), ah = innerHeight - ch - top - (mobile ? 0 : 16);
  var sc = Math.max(.1, Math.min(aw / w, ah / h, mobile ? 4 : 1.25));
  stage.style.transform = 'scale(' + sc + ')';
  wrap.style.width = (w * sc) + 'px'; wrap.style.height = (h * sc) + 'px';
}

function enter(i, o){ idx = i; el = 0; off = o; whooshed = -1; onSlide(i); }
function go(i){ i = Math.max(0, Math.min(N - 1, i));
  if (i !== idx) { trans = { from: idx, fromT: reduce ? 10 : el + off, tt: 0, on: true }; sfxCut(0); }
  enter(i, 0); if (!playing && !reduce) setPlaying(true); }
function setPlaying(p){ playing = p; var b = document.getElementById('play'); b.classList.toggle('paused', !p); b.lastChild.textContent = p ? 'Pause' : 'Play'; b.setAttribute('aria-label', p ? 'Pause' : 'Play'); }

function loop(now){
  var dt = prev ? Math.min(.1, (now - prev) / 1000) : 0; prev = now;
  if (!capture) {
    if (mode === 'story') {
      var d = api.slideDurationSec;
      if (playing && !held && !hover) el += dt;
      if (idx < N - 1 && el > d - TR && whooshed !== idx) { whooshed = idx; sfxCut(Math.max(0, d - el)); }
      if (el >= d) { if (idx < N - 1) enter(idx + 1, TR); else { el = d; setPlaying(false); } }
      if (trans.on) { trans.tt += dt; show(idx, reduce ? 10 : el + off, trans.tt / TR, trans.from, trans.fromT, false); if (trans.tt >= TR) trans.on = false; }
      else showAt(idx, el, 1, off);
    } else { cardT += dt; apply(card, reduce ? 10 : cardT, false); }
    var hot = mode === 'share16x9' || idx === N - 1; if (xbtn.classList.contains('hot') !== hot) xbtn.classList.toggle('hot', hot);
    var wantPill = mode === 'story' && idx === 0 && !muted && !(ac && ac.state === 'running');
    if (pill.hidden === wantPill) pill.hidden = !wantPill;
  }
  requestAnimationFrame(loop);
}

/* ── input ── */
var downAt = 0, downX = 0, holdTimer = 0;
function onDown(e){ downAt = Date.now(); downX = e.clientX; held = false; clearTimeout(holdTimer); holdTimer = setTimeout(function(){ held = true; }, 220); }
function onUp(dir){ return function(e){ clearTimeout(holdTimer); var dx = e.clientX - downX;
  if (held) { held = false; return; }
  if (Math.abs(dx) > 50) go(idx + (dx < 0 ? 1 : -1)); else go(idx + dir); }; }
[['.tap.prev', -1], ['.tap.next', 1]].forEach(function(p){
  var b = stage.querySelector(p[0]);
  b.addEventListener('pointerdown', onDown);
  b.addEventListener('pointerup', onUp(p[1]));
  b.addEventListener('pointercancel', function(){ clearTimeout(holdTimer); held = false; });
  b.addEventListener('click', function(e){ if (e.detail === 0) go(idx + p[1]); });
});
controls.addEventListener('mouseenter', function(){ hover = true; });
controls.addEventListener('mouseleave', function(){ hover = false; });
document.addEventListener('keydown', function(e){
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  var tag = (e.target && e.target.tagName) || '';
  if (e.key === 'ArrowRight') { setMode('story'); go(idx + 1); }
  else if (e.key === 'ArrowLeft') { setMode('story'); go(idx - 1); }
  else if (e.key === ' ' && tag !== 'BUTTON') { e.preventDefault(); setPlaying(!playing); }
  else if (/^[0-9]$/.test(e.key)) { var n = e.key === '0' ? 9 : +e.key - 1; if (n < N) { setMode('story'); go(n); } }
});
controls.addEventListener('click', function(e){
  var b = e.target.closest('button'); if (!b) return;
  var m = b.getAttribute('data-mode');
  if (m) setMode(m);
  else if (b.id === 'play') setPlaying(!playing);
  else if (b.id === 'replay') { setMode('story'); go(0); setPlaying(!reduce); }
  else if (b.id === 'sound') toggleSound();
  else if (b.id === 'copy') copySummary(b);
  else if (b.id === 'save') savePng(b);
  else if (b.id === 'copypng') copyPng(b);
  else if (b.id === 'sharex') shareX(b);
});
pill.addEventListener('click', function(){ muted = false; startSound(); });
/* Autoplay rules: audio may only start inside a gesture, so the first tap or key unlocks it unless the viewer muted. */
function unlock(e){ if (muted || capture || (e.target && e.target.closest && e.target.closest('#sound'))) return; startSound(); }
document.addEventListener('pointerdown', unlock, true);
document.addEventListener('keydown', unlock, true);
addEventListener('resize', fit);

/* ── sound: same score as the exported reel (audio.ts): Rhodes-ish Dm9-G13-Cmaj9-Am7, sub pulse, whoosh + snap on every cut ── */
var A = D.audio, ac = null, master = null, bus = null, noiseBuf = null, beatTimer = 0, nextBeat = 0, step = 0, pending = [];
var muted = false; try { muted = localStorage.getItem('vw-sound') === 'off'; } catch (e) {}
function ensureAc(){
  if (ac) return ac;
  var Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return null;
  ac = new Ctx();
  var comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = .5; master.connect(comp);
  bus = ac.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 6500; bus.Q.value = .5; bus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var nd = noiseBuf.getChannelData(0); for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return ac;
}
function out(node, pan){ if (!pan || !ac.createStereoPanner) { node.connect(bus); return; } var p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); p.connect(bus); }
function envGain(t, a, peak, dec){ var g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); return g; }
function tone(type, hz, t, a, peak, dec, pan){ var o = ac.createOscillator(); o.type = type; o.frequency.value = hz; var g = envGain(t, a, peak, dec); o.connect(g); out(g, pan); o.start(t); o.stop(t + a + dec + .05); return o; }
function noise(t, dur, filter, hz, peak, a, dec, pan){ var s = ac.createBufferSource(); s.buffer = noiseBuf; var f = ac.createBiquadFilter(); f.type = filter; f.frequency.value = hz; var g = envGain(t, a, peak, dec); s.connect(f); f.connect(g); out(g, pan); s.start(t, Math.random() * .5, dur); return { src: s, f: f }; }
function chord(t, c, bar){ for (var v = 1; v < c.length; v++) { var pan = (v / (c.length - 1) - .5) * .6, st = t + v * .012;
  tone('sine', c[v], st, .015, .05, bar * .9, pan); tone('sine', c[v] * 2, st, .01, .014, .35, pan); } }
function kick(t){ var o = ac.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + .12); var g = envGain(t, .004, .3, .26); o.connect(g); out(g); o.start(t); o.stop(t + .32); }
function schedule(){ var e8 = 60 / A.bpm / 2;
  while (nextBeat < ac.currentTime + .15) { var s = step % 8, c = A.chords[(step / 8 | 0) % A.chords.length];
    if (s === 0) chord(nextBeat, c, e8 * 8);
    if (s % 2 === 0) tone('sine', c[0], nextBeat, .01, .16, .32);
    if (s === 0 || s === 4) kick(nextBeat);
    if (s % 2 === 1) noise(nextBeat, .05, 'highpass', 7500, .02, .002, .03, s % 4 === 1 ? -.25 : .25);
    nextBeat += e8; step++; } }
/* Whoosh sweeping 400→5.6k Hz and panning L→R through the transition, then a snap as the next slide lands. */
function sfxCut(delay){ if (!ac || ac.state !== 'running') return; var t = ac.currentTime + delay + .01, d = TR;
  var w = noise(t, d + .1, 'bandpass', 400, .25, d * .7, d * .4); w.f.Q.value = .9; w.f.frequency.setValueAtTime(400, t); w.f.frequency.exponentialRampToValueAtTime(5600, t + d);
  var c = t + d; noise(c, .05, 'highpass', 2500, .3, .001, .02); tone('sine', 1650, c, .001, .18, .03); tone('sine', 180, c, .001, .22, .07); }
/* Count-up ticks follow the on-screen ease-out; Archetype and Share get the shimmer chord. */
function onSlide(i){ pending.forEach(function(o){ try { o.stop(); } catch (e) {} }); pending = [];
  if (!ac || ac.state !== 'running' || mode !== 'story') return;
  var id = D.slideIds[i], t0 = ac.currentTime - off, d = api.slideDurationSec;
  if (id === 'archetype' || id === 'share') A.shimmer.forEach(function(f, v){ pending.push(tone('sine', f, ac.currentTime + .05 + v * .045, .08, .04, 2.4, (v / (A.shimmer.length - 1) - .5) * .8)); });
  if (id !== 'archetype' && !reduce) for (var k = 0; k < 12; k++) { var tt = (id === 'share' ? .5 : .2) + 1.2 * (1 - Math.cbrt(1 - (k + 1) / 13));
    if (tt < d - TR && tt > off) pending.push(tone('sine', 3100, t0 + tt, .001, .06, .012, .15)); } }
function startSound(){ if (!ensureAc()) { toast('Web Audio is not available here.'); return; }
  if (!beatTimer) { nextBeat = ac.currentTime + .08; step = 0; beatTimer = setInterval(schedule, 25); }
  var r = ac.resume(); (r && r.then ? r : Promise.resolve()).then(function(){ onSlide(idx); syncSound(); });
  syncSound(); }
function stopSound(){ clearInterval(beatTimer); beatTimer = 0; if (ac) ac.suspend(); syncSound(); }
function syncSound(){ var on = !!beatTimer, b = document.getElementById('sound'); b.setAttribute('aria-pressed', String(on)); b.lastChild.textContent = on ? 'Sound on' : 'Sound off'; }
function toggleSound(){ muted = !!beatTimer; try { localStorage.setItem('vw-sound', muted ? 'off' : 'on'); } catch (e) {}
  if (muted) stopSound(); else startSound(); }

/* ── share actions ── */
var toastEl = document.getElementById('toast'), toastTimer = 0;
function toast(msg){ toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(function(){ toastEl.classList.remove('on'); }, 2000); }
function flash(b, label){ var l = b.lastChild, old = l.textContent; l.textContent = label; setTimeout(function(){ l.textContent = old; }, 2000); }
function copySummary(b){
  var done = function(){ flash(b, 'Copied'); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(D.summary).then(done, fallback); else fallback();
  function fallback(){ var ta = document.createElement('textarea'); ta.value = D.summary; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('Copy failed. Select the text manually.'); } ta.remove(); }
}
function img(svgText){ return new Promise(function(res, rej){ var i = new Image(); i.onload = function(){ res(i); }; i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText); }); }
function wrapText(ctx, text, maxW){ var words = String(text).split(/\s+/), lines = [], cur = ''; words.forEach(function(w){ var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }
/* Canvas-native redraw of the 16:9 card: works offline, never taints, uses the loaded Geist faces when present. */
var cardBlob = null;
function renderCard(){ if (!cardBlob) { cardBlob = new Promise(drawCard); cardBlob.catch(function(){ cardBlob = null; }); } return cardBlob; }
function drawCard(resolve, reject){
  var S = D.sans, M = D.mono, c = document.createElement('canvas'); c.width = 2400; c.height = 1350;
  var ctx = c.getContext('2d'); ctx.scale(2, 2);
  var fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('500 80px Geist'), document.fonts.load('500 40px "Geist Mono"')]).catch(function(){}) : Promise.resolve();
  fontsReady.then(function(){ return Promise.all([img(D.markSvg), img(D.emblemSvg), D.stripSvg ? img(D.stripSvg) : null]); }).then(function(ims){
    var sc = D.card;
    ctx.fillStyle = D.c.bg; ctx.fillRect(0, 0, 1200, 675);
    ctx.drawImage(ims[0], 56, 50, 20, 20);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = D.c.ink; ctx.font = '500 16px ' + S; ctx.fillText('vibewrap', 84, 66);
    var vw = ctx.measureText('vibewrap').width; ctx.fillStyle = D.c.muted; ctx.font = '14px ' + M; ctx.fillText(String(D.year), 84 + vw + 12, 66);
    var ts = sc.title.length > 26 ? 64 : 80; ctx.font = '500 ' + ts + 'px ' + S;
    var tl = wrapText(ctx, sc.title, 600), hl; ctx.font = '22px ' + S; hl = wrapText(ctx, sc.headline, 480);
    var blockH = 72 + 28 + tl.length * (ts + 4) + 28 + hl.length * 32, y = (675 - blockH) / 2;
    ctx.drawImage(ims[1], 56, y, 72, 72); y += 72 + 28;
    ctx.fillStyle = D.c.ink; ctx.font = '500 ' + ts + 'px ' + S;
    tl.forEach(function(l, i){ y += ts + 4; ctx.fillText(l, 56, y - ts * .2); if (i === tl.length - 1) { ctx.fillStyle = D.c.lime; ctx.fillRect(56 + ctx.measureText(l).width + ts * .14, y - ts * .2 - ts * .7, ts * .42, ts * .78); ctx.fillStyle = D.c.ink; } });
    y += 28; ctx.fillStyle = D.c.sec; ctx.font = '22px ' + S; hl.forEach(function(l){ y += 32; ctx.fillText(l, 56, y - 9); });
    if (ims[2]) ctx.drawImage(ims[2], 56, 600, ims[2].width, ims[2].height); else { ctx.fillStyle = D.c.muted; ctx.font = '14px ' + M; ctx.fillText(sc.rosterLine, 56, 620); }
    var rowH = 85, sy = (675 - rowH * sc.stats.length) / 2;
    ctx.strokeStyle = 'rgba(238,240,245,0.1)'; ctx.lineWidth = 1;
    sc.stats.forEach(function(s, i){ var ry = sy + i * rowH; ctx.beginPath(); ctx.moveTo(784, ry + .5); ctx.lineTo(1144, ry + .5); ctx.stroke();
      ctx.fillStyle = D.c.ink; ctx.font = '500 40px ' + M; ctx.fillText(s.value, 784, ry + 56); var w = ctx.measureText(s.value).width;
      ctx.fillStyle = D.c.sec; ctx.font = '16px ' + S; ctx.fillText(s.label, 784 + w + 12, ry + 56); });
    ctx.beginPath(); ctx.moveTo(784, sy + rowH * sc.stats.length + .5); ctx.lineTo(1144, sy + rowH * sc.stats.length + .5); ctx.stroke();
    ctx.fillStyle = D.c.ink; ctx.font = '14px ' + M; ctx.textAlign = 'right'; ctx.fillText(sc.footerTag, 1144, 620);
    c.toBlob(function(blob){ if (blob) resolve(blob); else reject(new Error('toBlob')); }, 'image/png');
  }).catch(reject);
}
function download(blob){ var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vibewrap-' + D.year + '-share.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000); }
function savePng(b){ renderCard().then(function(blob){ download(blob); flash(b, 'Saved'); }, function(){ toast('Could not render the PNG.'); }); }
/* Clipboard write starts inside the click (a pending ClipboardItem keeps the gesture); falls back to a download. */
function copyCard(){
  var blob = renderCard();
  if (!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem && window.isSecureContext)) return blob.then(function(b){ download(b); return false; });
  return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(function(){ return true; }, function(){ return blob.then(function(b){ download(b); return false; }); });
}
function copyPng(b){ copyCard().then(function(ok){ toast(ok ? 'Card copied — paste into X' : 'Clipboard blocked — card saved instead'); if (ok) flash(b, 'Copied'); }, function(){ toast('Could not render the PNG.'); }); }
function tweetUrl(){ return 'https://x.com/intent/tweet?text=' + encodeURIComponent(D.tweet); }
function shareX(){
  var done = copyCard();
  window.open(tweetUrl(), '_blank', 'noopener');
  done.then(function(ok){ toast(ok ? 'Share card copied — press ' + (/Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd' : 'Ctrl') + '+V in X' : 'Share card saved — attach it in X'); }, function(){ toast('Could not render the card. The post text is ready.'); });
}

/* ── deterministic hooks for headless capture ── */
var api = {
  slideCount: N,
  slideDurationSec: ${SLIDE_DURATION_SEC},
  seek: function(timeSec){ if (mode !== 'story') setMode('story'); var d = api.slideDurationSec; var t = Math.max(0, timeSec); var i = Math.min(N - 1, Math.floor(t / d)); showAt(i, t - i * d, i === 0 ? (t - i * d) / TR : 1, i > 0 ? TR : 0); },
  showSlide: function(index, progress01){ if (mode !== 'story') setMode('story'); show(Math.max(0, Math.min(N - 1, index)), clamp01(progress01) * api.slideDurationSec, 1, -1, 0, true); },
  setMode: setMode,
  capture: function(){ capture = true; trans.on = false; root.classList.add('capture'); setPlaying(false); if (beatTimer) stopSound(); fit(); },
  slideIds: D.slideIds
};
Object.defineProperty(api, 'totalDurationSec', { get: function(){ return N * api.slideDurationSec; }, enumerable: true });
window.__vibewrap = api;

if (/[#&]capture\b/.test(location.hash)) api.capture();
setMode('story'); setPlaying(playing); show(0, reduce ? 10 : 0, 0, -1, 0, false);
if (!capture) setTimeout(function(){ if (!capture) renderCard(); }, 1200); // warm the card so Copy/Share write instantly
requestAnimationFrame(loop);
})();
`;

export function buildStoryHtml(r: WrappedReport): string {
  const ids = r.enabledSlides.length ? r.enabledSlides : (["opener", "share"] as const);
  const slides = ids.map((id, i) => renderSlide(id, r, i, ids.length)).join("\n");
  const data = {
    year: r.year,
    slideIds: ids,
    summary: textSummary(r),
    c: C,
    sans: SANS,
    mono: MONO,
    markSvg: vibewrapMark(20).replace(' class="blink"', ""),
    emblemSvg: archetypeEmblemSvg(r.archetype.id, 160, r.archetype.title),
    stripSvg: providerStripSvg(r, 5),
    tweet: tweetText(r),
    audio: { bpm: BPM, chords: CHORDS, shimmer: SHIMMER, transition: TRANSITION_SEC },
    card: { title: r.archetype.title, headline: r.shareCard.headline, stats: r.shareCard.stats.slice(0, 4).map((s) => ({ label: s.label, value: compactStat(s.value) })), rosterLine: r.shareCard.rosterLine, footerTag: r.shareCard.footerTag },
  };
  const title = `vibewrap ${r.year}${r.handle ? ` · @${r.handle}` : ""}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark">
<title>${esc(title)}</title>
<meta name="description" content="${esc(`${r.archetype.title}. ${r.shareCard.headline}`)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500&family=Geist+Mono:wght@400;500&display=swap">
<style>${PLAYER_CSS}${SLIDE_CSS}</style>
</head>
<body>
<main class="app">
  <header class="ptop" id="topbar">
    <div class="pbrand">${vibewrapMark(20).replace(' class="blink"', "")}<span>vibewrap</span><span class="pyr">${r.year}</span></div>
    <div class="pright">
      <span class="plocal">${ICON.lock}<span>100% local</span></span>
      <a class="pgh" href="${REPO}" target="_blank" rel="noopener" aria-label="vibewrap on GitHub" title="GitHub">${ICON.github}</a>
    </div>
  </header>
  <div class="stagewrap" id="wrap">
    <div class="stage" id="stage" style="width:540px;height:960px">
      <div class="deck" id="deck">
${slides}
      </div>
      <div class="cardhost" id="cardhost" hidden>${renderShareCard(r)}</div>
      <i class="wipe" id="wipe" aria-hidden="true"></i>
      <button class="soundpill" id="soundpill" type="button" hidden>${ICON.sound}<span>Tap for sound</span></button>
      <div class="progress" id="progress" aria-hidden="true">${ids.map(() => "<i><b></b></i>").join("")}</div>
      <button class="tap prev" type="button" aria-label="Previous slide"></button>
      <button class="tap next" type="button" aria-label="Next slide"></button>
    </div>
  </div>
  <nav class="controls" id="controls" aria-label="Player controls">
    <div class="seg" role="group" aria-label="Format"><button type="button" data-mode="story" aria-pressed="true">Story</button><button type="button" data-mode="share16x9" aria-pressed="false">Share card</button></div>
    <button type="button" id="play" aria-label="Pause">${ICON.play}<span>Pause</span></button>
    <button type="button" id="sound" aria-pressed="false">${ICON.sound}<span>Sound off</span></button>
    <button type="button" id="sharex">${ICON.x}<span>Share on X</span></button>
    <button type="button" id="copypng">${ICON.image}<span>Copy PNG</span></button>
    <button type="button" id="save">${ICON.save}<span>Save PNG</span></button>
    <button type="button" id="copy">${ICON.copy}<span>Copy summary</span></button>
    <button type="button" id="replay">${ICON.replay}<span>Replay</span></button>
  </nav>
  <p class="pfoot" id="foot">Made for fun<span class="pdot">·</span><span class="mono">npx vibewrap</span><span class="pdot">·</span><a class="mono" href="${REPO}" target="_blank" rel="noopener">github.com/deeflect/vibewrap</a></p>
</main>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="vw-data">${safeJson(data)}</script>
<script>${CLIENT_JS}</script>
</body>
</html>`;
}
