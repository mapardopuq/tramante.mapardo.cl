/* Arma el informe en PDF dentro del teléfono, sin enviar nada a internet. */
(function (raiz) {
  'use strict';
  const ANCHO = 595, ALTO = 842, IZQ = 48, DER = 547, PIE = 60;
  const TINTA = '0.06 0.15 0.18', SUAVE = '0.32 0.41 0.44', LINEA = '0.82 0.86 0.87';
  const COLOR = { queda: '0.04 0.43 0.37', bencina: '0.77 0.42 0', otros: '0.35 0.44 0.66', fijos: '0.55 0.62 0.64', impuesto: '0.63 0.32 0.49' };

  // La letra Helvetica del PDF admite los caracteres del español; el resto (emojis) se cambia por «?»
  const limpio = s => String(s).replace(/−/g, '-').replace(/[\u2013\u2014]/g, '-').replace(/\s/g, ' ').replace(/[^\x20-\x7e\xa1-\xff]/gu, '?');
  const corto = (s, n) => s.length > n ? s.slice(0, n - 3) + '...' : s;
  // Ancho aproximado; exacto para cifras, que es lo que se alinea a la derecha
  const medir = (s, t) => [...s].reduce((w, c) => w + (/[.,: ]/.test(c) ? 278 : c === '-' ? 333 : 556), 0) * t / 1000;

  function hoja() {
    const paginas = []; let y;
    const nueva = () => { paginas.push([]); y = ALTO - 56; };
    const o = x => paginas[paginas.length - 1].push(x);
    const api = {
      paginas, nueva,
      get y() { return y; },
      baja(n) { y -= n; },
      cabe(n) { return y - n >= PIE; },
      texto(s, x, t, { negrita, color = TINTA, derecha } = {}) {
        s = limpio(s);
        const px = derecha ? x - medir(s, t) : x;
        o(`BT /${negrita ? 'F2' : 'F1'} ${t} Tf ${color} rg ${px.toFixed(2)} ${y.toFixed(2)} Td (${s.replace(/[\\()]/g, '\\$&')}) Tj ET`);
      },
      caja(x, w, alto, color, dy = 0) { o(`${color} rg ${x.toFixed(2)} ${(y + dy).toFixed(2)} ${w.toFixed(2)} ${alto} re f`); },
      raya(dy = 0, color = LINEA) { api.caja(IZQ, DER - IZQ, 0.7, color, dy); }
    };
    nueva();
    return api;
  }

  function empaquetar(paginas) {
    const obj = ['<< /Type /Catalog /Pages 2 0 R >>',
      `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`,
      ...['Helvetica', 'Helvetica-Bold'].map(f => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`)];
    paginas.forEach((p, i) => {
      const c = p.join('\n');
      obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
        `<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
    });
    let s = '%PDF-1.4\n'; const pos = [];
    obj.forEach((x, i) => { pos.push(s.length); s += `${i + 1} 0 obj\n${x}\nendobj\n`; });
    const inicio = s.length;
    s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${inicio}\n%%EOF`;
    return Uint8Array.from(s, c => c.charCodeAt(0));
  }

  /* i: { titulo, creado, ejemplo, r (resumen), dias, gastos, pesos, miles, decimal } */
  function informe(i) {
    const { r, pesos, miles, decimal } = i, p = hoja();
    p.texto('Ganancia Real', IZQ, 11, { negrita: true, color: COLOR.queda });
    if (i.ejemplo) p.texto('DATOS DE EJEMPLO', 440, 10, { negrita: true, color: SUAVE });
    p.baja(30); p.texto(i.titulo, IZQ, 21, { negrita: true });
    p.baja(38); p.texto(r.ganancia < 0 ? 'Los gastos superan lo que entró' : 'Queda para ti', IZQ, 11, { color: SUAVE });
    p.baja(34); p.texto(pesos(r.ganancia), IZQ, 34, { negrita: true, color: r.ganancia < 0 ? '0.7 0.15 0.12' : COLOR.queda });
    const partes = [['bencina', 'Bencina usada', r.bencina], ['otros', 'Otros gastos', r.otros], ['fijos', 'Gastos fijos', r.fijos], ['impuesto', 'Apartado para impuestos', r.impuesto]];
    p.baja(32);
    if (r.ingresos > 0 && r.ganancia >= 0) {
      let x = IZQ;
      for (const [c, , v] of [['queda', '', r.ganancia], ...partes]) if (v > 0) { const w = (DER - IZQ) * v / r.ingresos; p.caja(x, w, 15, COLOR[c]); x += w; }
      p.baja(26);
    }
    const linea = (nombre, valor, color, negrita) => {
      if (color) p.caja(IZQ, 8, 8, color);
      p.texto(nombre, IZQ + 18, 11.5, { negrita }); p.texto(valor, DER, 11.5, { negrita, derecha: true });
      p.raya(-8); p.baja(23);
    };
    linea('Pagado por Uber', pesos(r.ingresos));
    for (const [c, n, v] of partes) if (v > 0 || c === 'bencina') linea(n, v > 0 ? pesos(-v) : '$0', COLOR[c]);
    linea('Queda para ti', pesos(r.ganancia), null, true);
    p.baja(4);
    const datos = [`${miles(r.km)} km`, `${miles(r.viajes)} viajes`];
    if (r.porHora != null) datos.push(`${pesos(r.porHora)} por hora`);
    if (r.porKm != null) datos.push(`${pesos(r.porKm)} por km`);
    p.texto(datos.join('   ·   '), IZQ, 11, { negrita: true });
    p.baja(18); p.texto(`La bencina se calcula por los kilómetros trabajados. Pagado en la bomba: ${pesos(r.pagadoBomba)}.`, IZQ, 9.5, { color: SUAVE });
    if (r.sinKm) { p.baja(14); p.texto(`Hay días sin kilómetros (${r.sinKm}): su bencina no está descontada.`, IZQ, 9.5, { color: SUAVE }); }

    const tabla = (titulo, columnas, filas) => {
      const cab = () => { for (const [n, x, der] of columnas) p.texto(n, x, 9, { color: SUAVE, derecha: der }); p.raya(-6, SUAVE); p.baja(20); };
      if (!p.cabe(80)) p.nueva(); else p.baja(36);
      p.texto(titulo, IZQ, 13, { negrita: true }); p.baja(20); cab();
      for (const f of filas) {
        if (!p.cabe(0)) { p.nueva(); cab(); }
        f.forEach((v, k) => p.texto(v, columnas[k][1], 10, { derecha: columnas[k][2] }));
        p.raya(-5.5); p.baja(17);
      }
    };
    if (i.dias.length) tabla('Días de trabajo', [['Fecha', IZQ], ['Pagó Uber', 235, true], ['Km', 305, true], ['Viajes', 370, true], ['Horas', 435, true], ['Bencina usada', DER, true]],
      i.dias.map(d => [d.fecha, pesos(d.monto), d.km ? decimal(d.km) : '-', d.viajes ? String(d.viajes) : '-', d.horas ? decimal(d.horas) : '-', pesos(d.bencina)]));
    if (i.gastos.length) tabla('Gastos anotados', [['Fecha', IZQ], ['Tipo', 165], ['Nota', 315], ['Pagado', DER, true]],
      i.gastos.map(g => [g.fecha, g.tipo, corto(g.nota || '', 30), pesos(g.monto)]));

    p.paginas.forEach((c, k) => c.push(`BT /F1 8.5 Tf ${SUAVE} rg ${IZQ} 34 Td (${limpio(`Informe creado el ${i.creado}. Página ${k + 1} de ${p.paginas.length}.`)}) Tj ET`,
      `BT /F2 8.5 Tf ${COLOR.queda} rg ${IZQ} 21 Td (${limpio('Diseñada por Tramante · tramante.cl')}) Tj ET`));
    return empaquetar(p.paginas);
  }
  raiz.Pdf = { informe };
})(this);
