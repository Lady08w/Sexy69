'use strict';

/* =========================================================
   CONFIGURACIÓN — lo único que hay que editar
   ========================================================= */
const CONFIG = {
  // Link del Google Sheet (compartido como "Cualquier persona con el enlace — Lector").
  // Si se deja vacío, el catálogo muestra los productos de ejemplo de abajo.
  SHEET_CSV_URL: 'https://docs.google.com/spreadsheets/d/1jose9qHa70pIoNm6XaquLe55TvjmkFRaJiThd5yqwSo/edit?usp=sharing',

  // WhatsApp con indicativo, solo números (57 = Colombia)
  WHATSAPP_NUMBER: '573000000000',
  WHATSAPP_MESSAGE: 'Hola Sexy69, vengo del catálogo y quiero más información.',

};

/* Productos de ejemplo (mismo formato que el Sheet) */
const DEMO_CSV = `categoria,nombre,precio,precio_tachado,descripcion,imagen_url
Juguetes,Vibrador bala recargable,89000,110000,"Compacto y silencioso, 10 modos de vibración.
Carga USB, resistente al agua.",
Juguetes,Anillo vibrador,45000,,"Silicona suave, talla única. Incluye batería.",
Juguetes,Masajeador de succión,169000,199000,"Tecnología de ondas de presión, 7 intensidades, recargable.",
Juguetes,Kit de bolas kegel,62000,,"Set de 3 pesos, silicona médica.",
Lencería,Body de encaje negro,75000,95000,"Encaje elástico, espalda descubierta. Tallas S, M y L.",
Lencería,Babydoll rojo con tanga,68000,,"Tela transparente con tiras ajustables. Talla única.",
Lencería,Conjunto de liguero,82000,,"Brasier, liguero y tanga. Tallas S y M.",
Lubricantes,Lubricante a base de agua 120 ml,32000,,"Textura sedosa, sin olor, compatible con juguetes y preservativos.",
Lubricantes,Gel efecto calor 60 ml,28000,35000,"Sensación cálida al contacto, sabor fresa.",
Lubricantes,Aceite de masaje 150 ml,39000,,"Aroma a vainilla, no mancha.",`;

/* =========================================================
   Utilidades
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function el(tag, attrs = {}, children = []) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c) n.append(c);
  return n;
}

const money = (n) => '$' + Math.round(n).toLocaleString('es-CO');
const toNumber = (v) => {
  const d = String(v || '').replace(/[^\d]/g, '');
  return d ? parseInt(d, 10) : null;
};

const waLink = (msg) =>
  `https://wa.me/${CONFIG.WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;

/* Parser de CSV propio: comillas, comas y saltos de línea dentro de celdas */
function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  text = String(text).replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function rowsToProducts(rows) {
  if (!rows.length) return [];
  const head = rows[0].map((h) => norm(h).replace(/\s+/g, '_'));
  const idx = (name) => head.indexOf(name);
  const col = {
    categoria: idx('categoria'), nombre: idx('nombre'), precio: idx('precio'),
    tachado: idx('precio_tachado'), descripcion: idx('descripcion'), imagen: idx('imagen_url'),
  };
  const get = (r, i) => (i >= 0 && r[i] !== undefined ? r[i].trim() : '');
  return rows.slice(1).map((r) => ({
    categoria: get(r, col.categoria),
    nombre: get(r, col.nombre).slice(0, 120),
    precio: toNumber(get(r, col.precio)),
    tachado: toNumber(get(r, col.tachado)),
    descripcion: get(r, col.descripcion).slice(0, 1500),
    imagen: get(r, col.imagen),
  })).filter((p) => p.nombre);
}

/* Extrae el ID de archivo de un link de Google Drive */
function driveId(url) {
  const m = String(url).match(/\/d\/([a-zA-Z0-9_-]{10,})/) || String(url).match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  return m ? m[1] : null;
}

function imageSrc(raw, width) {
  const u = String(raw || '').trim();
  if (!u) return null;
  const id = /google\.com/.test(u) ? driveId(u) : null;
  if (id) return `https://drive.google.com/thumbnail?id=${id}&sz=w${width}`;
  try {
    const parsed = new URL(u);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch { return null; }
}

/* Imagen de reemplazo cuando no hay foto o no carga */
function placeholder(label) {
  const t = String(label || 'Sexy69').replace(/[<>&"']/g, '').slice(0, 20).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#0d0d0d"/><rect x="60" y="60" width="280" height="280" rx="40" fill="none" stroke="#FF2D3D" stroke-width="3" opacity=".8"/><text x="200" y="215" font-family="Arial,sans-serif" font-size="30" font-weight="700" letter-spacing="3" fill="#FF2D3D" text-anchor="middle">${t}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function setImg(img, raw, width, label) {
  const src = imageSrc(raw, width);
  img.addEventListener('error', () => { img.src = placeholder(label); }, { once: true });
  img.src = src || placeholder(label);
}

function discount(p) {
  if (!p.tachado || !p.precio || p.tachado <= p.precio) return 0;
  return Math.round(((p.tachado - p.precio) / p.tachado) * 100);
}

/* Convierte el link del Sheet en URL de CSV. Solo acepta docs.google.com */
function csvUrl(raw) {
  const u = String(raw || '').trim();
  if (!u) return '';
  let url;
  try { url = new URL(u); } catch { return ''; }
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com') return '';
  if (/\/pub(html)?$/.test(url.pathname)) {
    url.pathname = url.pathname.replace(/pubhtml$/, 'pub');
    url.searchParams.set('output', 'csv');
    return url.href;
  }
  const m = url.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (m) {
    const gid = (u.match(/[#&?]gid=(\d+)/) || [])[1] || '0';
    return `https://docs.google.com/spreadsheets/d/${m[1]}/gviz/tq?tqx=out:csv&gid=${gid}`;
  }
  return '';
}

/* =========================================================
   Render del catálogo
   ========================================================= */
function card(p) {
  const off = discount(p);
  const img = el('img', { alt: p.nombre, loading: 'lazy', decoding: 'async', width: '400', height: '400' });
  setImg(img, p.imagen, 600, p.categoria || p.nombre);

  const btn = el('button', { class: 'card', type: 'button', 'aria-label': `Ver ${p.nombre}` }, [
    el('div', { class: 'card-img' }, [
      img,
      p.categoria ? el('span', { class: 'tag', text: p.categoria }) : null,
      off ? el('span', { class: 'badge', text: `-${off}%` }) : null,
    ]),
    el('div', { class: 'card-body' }, [
      el('h3', { class: 'card-name', text: p.nombre }),
      el('div', { class: 'prices' }, [
        off ? el('span', { class: 'old', text: money(p.tachado) }) : null,
        el('span', { class: 'now', text: p.precio ? money(p.precio) : 'Consultar' }),
      ]),
    ]),
  ]);
  btn.dataset.search = norm(`${p.nombre} ${p.descripcion} ${p.categoria}`);
  btn.addEventListener('click', () => openModal(p, btn));
  return btn;
}

function render(products) {
  const sections = $$('.cat-section');
  const byCat = new Map(sections.map((s) => [norm(s.dataset.cat), []]));
  const orphans = [];
  for (const p of products) {
    const list = byCat.get(norm(p.categoria));
    (list || orphans).push(p);
  }

  // Productos con categoría que no está en el encabezado: sección "Otros"
  if (orphans.length) {
    const s = el('section', { class: 'cat-section', id: 'otros', 'data-cat': 'Otros' }, [
      el('div', { class: 'section-head' }, [el('h2', { text: 'Otros' }), el('span', { class: 'count' })]),
      el('div', { class: 'grid' }),
    ]);
    $('#emptySearch').before(s);
    sections.push(s);
    byCat.set('otros', orphans);
  }

  for (const s of sections) {
    const list = byCat.get(norm(s.dataset.cat)) || [];
    const grid = $('.grid', s);
    grid.replaceChildren(...list.map(card));
    $('.count', s).textContent = list.length ? `${list.length} producto${list.length > 1 ? 's' : ''}` : '';
    s.hidden = !list.length;
  }
}

function skeletons() {
  for (const g of $$('.cat-section .grid')) {
    g.replaceChildren(...Array.from({ length: 4 }, () => el('div', { class: 'skeleton', 'aria-hidden': 'true' })));
  }
}

async function loadProducts() {
  const url = csvUrl(CONFIG.SHEET_CSV_URL);
  if (!CONFIG.SHEET_CSV_URL.trim()) return rowsToProducts(parseCSV(DEMO_CSV));
  if (!url) throw new Error('El link del Sheet no es válido (debe ser de docs.google.com).');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (/^\s*</.test(text)) throw new Error('El Sheet no está publicado como CSV.');
    return rowsToProducts(parseCSV(text));
  } finally { clearTimeout(timer); }
}

/* =========================================================
   Modal
   ========================================================= */
let lastFocus = null;
function openModal(p, from) {
  lastFocus = from;
  const off = discount(p);
  const modal = $('#modal');
  const img = $('#mImg');
  img.alt = p.nombre;
  img.removeAttribute('src');
  setImg(img, p.imagen, 1600, p.categoria || p.nombre);
  $('#mCat').textContent = p.categoria || '';
  $('#mCat').hidden = !p.categoria;
  $('#mName').textContent = p.nombre;
  $('#mNow').textContent = p.precio ? money(p.precio) : 'Consultar';
  $('#mOld').textContent = off ? money(p.tachado) : '';
  $('#mOff').textContent = off ? `-${off}%` : '';
  $('#mDesc').textContent = p.descripcion;
  const precio = p.precio ? ` (${money(p.precio)})` : '';
  $('#mWa').href = waLink(`Hola Sexy69, me interesa este producto del catálogo: ${p.nombre}${precio}.`);
  modal.hidden = false;
  document.body.classList.add('locked');
  $('.modal-close', modal).focus();
}

function closeModal() {
  const modal = $('#modal');
  if (modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove('locked');
  if (lastFocus) lastFocus.focus({ preventScroll: true });
}

function modalEvents() {
  const modal = $('#modal');
  modal.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (modal.hidden) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab') {
      const f = $$('button, a[href]', modal).filter((x) => !x.hidden);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
}

/* =========================================================
   Encabezado, búsqueda y navegación
   ========================================================= */
function headerEvents() {
  const bar = $('#topbar');
  const onScroll = () => bar.classList.toggle('solid', window.scrollY > 30);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const pills = $$('.pill');
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      pills.forEach((p) => p.classList.toggle('active', p.dataset.target === en.target.id));
      const active = pills.find((p) => p.dataset.target === en.target.id);
      if (active) active.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('.cat-section').forEach((s) => io.observe(s));
}

function searchEvents() {
  const input = $('#search');
  input.addEventListener('input', () => {
    const q = norm(input.value).slice(0, 60);
    let total = 0;
    for (const s of $$('.cat-section')) {
      const cards = $$('.card', s);
      if (!cards.length) continue;
      let visible = 0;
      for (const c of cards) {
        const show = !q || c.dataset.search.includes(q);
        c.hidden = !show;
        if (show) visible++;
      }
      s.hidden = !visible;
      total += visible;
    }
    $('#emptySearch').hidden = total > 0;
    if (q && total && $('#catalogo').getBoundingClientRect().top > window.innerHeight * 0.5) {
      $('#catalogo').scrollIntoView({ block: 'start' });
    }
  });
}

/* =========================================================
   Inicio
   ========================================================= */
document.addEventListener('DOMContentLoaded', async () => {
  $('#year').textContent = new Date().getFullYear();
  $$('.js-wa').forEach((a) => { a.href = waLink(CONFIG.WHATSAPP_MESSAGE); });
  modalEvents();
  headerEvents();
  searchEvents();
  skeletons();
  try {
    render(await loadProducts());
  } catch (err) {
    console.error('[Catálogo]', err);
    $$('.cat-section').forEach((s) => { s.hidden = true; });
    $('#loadError').hidden = false;
  }
});
