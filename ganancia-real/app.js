(function () {
  'use strict';
  const VERSION = '1.2', FECHA_VERSION = '30-12-2026'; // Subir junto con VERSION de sw.js
  const C = window.Calculo, CLAVE = 'ganancia-real-v1';
  const demo = new URLSearchParams(location.search).has('demo');
  const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const pantalla = document.getElementById('pantalla');
  const TIPOS = { bencina: 'Bencina', mantencion: 'Mantención y repuestos', neumaticos: 'Neumáticos', lavado: 'Lavado', peaje: 'Peajes y estacionamiento', multa: 'Multas', otro: 'Otro gasto' };
  const vacio = () => ({ version: 1, dias: [], gastos: [], ajustes: { listo: false, rendimiento: null, precioLitro: 1610, usoTrabajo: 100, impuesto: 0, fijos: [] }, ultimoRespaldo: null });
  const hoy = () => C.texto(new Date());
  let tipo = 'semana', ref = hoy(), seccion = 'resumen', danado = false;

  /* ---------- Guardado ---------- */
  function valido(d) {
    const dia = x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.fecha) && typeof x.id === 'string' && Number.isFinite(x.monto) && x.monto >= 0;
    return !!d && d.version === 1 && Array.isArray(d.dias) && d.dias.every(dia) && Array.isArray(d.gastos) &&
      d.gastos.every(g => dia(g) && Object.hasOwn(TIPOS, g.tipo)) && !!d.ajustes && Array.isArray(d.ajustes.fijos) &&
      d.ajustes.fijos.every(f => f && Number.isFinite(f.monto));
  }
  function cargar() {
    if (demo) return ejemplo();
    try {
      const t = localStorage.getItem(CLAVE);
      if (!t) return vacio();
      const d = JSON.parse(t);
      if (valido(d)) return d;
    } catch (e) { /* se avisa abajo */ }
    danado = true;
    return vacio();
  }
  function guardar(nuevo) {
    if (!demo) {
      try { localStorage.setItem(CLAVE, JSON.stringify(nuevo)); }
      catch (e) { avisar('No se pudo guardar. Revisa el espacio del teléfono.'); return false; }
    }
    datos = nuevo;
    return true;
  }
  const copia = () => JSON.parse(JSON.stringify(datos));

  function ejemplo() {
    const d = vacio(), h = hoy();
    d.ajustes = { listo: true, rendimiento: 10.5, precioLitro: 1610, usoTrabajo: 80, impuesto: 0, fijos: [{ nombre: 'Seguro', monto: 38000, cada: 'mes' }, { nombre: 'Permiso de circulación', monto: 120000, cada: 'ano' }, { nombre: 'Plan de celular', monto: 15000, cada: 'mes' }] };
    const m = [46200, 58900, 39500, 71400, 64800, 52300], k = [118, 142, 97, 176, 158, 131], v = [13, 17, 11, 20, 18, 15], o = [6, 7.5, 5, 9, 8, 7];
    for (let i = 0; i < 40; i++) if (i % 7 !== 6) { const j = (i * 5 + 2) % 6; d.dias.push({ id: 'd' + i, fecha: C.sumar(h, -i), monto: m[j], km: k[j], viajes: v[j], horas: o[j], rendimiento: 10.5 }); }
    for (let i = 1; i < 40; i += 4) d.gastos.push({ id: 'b' + i, fecha: C.sumar(h, -i), tipo: 'bencina', monto: 80000, precioLitro: 1610 });
    d.gastos.push({ id: 'l', fecha: h, tipo: 'lavado', monto: 8000 }, { id: 'a', fecha: C.sumar(h, -16), tipo: 'mantencion', monto: 62000, nota: 'Cambio de aceite' });
    return d;
  }

  /* ---------- Utilidades de pantalla ---------- */
  function h(etiqueta, props, ...hijos) {
    const e = document.createElement(etiqueta);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    e.append(...hijos.flat().filter(x => x != null && x !== false));
    return e;
  }
  const miles = n => new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0, useGrouping: 'always' }).format(Math.abs(Math.round(n)));
  const pesos = n => (Math.round(n) < 0 ? '−' : '') + '$' + miles(n);
  const decimal = n => n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
  const fechaLinda = (s, o) => new Intl.DateTimeFormat('es-CL', o || { weekday: 'long', day: 'numeric', month: 'long' }).format(C.fecha(s));
  const cuantos = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
  let reloj;
  function avisar(t) {
    const m = document.getElementById('mensaje');
    m.textContent = t; clearTimeout(reloj); reloj = setTimeout(() => { m.textContent = ''; }, 4000);
  }
  const firma = () => h('footer', { class: 'firma' }, h('p', {}, '¿Tienes una idea para tu negocio? La convertimos en una app.'),
    h('a', { href: 'https://tramante.cl/', target: '_blank', rel: 'noopener' }, 'Diseñada por Tramante'), h('p', { class: 'version' }, `Versión ${VERSION} · ${FECHA_VERSION}`));
  function mostrar(...e) {
    pantalla.replaceChildren(...e.flat(2).filter(Boolean));
    if (!pantalla.querySelector('form') || seccion === 'ajustes') pantalla.append(firma());
    document.querySelectorAll('#menu button').forEach(b => b.dataset.ir === seccion ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    window.scrollTo(0, 0);
    pantalla.focus({ preventScroll: true });
  }
  function campo(titulo, nombre, valor, o = {}) {
    const i = h('input', { name: nombre, type: o.type || 'text', inputmode: o.type ? null : (o.modo || 'numeric'), autocomplete: 'off', max: o.max, maxlength: o.type ? null : (o.largo || 12), placeholder: o.ejemplo });
    i.value = valor == null ? '' : valor;
    if (o.plata) i.addEventListener('input', () => { const n = i.value.replace(/\D/g, ''); i.value = n ? miles(Number(n)) : ''; });
    return h('label', { class: o.clase }, h('span', {}, titulo), i, o.ayuda ? h('small', {}, o.ayuda) : null);
  }
  const plata = v => { const n = String(v).replace(/\D/g, ''); return n ? Number(n) : null; };
  function formulario(alEnviar, ...hijos) {
    const error = h('p', { class: 'error', role: 'alert' });
    const f = h('form', { novalidate: true, onsubmit: ev => {
      ev.preventDefault();
      f.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
      const r = alEnviar(f.elements);
      error.textContent = r ? r[1] : '';
      if (r) { const c = f.elements[r[0]]; c.setAttribute('aria-invalid', 'true'); c.focus(); }
    } }, ...hijos);
    f.querySelector('.principal').before(error);
    return f;
  }
  // Un número opcional: vacío está bien, algo ilegible no
  const malo = c => c.value.trim() !== '' && C.numero(c.value) === null;

  /* ---------- Resumen ---------- */
  function verResumen() {
    seccion = 'resumen';
    if (!datos.ajustes.listo) return verBienvenida();
    const p = C.periodo(tipo, ref), r = C.resumen(datos, p.desde, p.hasta, hoy());
    const corto = { day: 'numeric', month: 'short' };
    const titulo = tipo === 'dia' ? (ref === hoy() ? 'Hoy' : fechaLinda(ref)) : tipo === 'mes' ? fechaLinda(p.desde, { month: 'long', year: 'numeric' }) : `${fechaLinda(p.desde, corto)} al ${fechaLinda(p.hasta, corto)}`;
    const partes = [
      ['bencina', 'Bencina usada', r.bencina, r.pagadoBomba ? `Calculada por los kilómetros. En la bomba pagaste ${pesos(r.pagadoBomba)}.` : 'Calculada por los kilómetros que anotaste.'],
      ['otros', 'Otros gastos', r.otros],
      ['fijos', 'Gastos fijos', r.fijos, 'La parte que corresponde a estos días.'],
      ['impuesto', 'Apartado para impuestos', r.impuesto]
    ];
    const hay = r.ingresos > 0 || r.otros > 0 || r.fijos > 0;
    const barra = () => {
      const b = h('div', { class: 'barra', 'aria-hidden': 'true' });
      for (const [c, , v] of [['queda', '', r.ganancia], ...partes]) if (v > 0) { const i = h('i', { class: 'c-' + c }); i.style.flex = String(v / r.ingresos * 100); b.append(i); }
      return b;
    };
    const viejo = !demo && datos.dias.length >= 7 && (!datos.ultimoRespaldo || datos.ultimoRespaldo < C.sumar(hoy(), -14));
    mostrar(
      h('div', { class: 'tramos', role: 'group', 'aria-label': 'Período' }, [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']].map(([t, n]) =>
        h('button', { 'aria-pressed': String(t === tipo), onclick: () => { tipo = t; ref = hoy(); verResumen(); } }, n))),
      h('div', { class: 'fechas' },
        h('button', { 'aria-label': 'Anterior', onclick: () => { ref = C.mover(tipo, ref, -1); verResumen(); } }, '‹'),
        h('strong', {}, titulo),
        h('button', { 'aria-label': 'Siguiente', disabled: p.hasta >= hoy(), onclick: () => { ref = C.mover(tipo, ref, 1); verResumen(); } }, '›')),
      h('section', { class: 'queda' }, h('p', {}, r.ganancia < 0 ? 'Los gastos superan lo que entró' : 'Te queda para ti'),
        h('p', { class: 'monto' + (r.ganancia < 0 ? ' menos' : '') }, pesos(r.ganancia))),
      r.ingresos > 0 && r.ganancia >= 0 ? [barra(), h('p', {}, 'De cada $1.000 que te paga Uber, te quedan ', h('strong', {}, pesos(r.ganancia / r.ingresos * 1000)), '.')] : null,
      r.sinKm ? h('div', { class: 'nota' }, h('p', {}, `Falta anotar kilómetros en ${cuantos(r.sinKm, 'día', 'días')}. Sin ese dato no se descuenta la bencina y la ganancia se ve más alta de lo que es.`)) : null,
      h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: () => verDia() }, 'Anotar día'), h('button', { class: 'segundo', onclick: () => verGasto() }, 'Anotar gasto')),
      hay ? h('ul', { class: 'cuenta' },
        h('li', {}, h('span'), h('span', {}, 'Te pagó Uber'), h('b', {}, pesos(r.ingresos))),
        partes.filter(x => x[2] > 0 || x[0] === 'bencina').map(([c, n, v, s]) => h('li', {}, h('span', { class: 'punto c-' + c }), h('span', {}, n), h('b', {}, v > 0 ? pesos(-v) : '$0'), s ? h('small', {}, s) : null)),
        h('li', { class: 'total' }, h('span'), h('span', {}, 'Te queda'), h('b', {}, pesos(r.ganancia))))
        : h('p', { class: 'suave' }, 'Todavía no hay nada anotado en estas fechas.'),
      r.cantidadDias ? h('dl', { class: 'datos' }, [
        ['Ganas por hora', r.porHora == null ? 'Faltan horas' : pesos(r.porHora)], ['Ganas por kilómetro', r.porKm == null ? 'Faltan km' : pesos(r.porKm)],
        ['Kilómetros', miles(r.km)], ['Viajes', miles(r.viajes)]].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))) : null,
      r.cantidadDias || r.otros || r.pagadoBomba ? [h('p'), h('button', { class: 'segundo', onclick: () => informe(titulo, p, r) }, 'Enviar informe en PDF')] : null,
      viejo ? h('div', { class: 'nota' }, h('p', {}, 'Tus datos están solo en este teléfono. Guarda una copia por si se pierde o se cambia.'), h('button', { class: 'segundo', onclick: respaldar }, 'Guardar copia')) : null
    );
  }

  /* ---------- Anotar ---------- */
  const volver = () => seccion === 'registros' ? verRegistros() : verResumen();
  const cabecera = t => [h('button', { class: 'volver', onclick: volver }, '‹ Volver'), h('h1', {}, t)];
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function poner(lista, reg) {
    const n = copia(), i = n[lista].findIndex(x => x.id === reg.id);
    if (i < 0) n[lista].push(reg); else n[lista][i] = reg;
    return guardar(n);
  }
  function botonBorrar(lista, reg) {
    return reg && h('button', { type: 'button', class: 'borrar', onclick: () => {
      if (!confirm('¿Borrar este registro? No se puede recuperar.')) return;
      const n = copia(); n[lista] = n[lista].filter(x => x.id !== reg.id);
      if (guardar(n)) { avisar('Registro borrado.'); volver(); }
    } }, 'Borrar registro');
  }
  const fechaMala = c => !c.value || c.value > hoy();

  function verDia(reg) {
    const d = reg || {};
    mostrar(cabecera(reg ? 'Editar día' : 'Anotar día'), formulario(e => {
      const monto = plata(e.monto.value), km = C.numero(e.km.value);
      if (fechaMala(e.fecha)) return ['fecha', 'Elige una fecha que no sea futura.'];
      if (monto === null) return ['monto', 'Escribe cuánto te pagó Uber.'];
      for (const c of ['km', 'viajes', 'horas']) if (malo(e[c])) return [c, 'Ese número no se entiende. Escribe solo números.'];
      if (C.numero(e.horas.value) > 24) return ['horas', 'Un día tiene 24 horas como máximo.'];
      const otro = datos.dias.find(x => x.fecha === e.fecha.value && x.id !== d.id);
      if (otro && !confirm('Ya anotaste ese día. ¿Quieres agregar otro registro que se suma al anterior?')) return;
      const n = { id: d.id || nuevoId(), fecha: e.fecha.value, monto, km, viajes: C.numero(e.viajes.value), horas: C.numero(e.horas.value), rendimiento: d.rendimiento || datos.ajustes.rendimiento };
      if (poner('dias', n)) { avisar(km ? 'Día guardado.' : 'Día guardado, sin kilómetros.'); volver(); }
    },
      campo('Fecha', 'fecha', d.fecha || hoy(), { type: 'date', max: hoy() }),
      campo('¿Cuánto te pagó Uber?', 'monto', d.monto == null ? '' : miles(d.monto), { plata: true, clase: 'grande', ejemplo: '$', ayuda: 'El total de ganancias del día en Uber, después de su comisión. Incluye propinas y lo que recibiste en efectivo.' }),
      campo('Kilómetros recorridos trabajando', 'km', decimal(d.km), { modo: 'decimal', ayuda: 'Todos, también cuando andabas sin pasajero. Pon el contador parcial del auto en cero al empezar.' }),
      h('div', { class: 'par' }, campo('Viajes', 'viajes', d.viajes, { ayuda: 'Opcional' }), campo('Horas', 'horas', decimal(d.horas), { modo: 'decimal', ayuda: 'Opcional. Ej.: 7,5' })),
      h('button', { class: 'principal' }, 'Guardar día'), botonBorrar('dias', reg)));
  }

  function verGasto(reg) {
    const g = reg || { tipo: 'bencina' };
    const sel = h('select', { name: 'tipo' }, Object.entries(TIPOS).map(([k, v]) => h('option', { value: k, selected: k === g.tipo }, v)));
    const litros = h('p', { class: 'suave', role: 'status' });
    const lleno = h('input', { type: 'checkbox', name: 'lleno', checked: !!g.lleno });
    const solo = h('div', {},
      campo('Precio por litro', 'precio', miles(g.precioLitro || C.precioEn(datos, hoy()) || 0), { plata: true, ayuda: 'El que marcaba la bomba.' }), litros,
      campo('Kilometraje total del auto', 'odometro', g.odometro ? miles(g.odometro) : '', { plata: true, ayuda: 'Opcional. Con dos estanques llenos, la app calcula cuánto rinde tu auto.' }),
      h('label', { class: 'casilla' }, lleno, h('span', {}, 'Llené el estanque')));
    const f = formulario(e => {
      const monto = plata(e.monto.value), precio = plata(e.precio.value), b = e.tipo.value === 'bencina';
      if (fechaMala(e.fecha)) return ['fecha', 'Elige una fecha que no sea futura.'];
      if (!monto) return ['monto', 'Escribe cuánto pagaste.'];
      if (b && !(precio >= 100 && precio <= 9999)) return ['precio', 'Revisa el precio por litro.'];
      const n = { id: g.id || nuevoId(), fecha: e.fecha.value, tipo: e.tipo.value, monto, nota: e.nota.value.trim() };
      if (b) Object.assign(n, { precioLitro: precio, odometro: plata(e.odometro.value), lleno: e.lleno.checked });
      if (poner('gastos', n)) { avisar('Gasto guardado.'); volver(); }
    },
      h('label', {}, h('span', {}, 'Tipo de gasto'), sel),
      campo('Fecha', 'fecha', g.fecha || hoy(), { type: 'date', max: hoy() }),
      campo('¿Cuánto pagaste?', 'monto', g.monto == null ? '' : miles(g.monto), { plata: true, clase: 'grande', ejemplo: '$' }),
      solo, campo('Nota', 'nota', g.nota, { modo: 'text', largo: 80, ayuda: 'Opcional' }),
      h('button', { class: 'principal' }, 'Guardar gasto'), botonBorrar('gastos', reg));
    const refrescar = () => {
      solo.hidden = sel.value !== 'bencina';
      const m = plata(f.elements.monto.value), p = plata(f.elements.precio.value);
      litros.textContent = m && p ? `Son ${decimal(m / p)} litros.` : '';
    };
    f.addEventListener('input', refrescar); refrescar();
    mostrar(cabecera(reg ? 'Editar gasto' : 'Anotar gasto'), f);
  }

  /* ---------- Registros ---------- */
  function verRegistros() {
    seccion = 'registros';
    const todo = [...datos.dias.map(x => ({ x, dia: true })), ...datos.gastos.map(x => ({ x }))].sort((a, b) => b.x.fecha.localeCompare(a.x.fecha));
    const grupos = new Map();
    for (const t of todo) { const m = t.x.fecha.slice(0, 7); if (!grupos.has(m)) grupos.set(m, []); grupos.get(m).push(t); }
    mostrar(h('h1', {}, 'Registros'), todo.length ? h('p', { class: 'suave' }, 'Toca uno para corregirlo o borrarlo.') : h('p', { class: 'suave' }, 'Aquí aparecerán los días y gastos que anotes.'),
      [...grupos].map(([m, l]) => [h('h2', {}, fechaLinda(m + '-01', { month: 'long', year: 'numeric' })), ...l.map(({ x, dia }) =>
        h('button', { class: 'fila', onclick: () => dia ? verDia(x) : verGasto(x) },
          h('span', {}, dia ? 'Día de trabajo' : TIPOS[x.tipo]), h('b', {}, pesos(dia ? x.monto : -x.monto)),
          h('small', {}, fechaLinda(x.fecha, { weekday: 'short', day: 'numeric', month: 'short' }) + (x.nota ? ` · ${x.nota}` : '')),
          h('small', {}, dia ? (x.km ? `${decimal(x.km)} km` : 'sin km') : '')))]).flat());
  }

  /* ---------- Ajustes ---------- */
  function formAjustes(boton, alTerminar) {
    const a = datos.ajustes, medido = C.rendimientoMedido(datos), lista = h('div');
    const agregar = (x = {}) => {
      const n = h('input', { 'aria-label': 'Nombre del gasto fijo', placeholder: 'Ej.: Seguro', maxlength: 40, 'data-n': true }); n.value = x.nombre || '';
      const m = h('input', { 'aria-label': 'Monto en pesos', inputmode: 'numeric', placeholder: '$', maxlength: 12, 'data-m': true }); m.value = x.monto ? miles(x.monto) : '';
      m.addEventListener('input', () => { const v = plata(m.value); m.value = v === null ? '' : miles(v); });
      const c = h('select', { 'aria-label': 'Cada cuánto se paga' }, h('option', { value: 'mes' }, 'Cada mes'), h('option', { value: 'ano', selected: x.cada === 'ano' }, 'Una vez al año'));
      const caja = h('div', { class: 'fijo' }, n, m, h('button', { type: 'button', 'aria-label': 'Quitar', onclick: () => caja.remove() }, '×'), c);
      lista.append(caja);
    };
    a.fijos.forEach(agregar);
    return formulario(e => {
      const r = C.numero(e.rendimiento.value), p = plata(e.precio.value), u = C.numero(e.uso.value), i = e.impuesto.value.trim() ? C.numero(e.impuesto.value) : 0;
      if (!(r >= 2 && r <= 60)) return ['rendimiento', 'Escribe cuántos kilómetros hace tu auto con un litro, entre 2 y 60.'];
      if (!(p >= 100 && p <= 9999)) return ['precio', 'Revisa el precio por litro.'];
      if (u === null || u > 100) return ['uso', 'Escribe un número entre 0 y 100.'];
      if (i === null || i > 100) return ['impuesto', 'Escribe un número entre 0 y 100.'];
      const n = copia();
      n.ajustes = { listo: true, rendimiento: r, precioLitro: p, usoTrabajo: u, impuesto: i, fijos: [...lista.children].map(c => ({ nombre: c.querySelector('[data-n]').value.trim() || 'Gasto fijo', monto: plata(c.querySelector('[data-m]').value) || 0, cada: c.querySelector('select').value })).filter(x => x.monto > 0) };
      if (guardar(n)) { avisar('Ajustes guardados.'); alTerminar(); }
    },
      campo('Kilómetros que hace tu auto con un litro', 'rendimiento', decimal(a.rendimiento), { modo: 'decimal', ejemplo: 'Ej.: 10', ayuda: medido ? `Según tus estanques llenos, está rindiendo ${decimal(medido)}. Un cambio aquí vale para los días que anotes desde ahora.` : 'Si no lo sabes, parte con 10. Después la app te ayuda a medirlo.' }),
      campo('Precio de la bencina por litro', 'precio', miles(a.precioLitro || 0), { plata: true, ayuda: 'Se usa hasta que anotes tu primera carga. Desde ahí manda el precio de la carga.' }),
      h('h2', {}, 'Gastos fijos'), h('p', { class: 'suave' }, 'Seguro, permiso de circulación, revisión técnica, cuota o arriendo del auto, plan de celular.'), lista,
      h('button', { type: 'button', class: 'segundo', onclick: () => agregar() }, 'Agregar gasto fijo'), h('p'),
      campo('¿Qué parte es para trabajar? (%)', 'uso', a.usoTrabajo, { ayuda: '100 si el auto es solo para Uber. Con 80, se descuenta el 80 % de los gastos fijos.' }),
      campo('Apartar para impuestos (%)', 'impuesto', decimal(a.impuesto), { modo: 'decimal', ayuda: 'Déjalo en 0 si no estás segura. El porcentaje te lo puede decir un contador.' }),
      h('button', { class: 'principal' }, boton));
  }
  function verBienvenida() {
    mostrar(h('h1', {}, '¿Cuánto te queda de verdad?'),
      danado ? h('div', { class: 'nota' }, h('p', {}, 'Los datos guardados no se pudieron leer. Si tienes una copia, recupérala antes de seguir.')) : null,
      esIphone && !instalada ? h('div', { class: 'nota' }, h('p', {}, h('strong', {}, 'Primero instálala. '), 'Lo que anotes aquí en Safari no pasa a la app instalada.'),
        h('ol', {}, h('li', {}, 'En Safari, toca Compartir: el cuadrado con una flecha hacia arriba. Si no lo ves, toca primero los tres puntos.'), h('li', {}, 'Baja en la lista y elige «Agregar a pantalla de inicio» o «Agregar a inicio».'), h('li', {}, 'Toca «Agregar» y abre la app desde su ícono.'))) : null,
      h('p', {}, 'Cuéntame de tu auto. Con esto se calcula la bencina y los gastos de cada día.'),
      formAjustes('Empezar', verResumen), h('p'), botonRecuperar());
  }
  function verAjustes() {
    seccion = 'ajustes';
    if (!datos.ajustes.listo) return verBienvenida();
    mostrar(h('h1', {}, 'Ajustes'), formAjustes('Guardar ajustes', verAjustes),
      h('h2', {}, 'Tus datos'), h('p', { class: 'suave' }, 'Se guardan solo en este teléfono. Nadie más los ve. El informe en PDF se envía desde Resumen. ' + (datos.ultimoRespaldo ? `Última copia: ${fechaLinda(datos.ultimoRespaldo)}.` : 'Aún no has guardado una copia.')),
      h('div', { class: 'acciones' }, h('button', { class: 'segundo', onclick: respaldar }, 'Guardar copia'), h('button', { class: 'segundo', onclick: planilla }, 'Enviar planilla')), botonRecuperar());
  }

  /* ---------- Copias y planilla ---------- */
  async function entregar(nombre, contenido, clase) {
    const archivo = new File([contenido], nombre, { type: clase });
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo] }); return true; }
      catch (e) { if (e.name === 'AbortError') return false; }
    }
    const url = URL.createObjectURL(archivo), a = h('a', { href: url, download: nombre });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  }
  async function respaldar() {
    const n = copia(); n.ultimoRespaldo = hoy();
    // .txt porque el iPhone lo comparte sin problemas a Archivos, correo o WhatsApp
    if (!await entregar(`ganancia-real-copia-${hoy()}.txt`, JSON.stringify(n), 'text/plain')) return;
    const m = copia(); m.ultimoRespaldo = hoy();
    if (guardar(m)) { avisar('Copia lista.'); seccion === 'ajustes' ? verAjustes() : verResumen(); }
  }
  function informe(titulo, p, r) {
    const orden = l => l.filter(x => x.fecha >= p.desde && x.fecha <= p.hasta).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const dia = s => fechaLinda(s, { weekday: 'short', day: 'numeric', month: 'short' });
    const nombre = tipo === 'mes' ? p.desde.slice(0, 7) : p.desde;
    const largo = { day: 'numeric', month: 'long', year: 'numeric' };
    const encabezado = tipo === 'mes' ? titulo[0].toUpperCase() + titulo.slice(1) : tipo === 'dia' ? fechaLinda(p.desde, largo) : `${fechaLinda(p.desde, { day: 'numeric', month: 'long' })} al ${fechaLinda(p.hasta, largo)}`;
    const bytes = window.Pdf.informe({
      titulo: encabezado, creado: fechaLinda(hoy(), largo), ejemplo: demo, r, pesos, miles, decimal,
      dias: orden(datos.dias).map(d => ({ ...d, fecha: dia(d.fecha), bencina: C.bencinaDelDia(datos, d) })),
      gastos: orden(datos.gastos).map(g => ({ ...g, fecha: dia(g.fecha), tipo: TIPOS[g.tipo] }))
    });
    entregar(`ganancia-real-${nombre}.pdf`, bytes, 'application/pdf');
  }
  function planilla() {
    // Evita que una nota se interprete como fórmula al abrirla en Excel
    const q = v => { let s = v == null ? '' : String(v); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const filas = [['Fecha', 'Tipo', 'Entra', 'Sale', 'Kilómetros', 'Viajes', 'Horas', 'Bencina usada (calculada)', 'Nota']];
    for (const d of datos.dias) filas.push([d.fecha, 'Día de trabajo', d.monto, '', decimal(d.km), d.viajes, decimal(d.horas), Math.round(C.bencinaDelDia(datos, d)), '']);
    for (const g of datos.gastos) filas.push([g.fecha, TIPOS[g.tipo], '', g.monto, '', '', '', '', g.nota]);
    const [cab, ...resto] = filas; resto.sort((a, b) => a[0].localeCompare(b[0]));
    entregar(`ganancia-real-${hoy()}.csv`, '\ufeff' + [cab, ...resto].map(f => f.map(q).join(';')).join('\r\n'), 'text/csv');
  }
  function botonRecuperar() {
    const i = h('input', { type: 'file', hidden: true, onchange: async () => {
      const a = i.files[0]; i.value = ''; if (!a) return;
      let d; try { d = JSON.parse(await a.text()); } catch (e) { d = null; }
      if (!valido(d)) return avisar('Ese archivo no es una copia de esta app.');
      if ((datos.dias.length || datos.gastos.length) && !confirm('La copia reemplazará todo lo que hay ahora en la app. ¿Continuar?')) return;
      if (guardar(d)) { danado = false; avisar('Datos recuperados.'); verResumen(); }
    } });
    return h('div', {}, i, h('button', { type: 'button', class: 'segundo', onclick: () => i.click() }, 'Recuperar una copia'));
  }

  /* ---------- Inicio ---------- */
  let datos = cargar();
  document.getElementById('aviso-demo').hidden = !demo;
  document.getElementById('menu').addEventListener('click', e => {
    const s = e.target.dataset.ir;
    if (s === 'resumen') { ref = hoy(); verResumen(); } else if (s === 'registros') verRegistros(); else if (s === 'ajustes') verAjustes();
  });
  // Si la app quedó abierta desde ayer, vuelve al día actual
  let ultimo = hoy();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || ultimo === hoy()) return;
    ultimo = hoy();
    if (!pantalla.querySelector('form')) { ref = hoy(); volver(); }
  });
  verResumen();
  if ('serviceWorker' in navigator) {
    const habia = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(r => {
      const vistos = new Set();
      const seguir = () => {
        // La descarga pudo empezar, o incluso terminar, antes de llegar aquí
        const n = r.installing || r.waiting || r.active;
        if (!habia || !n || n === navigator.serviceWorker.controller || vistos.has(n)) return;
        vistos.add(n);
        const listo = () => { if (n.state === 'activated') avisar('Hay una versión nueva. Cierra la app y vuelve a abrirla.'); };
        n.addEventListener('statechange', listo); listo();
      };
      r.addEventListener('updatefound', seguir); seguir();
    }).catch(() => {});
  }
  if (!demo && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
