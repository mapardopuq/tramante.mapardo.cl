'use strict';
const $ = s => document.querySelector(s);

/* Comparador de la foto: arrastrar o usar las flechas del teclado */
const caja = $('.comparar'), rango = caja.querySelector('input');
const mover = v => caja.style.setProperty('--c', v + '%');
rango.addEventListener('input', () => { tocado = true; mover(rango.value); });
let tocado = false;
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  new IntersectionObserver((e, o) => {
    if (!e[0].isIntersecting) return;
    o.disconnect();
    const inicio = performance.now();
    requestAnimationFrame(function paso(t) {
      if (tocado) return;
      const x = Math.min(1, Math.max(0, (t - inicio) / 1800)), v = 95 - 45 * (1 - (1 - x) ** 3);
      rango.value = v; mover(v);
      if (x < 1) requestAnimationFrame(paso);
    });
  }, { threshold: .5 }).observe(caja);
}

/* Negativos a positivo */
const revelar = $('#revelar');
revelar.hidden = false;
revelar.addEventListener('click', () => {
  const si = $('.tira').classList.toggle('positivo'), t = revelar.textContent;
  revelar.setAttribute('aria-pressed', si);
  revelar.textContent = revelar.dataset.otro; revelar.dataset.otro = t;
});

/* Gatos animados: video transparente; donde no se puede (Safari), imagen animada; si algo falla, queda el dibujo */
const gatos = [...document.querySelectorAll('.vivo')], pausa = $('.pausa');
let quietos = false;
const sinFondo = v => {
  const l = document.createElement('canvas'); l.width = l.height = 8;
  const x = l.getContext('2d'); x.drawImage(v, 0, 0, 8, 8, 0, 0, 8, 8);
  return x.getImageData(0, 0, 1, 1).data[3] < 40;
};
const animar = g => {
  const base = g.querySelector('img').src.replace(/img\/[^/]*$/, 'video/' + g.dataset.vivo);
  const conImagen = () => {
    g.querySelector('.mueve')?.remove();
    const i = new Image(); i.className = 'mueve'; i.alt = ''; i.src = base + '.webp';
    g.imagen = i; g.append(i);
    i.decode().then(() => g.classList.toggle('anda', !quietos), () => i.remove());
  };
  const v = document.createElement('video');
  v.className = 'mueve'; v.muted = v.loop = v.playsInline = true; v.setAttribute('aria-hidden', 'true');
  v.addEventListener('error', conImagen, { once: true });
  v.addEventListener('playing', () => requestAnimationFrame(() => { sinFondo(v) ? g.classList.add('anda') : conImagen(); }), { once: true });
  v.src = base + '.webm'; g.append(v); g.video = v;
};
const marcha = g => {
  if (g.imagen) g.classList.toggle('anda', !quietos);
  else if (g.video) g.visible && !quietos ? g.video.play().catch(() => {}) : g.video.pause();
};
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) addEventListener('load', () => {
  pausa.hidden = false;
  pausa.addEventListener('click', () => {
    quietos = pausa.classList.toggle('quieta');
    const t = pausa.getAttribute('aria-label'); pausa.setAttribute('aria-label', pausa.dataset.otro); pausa.dataset.otro = t;
    gatos.forEach(marcha);
  });
  const ojo = new IntersectionObserver(e => e.forEach(({ target: g, isIntersecting: s }) => {
    g.visible = s;
    if (s && !g.video && !quietos) animar(g);
    marcha(g);
  }), { rootMargin: '80px' });
  gatos.forEach(g => ojo.observe(g));
});

/* Formulario */
const form = $('#formulario'), aviso = form.querySelector('.aviso'), boton = form.querySelector('button');
$('[data-tema]').addEventListener('click', e => { form.elements.Tema[e.currentTarget.dataset.tema].checked = true; });
form.noValidate = true;
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (boton.disabled) return;
  const di = t => { aviso.textContent = t; aviso.hidden = false; };
  aviso.hidden = true;
  const campos = [form.elements.Nombre, form.elements.email, form.elements.Mensaje];
  campos.forEach(c => c.setAttribute('aria-invalid', !c.checkValidity() || !c.value.trim()));
  const malo = campos.find(c => c.getAttribute('aria-invalid') === 'true');
  if (malo) { di(form.dataset.falta); malo.focus(); return; }
  if (form.elements._honey.value) return;
  const texto = boton.textContent;
  boton.disabled = true; boton.textContent = form.dataset.enviando;
  try {
    const datos = Object.fromEntries(new FormData(form));
    datos._captcha = 'false'; datos.Idioma = document.documentElement.lang;
    const r = await fetch(form.action.replace('.co/', '.co/ajax/'), {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(datos)
    });
    const j = await r.json();
    if (!r.ok || String(j.success) !== 'true') throw 0;
    form.hidden = true;
    const listo = $('.listo'); listo.hidden = false; listo.focus();
  } catch {
    di(form.dataset.mal); boton.disabled = false; boton.textContent = texto;
  }
});
