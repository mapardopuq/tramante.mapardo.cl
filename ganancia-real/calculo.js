/* Cálculos de la app, separados de la pantalla para poder probarlos. */
(function (raiz) {
  'use strict';
  const dos = n => String(n).padStart(2, '0');
  const texto = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const fecha = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
  const sumar = (s, n) => { const d = fecha(s); d.setDate(d.getDate() + n); return texto(d); };

  // Acepta "35.000", "$35000", "10,5" y "10.5"
  function numero(v) {
    let s = String(v == null ? '' : v).replace(/[^\d.,-]/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  function periodo(tipo, ref) {
    if (tipo === 'dia') return { desde: ref, hasta: ref };
    const d = fecha(ref);
    if (tipo === 'semana') {
      const desde = sumar(ref, -((d.getDay() + 6) % 7)); // lunes a domingo
      return { desde, hasta: sumar(desde, 6) };
    }
    return {
      desde: texto(new Date(d.getFullYear(), d.getMonth(), 1, 12)),
      hasta: texto(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12))
    };
  }

  function mover(tipo, ref, paso) {
    if (tipo === 'dia') return sumar(ref, paso);
    if (tipo === 'semana') return sumar(ref, 7 * paso);
    const d = fecha(ref);
    return texto(new Date(d.getFullYear(), d.getMonth() + paso, 1, 12));
  }

  const cargas = datos => datos.gastos.filter(g => g.tipo === 'bencina' && g.precioLitro > 0);

  // Precio de la última carga hecha hasta ese día; si no hay, el de Ajustes
  function precioEn(datos, dia) {
    let mejor = null;
    for (const c of cargas(datos)) if (c.fecha <= dia && (!mejor || c.fecha >= mejor.fecha)) mejor = c;
    return mejor ? mejor.precioLitro : (datos.ajustes.precioLitro || 0);
  }

  function bencinaDelDia(datos, d) {
    const rinde = d.rendimiento || datos.ajustes.rendimiento;
    return d.km && rinde ? d.km / rinde * precioEn(datos, d.fecha) : 0;
  }

  // Kilómetros por litro medidos entre estanques llenos
  function rendimientoMedido(datos) {
    const lista = cargas(datos).filter(c => c.odometro > 0).sort((a, b) => a.odometro - b.odometro);
    let inicio = null, litros = 0, km = 0, usados = 0;
    for (const c of lista) {
      if (inicio !== null) litros += c.monto / c.precioLitro;
      if (!c.lleno) continue;
      if (inicio !== null) { km += c.odometro - inicio; usados += litros; }
      inicio = c.odometro; litros = 0;
    }
    return km > 0 && usados > 0 ? km / usados : null;
  }

  function resumen(datos, desde, hasta, hoy) {
    const dentro = x => x.fecha >= desde && x.fecha <= hasta;
    const dias = datos.dias.filter(dentro), gastos = datos.gastos.filter(dentro);
    const suma = (l, f) => l.reduce((t, x) => t + (f(x) || 0), 0);
    const ingresos = suma(dias, d => d.monto);
    const bencina = suma(dias, d => bencinaDelDia(datos, d));
    const otros = suma(gastos.filter(g => g.tipo !== 'bencina'), g => g.monto);
    const pagadoBomba = suma(gastos.filter(g => g.tipo === 'bencina'), g => g.monto);

    // Gastos fijos: se reparten por día, desde el primer registro y sin pasar de hoy
    const primera = [...datos.dias, ...datos.gastos].map(x => x.fecha).sort()[0];
    const uso = (datos.ajustes.usoTrabajo == null ? 100 : datos.ajustes.usoTrabajo) / 100;
    let fijos = 0;
    if (primera) {
      const fin = hasta < hoy ? hasta : hoy;
      for (let f = desde > primera ? desde : primera; f <= fin; f = sumar(f, 1)) {
        const d = fecha(f), a = d.getFullYear();
        const delMes = new Date(a, d.getMonth() + 1, 0).getDate();
        const delAno = new Date(a, 1, 29).getMonth() === 1 ? 366 : 365;
        for (const x of datos.ajustes.fijos) fijos += x.monto / (x.cada === 'ano' ? delAno : delMes) * uso;
      }
    }
    const impuesto = ingresos * (datos.ajustes.impuesto || 0) / 100;
    const ganancia = ingresos - bencina - otros - fijos - impuesto;
    // Por hora y por km solo si todos los días traen el dato; si no, engañaría
    const completo = c => dias.length > 0 && dias.every(d => d[c] > 0);
    const horas = suma(dias, d => d.horas), km = suma(dias, d => d.km);
    return {
      ingresos, bencina, otros, fijos, impuesto, ganancia, pagadoBomba, km, horas,
      viajes: suma(dias, d => d.viajes), cantidadDias: dias.length,
      porHora: completo('horas') ? ganancia / horas : null,
      porKm: completo('km') ? ganancia / km : null,
      sinKm: dias.filter(d => !d.km).length
    };
  }

  const api = { texto, fecha, sumar, numero, periodo, mover, precioEn, bencinaDelDia, rendimientoMedido, resumen };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Calculo = api;
})(this);
