/* =========================================================
   SUBFORMA RECORDS — edita SOLO estos datos para actualizar la web
   ========================================================= */

// "image": foto del artista (opcional). Si la dejas vacía, la web intenta traer
//          la foto de perfil de SoundCloud automáticamente. Si no puede, muestra
//          las iniciales. Para fijarla a mano: guarda la imagen en img/artistas/
//          y pon la ruta, ej. "img/artistas/klass-wave.jpg".
// "bio": texto corto (opcional; si va vacío, la tarjeta es más compacta).
// "track": lo que suena en el reproductor (track, set, playlist o perfil).
const ARTISTS = [
  { name: "Klass Wave", genre: "Electronic", city: "", image: "", bio: "",
    profile: "https://soundcloud.com/klass-wave", track: "https://soundcloud.com/klass-wave" },
  { name: "Kenok",      genre: "Electronic", city: "", image: "", bio: "",
    profile: "https://soundcloud.com/kenokmusic", track: "https://soundcloud.com/kenokmusic" },
  { name: "Owl Vera",   genre: "Electronic", city: "", image: "", bio: "",
    profile: "https://soundcloud.com/owlvera", track: "https://soundcloud.com/owlvera" }
];

// La portada de cada lanzamiento se toma de SoundCloud automáticamente.
const RELEASES = [
  { code: "SBF-005", title: "Lost in Melody",  artist: "Klass Wave",                year: 2026, track: "https://soundcloud.com/klass-wave/lost-in-melody" },
  { code: "SBF-004", title: "IDMUSOWL",        artist: "Owl Vera",                  year: 2026, track: "https://soundcloud.com/owlvera/idmusowl" },
  { code: "SBF-003", title: "Binary",          artist: "Kenok & Owl Vera",          year: 2026, track: "https://soundcloud.com/kenokmusic/kenok-owl-vera-binary" },
  { code: "SBF-002", title: "Your Love",       artist: "Kenok & Owl Vera",          year: 2026, track: "https://soundcloud.com/kenokmusic/kenok-owl-vera-your-love" },
  { code: "SBF-001", title: "Shedlee",         artist: "Shedlee, Kenok & Owl Vera", year: 2026, track: "https://soundcloud.com/kenokmusic/shedlee-kenok-owl-vera" }
];

/* =========================================================
   Utilidades
   ========================================================= */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const grid = $('#artists-grid');
const filtersBox = $('#filters');
const releasesBox = $('#releases-list');
const player = $('#player');
const frame = $('#player-frame');
const playerTitle = $('#player-title');

/* =========================================================
   Visualizador de espectro
   NOTA: SoundCloud se reproduce dentro de un iframe de otro dominio, y el
   navegador no deja analizar su audio real. Este espectro es una animación
   que se activa y se detiene según el estado real del reproductor
   (play / pausa), con un pulso tipo bombo a ~124 BPM.
   ========================================================= */
class Visualizer {
  constructor(canvas, { bars = 48, gap = 3, mirror = false, alpha = 1 } = {}) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.bars = bars; this.gap = gap; this.mirror = mirror; this.alpha = alpha;
    this.values = new Array(bars).fill(0);
    this.energy = 0; this.target = 0; this.visible = true;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.c.getBoundingClientRect();
    this.w = r.width; this.h = r.height;
    this.c.width = Math.max(1, Math.round(r.width * dpr));
    this.c.height = Math.max(1, Math.round(r.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setPlaying(on) { this.target = on ? 1 : 0; }
  frame(t) {
    this.energy += (this.target - this.energy) * 0.06;
    const { ctx, w, h, bars } = this;
    ctx.clearRect(0, 0, w, h);
    if (!w || !h) return;
    const bw = (w - this.gap * (bars - 1)) / bars;
    const kick = Math.exp(-((t % 484) / 484) * 5);        // pulso de bombo
    ctx.fillStyle = `rgba(255,255,255,${this.alpha})`;
    for (let i = 0; i < bars; i++) {
      const f = i / (bars - 1);
      const shape = 0.25 + 0.75 * Math.pow(1 - f, 0.9);    // graves más altos
      const n1 = 0.5 + 0.5 * Math.sin(t * 0.004 * (1 + f * 2) + i * 1.7);
      const n2 = 0.5 + 0.5 * Math.sin(t * 0.009 + i * 0.93);
      const live = shape * (0.25 + 0.4 * n1 + 0.2 * n2) + (1 - f) * 0.45 * kick * shape;
      const idle = 0.04 + 0.03 * Math.sin(t * 0.0015 + i * 0.5);
      const goal = reducedMotion ? idle : idle + this.energy * Math.min(live, 1);
      this.values[i] += (goal - this.values[i]) * 0.3;
      const v = Math.max(0.02, Math.min(this.values[i], 1));
      const bh = v * h;
      const x = i * (bw + this.gap);
      const y = this.mirror ? (h - bh) / 2 : h - bh;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, bw, bh, Math.min(bw / 2, 4)); else ctx.rect(x, y, bw, bh);
      ctx.fill();
    }
  }
}

const heroViz = new Visualizer($('#hero-viz'), { bars: 72, gap: 4, alpha: .9 });
const playerViz = new Visualizer($('#player-viz'), { bars: 20, gap: 2, mirror: true, alpha: 1 });
const vizs = [heroViz, playerViz];
new IntersectionObserver(([e]) => { heroViz.visible = e.isIntersecting; }, { threshold: 0 }).observe($('#inicio'));
(function loop(t) { vizs.forEach(v => v.visible && v.frame(t)); requestAnimationFrame(loop); })(0);

/* =========================================================
   Reproductor SoundCloud (Widget API)
   ========================================================= */
let widget = null;
let currentKey = null;
let isPlaying = false;

function scOptions() {
  return { auto_play: true, color: '#ffffff', hide_related: true, show_comments: false,
           show_user: true, show_reposts: false, show_teaser: false, visual: false };
}

function setPlaying(on) {
  isPlaying = on;
  vizs.forEach(v => v.setPlaying(on));
  markCurrent();
}

function markCurrent() {
  document.querySelectorAll('[data-key]').forEach(el => {
    const cur = el.dataset.key === currentKey;
    el.classList.toggle('is-current', cur);
    el.classList.toggle('is-playing', cur && isPlaying);
  });
}

function bindWidget() {
  if (!window.SC || !SC.Widget) return;
  widget = SC.Widget(frame);
  const E = SC.Widget.Events;
  widget.bind(E.PLAY, () => setPlaying(true));
  widget.bind(E.PAUSE, () => setPlaying(false));
  widget.bind(E.FINISH, () => setPlaying(false));
}

function playTrack(key, url, title) {
  currentKey = key;
  playerTitle.textContent = title;
  player.classList.remove('d-none');
  document.body.classList.add('player-open');
  if (widget) {
    widget.load(url, scOptions());
  } else {
    frame.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(url) + '&' + new URLSearchParams(scOptions()).toString();
    bindWidget();
  }
  if (!(window.SC && SC.Widget)) setPlaying(true);   // sin Widget API: asumimos que suena
  markCurrent();
}

function closePlayer() {
  try { if (widget) widget.pause(); } catch (e) { /* nada */ }
  widget = null;
  frame.src = 'about:blank';
  player.classList.add('d-none');
  document.body.classList.remove('player-open');
  currentKey = null;
  setPlaying(false);
}
$('#player-close').addEventListener('click', closePlayer);

/* =========================================================
   Fotos y portadas desde SoundCloud (oEmbed, se pide desde el navegador)
   ========================================================= */
const thumbCache = new Map();
function getThumb(url) {
  if (!thumbCache.has(url)) {
    thumbCache.set(url,
      fetch('https://soundcloud.com/oembed?format=json&url=' + encodeURIComponent(url))
        .then(r => (r.ok ? r.json() : null))
        .then(j => (j && j.thumbnail_url) ? j.thumbnail_url : null)
        .catch(() => null));
  }
  return thumbCache.get(url);
}
function applyImage(box, src, alt) {
  if (!box || !src) return;
  const big = src.replace('-large.', '-t500x500.');
  const img = new Image();
  img.alt = alt; img.decoding = 'async';
  img.onload = () => box.prepend(img);
  img.onerror = () => { if (img.src !== src) img.src = src; };
  img.src = big;
}

/* =========================================================
   Tarjetas de artistas
   ========================================================= */
const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

function artistCard(a, i) {
  const initials = a.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return `
    <div class="col-6 col-md-4 col-lg-3 artist-col reveal" data-genre="${esc(a.genre)}" data-key="artist-${i}">
      <article class="artist-card">
        <div class="artist-img">
          <div class="artist-placeholder" aria-hidden="true">${esc(initials)}</div>
          <span class="genre-tag mono">${esc(a.genre)}</span>
          <button class="play-fab play-btn" data-index="${i}" aria-label="Escuchar a ${esc(a.name)}">${PLAY_ICON}</button>
        </div>
        <div class="artist-body">
          <div class="d-flex align-items-center justify-content-between gap-2">
            <h3 class="artist-name">${esc(a.name)}</h3>
            <span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>
          </div>
          ${a.city ? `<div class="artist-meta mono">${esc(a.city)}</div>` : ''}
          ${a.bio ? `<p class="artist-bio">${esc(a.bio)}</p>` : ''}
          <div class="artist-actions">
            <button class="btn btn-light btn-sm play-btn" data-index="${i}">▶ Escuchar</button>
            <a class="btn btn-outline-light btn-sm" href="${esc(a.profile)}" target="_blank" rel="noopener">SoundCloud ↗</a>
          </div>
        </div>
      </article>
    </div>`;
}
grid.innerHTML = ARTISTS.map(artistCard).join('');
grid.addEventListener('click', e => {
  const btn = e.target.closest('.play-btn');
  if (!btn) return;
  const i = +btn.dataset.index;
  playTrack('artist-' + i, ARTISTS[i].track, ARTISTS[i].name);
});
ARTISTS.forEach((a, i) => {
  const box = $(`[data-key="artist-${i}"] .artist-img`);
  if (a.image) applyImage(box, a.image, 'Foto de ' + a.name);
  else getThumb(a.profile).then(src => applyImage(box, src, 'Foto de ' + a.name));
});

/* --- Filtros por género (se ocultan si todos comparten género) --- */
const genres = ['Todos', ...new Set(ARTISTS.map(a => a.genre))];
if (genres.length <= 2) filtersBox.classList.add('d-none');
filtersBox.innerHTML = genres.map((g, i) =>
  `<button type="button" class="filter-btn${i === 0 ? ' active' : ''}" data-genre="${esc(g)}">${esc(g)}</button>`).join('');
filtersBox.addEventListener('click', e => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;
  filtersBox.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const g = btn.dataset.genre;
  grid.querySelectorAll('.artist-col').forEach(col => {
    col.classList.toggle('d-none', g !== 'Todos' && col.dataset.genre !== g);
  });
});

/* =========================================================
   Lanzamientos
   ========================================================= */
releasesBox.innerHTML = RELEASES.map((r, i) => `
  <div class="release reveal" data-key="release-${i}">
    <div class="release-cover"><svg class="cover-fallback" aria-hidden="true"><use href="#isotype"/></svg></div>
    <div>
      <h3 class="release-title">${esc(r.title)} <span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></h3>
      <div class="release-artist mono">${esc(r.code)} · ${esc(r.artist)}</div>
    </div>
    <span class="release-year mono">${esc(r.year)}</span>
    <button class="btn btn-outline-light btn-sm release-play" data-index="${i}">▶ Play</button>
  </div>`).join('');
releasesBox.addEventListener('click', e => {
  const btn = e.target.closest('.release-play');
  if (!btn) return;
  const i = +btn.dataset.index, r = RELEASES[i];
  playTrack('release-' + i, r.track, `${r.artist} — ${r.title}`);
});
RELEASES.forEach((r, i) => {
  const box = $(`[data-key="release-${i}"] .release-cover`);
  getThumb(r.track).then(src => applyImage(box, src, 'Portada de ' + r.title));
});

/* =========================================================
   Estadísticas, animaciones y formulario
   ========================================================= */
$('#stat-artists').dataset.count = ARTISTS.length;
$('#stat-releases').dataset.count = RELEASES.length;

const io = new IntersectionObserver(entries => {
  entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('visible'); io.unobserve(en.target); } });
}, { threshold: .12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

const counterObs = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    const el = en.target, end = +el.dataset.count, dur = 1000, t0 = performance.now();
    (function tick(t) {
      const p = Math.min((t - t0) / dur, 1);
      el.textContent = Math.round(end * p);
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
    counterObs.unobserve(el);
  });
}, { threshold: .6 });
document.querySelectorAll('.stat-num').forEach(el => counterObs.observe(el));

const nav = $('#nav');
const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 20);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

const form = $('#contact-form');
form.addEventListener('submit', e => {
  e.preventDefault();
  if (!form.checkValidity()) { form.classList.add('was-validated'); return; }
  // Aquí puedes conectar Formspree, Netlify Forms, EmailJS, etc.
  $('#form-ok').classList.remove('d-none');
  form.reset();
  form.classList.remove('was-validated');
});

$('#year').textContent = new Date().getFullYear();
