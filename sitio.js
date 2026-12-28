{
const $ = id => document.getElementById(id);
const { contacto = {}, videos = [] } = window.CONTENIDO || {};
const local = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FORMATOS = { horizontal: 16 / 9, vertical: 9 / 16, cuadrado: 1, retrato: 3 / 4, cine: 21 / 9, clasico: 4 / 3 };
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
};

const icono = nombre => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const uso = document.createElementNS(svg.namespaceURI, 'use');
  uso.setAttribute('href', '#' + nombre);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(uso);
  return svg;
};

const menu = $('menu');
const toggle = document.querySelector('.hamburguesa');
function menuAbierto(abierto) {
  menu.classList.toggle('abierto', abierto);
  toggle.setAttribute('aria-expanded', abierto);
}
toggle.onclick = () => {
  menuAbierto(!menu.classList.contains('abierto'));
  if (menu.classList.contains('abierto')) menu.firstElementChild.focus();
};
document.addEventListener('click', e => {
  if (!toggle.contains(e.target)) menuAbierto(false);
});
document.addEventListener('focusin', e => {
  if (!e.target.closest('header')) menuAbierto(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('abierto')) {
    menuAbierto(false);
    toggle.focus();
  }
});

/* Serie de formas 3D. El cambio de pieza es manual. */
const formas = [
  ['nudo', 'Nudo de cromo líquido con reflejos naranja'],
  ['bucle', 'Bucle de cromo en forma de infinito'],
  ['orbita', 'Anillo de metal ondulado con cinco lóbulos']
];
const escultura = $('escultura');
let indice = 0;
function cambiar(sentido) {
  indice = (indice + sentido + formas.length) % formas.length;
  const [archivo, alt] = formas[indice];
  const img = el('img', { src: 'assets/' + archivo + '.webp', alt, draggable: false });
  img.onload = () => {
    if (archivo !== formas[indice][0]) return;
    escultura.querySelector('img').replaceWith(img);
    escultura.dispatchEvent(new CustomEvent('pieza', { detail: { indice, sentido } }));
    $('numero').textContent = String(indice + 1).padStart(2, '0');
  };
}
$('anterior').onclick = () => cambiar(-1);
$('siguiente').onclick = () => cambiar(1);
let inicio;
escultura.onpointerdown = e => {
  inicio = e.clientX;
  escultura.setPointerCapture(e.pointerId);
};
escultura.onpointerup = e => {
  if (Math.abs(e.clientX - inicio) > 40) cambiar(e.clientX < inicio ? 1 : -1);
};

const paso = $('paso');
function revelar() {
  paso.parentElement.style.setProperty('--corte', paso.value + '%');
  paso.setAttribute('aria-valuetext', paso.value + '% de textura granulada');
}
paso.addEventListener('input', revelar);
revelar();

/* ---------- Trabajos ---------- */
function enlace(url) {
  let u;
  try { u = new URL(url); } catch { return {}; }
  if (!/^https?:$/.test(u.protocol)) return {};
  const host = u.hostname.replace(/^(www|m)\./, '');
  let id;
  if (host === 'youtu.be') id = u.pathname.slice(1);
  else if (host === 'youtube.com') id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/) || [])[1];
  if (id && /^[\w-]{6,}$/.test(id)) return {
    embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
    tapa: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  };
  const vm = (host === 'vimeo.com' || host === 'player.vimeo.com') && u.pathname.match(/\/(\d+)(?:\/(\w+))?/);
  if (vm) return { embed: `https://player.vimeo.com/video/${vm[1]}?autoplay=1${vm[2] ? '&h=' + vm[2] : ''}` };
  return { externo: u.href };
}

// La pieza de identidad es parte del sitio. Los videos se administran desde el panel.
const identidad = { titulo: 'Savarella Studio', categoria: 'Identidad', descripcion: 'Identidad del estudio. El símbolo parte de la S de Savarella, dividida en dos trazos que sugieren movimiento.' };
const categoriaMotion = 'Motion Graphics';
let lista, enVisor;
function tarjeta(v) {
  if (v === identidad) {
    const obra = $('identidad').content.firstElementChild.cloneNode(true);
    obra.onclick = () => abrir(v);
    return obra;
  }
  const link = v.url ? enlace(v.url) : {};
  const tapa = el('span', { className: 'tapa' });
  const imagen = v.tapa || link.tapa;
  const respaldo = () => tapa.prepend(el('img', { alt: '', src: 'assets/orbita.webp', loading: 'lazy' }));
  if (imagen) {
    const m = el('img', { src: imagen, alt: '', loading: 'lazy' });
    m.onerror = () => { m.remove(); respaldo(); };
    tapa.append(m);
  } else respaldo();
  const icon = icono(link.externo ? 'flecha' : 'play');
  if (link.externo) icon.classList.add('diagonal');
  const boton = el('span', { className: 'circulo' }, icon);
  tapa.append(boton);
  const n = el(link.externo ? 'a' : 'button', { className: 'obra' }, tapa,
    el('span', { className: 'titulo', textContent: v.titulo || 'Video sin título' }),
    el('small', { textContent: v.categoria || 'Video con IA' }));
  if (link.externo) {
    n.href = link.externo;
    n.target = '_blank';
    n.rel = 'noopener';
  } else n.onclick = () => abrir(v, link);
  if (v.archivo && !quieto && matchMedia('(hover: hover)').matches && !navigator.connection?.saveData) {
    let previa, timer;
    function parar() {
      clearTimeout(timer);
      if (!previa) return;
      previa.onplaying = null;
      previa.pause();
      previa.remove();
      previa = null;
    }
    n.addEventListener('pointerenter', () => {
      timer = setTimeout(() => {
        if (!n.isConnected) return;
        previa = el('video', { src: v.archivo, muted: true, loop: true, playsInline: true });
        previa.onplaying = () => { if (previa) tapa.append(previa); };
        previa.play().catch(() => {});
      }, 300);
    });
    n.addEventListener('pointerleave', parar);
    n.addEventListener('click', parar);
  }
  return n;
}
function mostrar(cat) {
  const seleccion = lista.filter(v => !cat || v.categoria === cat);
  $('grilla').querySelectorAll('video').forEach(v => v.pause());
  $('grilla').replaceChildren(...seleccion.map(tarjeta));
  $('cantidad').textContent = '(' + String(seleccion.length).padStart(2, '0') + ')';
  for (const b of $('filtros').children) b.setAttribute('aria-pressed', b.value === cat);
}
function actualizarVideos(videos) {
  const obras = videos.map(v => v.categoria?.trim().toLowerCase() === 'motion graphics'
    ? { ...v, categoria: categoriaMotion } : v);
  lista = [identidad, ...obras];
  const motion = obras.filter(v => v.categoria === categoriaMotion);
  $('enlace-motion').hidden = $('motion-graphics').hidden = !motion.length;
  $('piezas-motion').querySelectorAll('video').forEach(v => v.pause());
  $('piezas-motion').replaceChildren(...motion.map(v => {
    const pieza = tarjeta(v);
    pieza.setAttribute('aria-label', (pieza.href ? 'Abrir ' : 'Reproducir ') + v.titulo);
    pieza.querySelector('small').remove();
    pieza.append(pieza.querySelector('.circulo'));
    return pieza;
  }));
  const activo = $('filtros').querySelector('[aria-pressed=true]')?.value;
  const cats = [...new Set(lista.map(v => v.categoria).filter(Boolean))];
  const opciones = cats.length > 1 ? ['', ...cats] : [];
  $('filtros').replaceChildren(...opciones.map(c => {
    const b = el('button', { value: c, textContent: c || 'Todos' });
    b.onclick = () => mostrar(c);
    return b;
  }));
  mostrar(opciones.includes(activo) ? activo : '');
  const destacado = videos.find(v => v.destacado && v.archivo);
  $('reel').hidden = !destacado;
  $('reel').onclick = destacado ? () => abrir(destacado) : null;
  if (enVisor && enVisor !== identidad && $('visor').open) {
    const v = videos.find(item => (item.archivo || item.url) === (enVisor.archivo || enVisor.url));
    if (v) {
      $('vtitulo').textContent = v.titulo || 'Sin título';
      $('vtexto').textContent = v.descripcion || '';
      $('marco').firstElementChild.style.setProperty('--r', FORMATOS[v.formato] || FORMATOS.horizontal);
    }
  }
}

function abrir(v, link = {}) {
  enVisor = v;
  const visor = $('visor');
  const r = FORMATOS[v.formato] || FORMATOS.horizontal;
  let m;
  if (v === identidad) {
    m = $('identidad').content.querySelector('.afiche').cloneNode(true);
    m.querySelector('.circulo').remove();
    m.removeAttribute('aria-hidden');
    visor.style.setProperty('--w', 'min(580px, 60dvh)');
  } else {
    m = v.archivo
      ? el('video', { src: v.archivo, controls: true, autoplay: true, playsInline: true, poster: v.tapa || '' })
      : el('iframe', { src: link.embed, title: v.titulo || 'Video', allow: 'autoplay; fullscreen; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' });
    m.style.setProperty('--r', r);
    visor.style.setProperty('--w', r < 1 ? 'min(480px, 56dvh)' : '1000px');
  }
  $('marco').replaceChildren(m);
  $('vtitulo').textContent = v.titulo || 'Sin título';
  $('vtexto').textContent = v.descripcion || '';
  visor.showModal();
  visor.scrollTop = 0;
}
$('cerrar').onclick = () => $('visor').close();
$('visor').addEventListener('close', () => $('marco').replaceChildren());
$('visor').addEventListener('click', e => { if (e.target === $('visor')) $('visor').close(); });

/* ---------- Contacto ---------- */
const usuario = s => encodeURIComponent(s.trim().replace(/^.*\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, ''));
const redes = [
  ['email', 'Escribime por mail', s => 'mailto:' + s.trim()],
  ['whatsapp', 'WhatsApp', s => 'https://wa.me/' + s.replace(/\D/g, '')],
  ['instagram', 'Instagram', s => 'https://www.instagram.com/' + usuario(s)],
  ['tiktok', 'TikTok', s => 'https://www.tiktok.com/@' + usuario(s)],
  ['youtube', 'YouTube', s => 'https://www.youtube.com/@' + usuario(s)],
];
function actualizarContacto(contacto) {
  const vias = redes.filter(([k]) => contacto[k]?.trim());
  $('vias').replaceChildren(...vias.map(([k, texto, href]) => {
    const flecha = icono('flecha');
    flecha.classList.add('diagonal');
    return el('a', { className: 'boton', href: href(contacto[k]), textContent: texto }, flecha);
  }));
  if (!vias.length) $('vias').textContent = local ? 'Cargá tu mail, WhatsApp y redes en el panel para que aparezcan acá.' : 'Muy pronto, los datos de contacto.';
}
/* ---------- Paquetes ---------- */
// Los videos se cargan recién cuando el panel está por verse.
if (!quieto && !navigator.connection?.saveData) {
  const observador = new IntersectionObserver(entradas => {
    for (const { target: v, isIntersecting } of entradas) {
      if (!isIntersecting) { v.pause(); continue; }
      if (!v.src) v.src = v.dataset.src;
      v.play().catch(() => {});
    }
  }, { rootMargin: '150px' });
  document.querySelectorAll('.escena video').forEach(v => observador.observe(v));
}

/* ---------- Pagos ---------- */
// Un botón aparece solo si pagos.js tiene un link válido de Mercado Pago.
function linkDePago(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /(^|\.)(mpago\.(la|ar)|mercadopago\.com\.ar)$/.test(u.hostname) ? u.href : '';
  } catch { return ''; }
}
let hayPagos = false;
for (const boton of document.querySelectorAll('[data-pago]')) {
  const href = linkDePago(window.PAGOS?.[boton.dataset.pago]);
  if (!href) continue;
  boton.href = href;
  boton.hidden = false;
  hayPagos = true;
}
$('nota-pago').hidden = $('arrepentimiento').hidden = !hayPagos;
actualizarVideos(videos);
actualizarContacto(contacto);
if (local && location.protocol !== 'file:' && 'BroadcastChannel' in window) {
  const canal = new BroadcastChannel('savarella-preview');
  canal.onmessage = ({data}) => {
    actualizarVideos(data.videos);
    actualizarContacto(data.contacto);
  };
}
$('anio').textContent = new Date().getFullYear();
}


