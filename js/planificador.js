// Planificador semanal. Funciones puras: reciben datos y devuelven un plan.
//
// Idea: cada serie aporta estímulo a unos músculos y cuesta unos minutos.
// El plan reparte los minutos disponibles de TODA la semana entre las series
// que más aportan, con dos reglas por encima: los ejercicios pilares de cada
// sesión entran primero y ningún músculo baja de 4 series si hay hueco.

import {
  EJERCICIOS, POR_ID, SESIONES, REPARTOS, OBJETIVO_SERIES, MUSCULOS,
} from './datos.js';

const REPETICIONES = {
  mixto:   { basico: [4, 6],  secundario: [6, 10],  accesorio: [10, 15] },
  musculo: { basico: [6, 8],  secundario: [8, 12],  accesorio: [10, 15] },
  fuerza:  { basico: [3, 5],  secundario: [5, 8],   accesorio: [8, 12] },
  salud:   { basico: [8, 10], secundario: [10, 12], accesorio: [12, 15] },
};
const PESO_FUERZA = { mixto: 1, musculo: 0.5, fuerza: 1.6, salud: 0.5 };
const FACTOR_NIVEL = { inicial: 0.7, intermedio: 1, avanzado: 1.3 };
const SERIES_MAX = {
  inicial:    { basico: 3, secundario: 3, accesorio: 3 },
  intermedio: { basico: 4, secundario: 3, accesorio: 3 },
  avanzado:   { basico: 5, secundario: 4, accesorio: 4 },
};
// Segundos de montar, series de aproximación y cambio de sitio.
const PREPARACION = { basico: 210, secundario: 100, accesorio: 60 };
const PREPARACION_CORTA = { basico: 150, secundario: 80, accesorio: 50 }; // sesiones de 30 min o menos
const preparacion = (rol, ctx) => (ctx.minutos <= 30 ? PREPARACION_CORTA : PREPARACION)[rol];
// Con más días hay sitio para más volumen; a partir de 3 el objetivo crece.
const FACTOR_DIAS = { 4: 1.1, 5: 1.25, 6: 1.35 };
const MINIMO_SEMANAL = 4;
const VALOR_MINIMO = 0.12; // por debajo, la serie ya no compensa

export function rangoRepeticiones(ejercicio, objetivo) {
  if (ejercicio.tiempo) return [30, 60];
  if (ejercicio.corporal) return ejercicio.rol === 'basico' ? [5, 10] : [8, 15];
  return REPETICIONES[objetivo][ejercicio.rol];
}

export function objetivosSemanales(ajustes, dias = 3) {
  const salida = {};
  for (const m of Object.keys(MUSCULOS)) {
    const p = ajustes.prioridad[m];
    const k = p === 'mas' ? 1.4 : p === 'menos' ? 0.5 : 1;
    salida[m] = Math.round(OBJETIVO_SERIES[m] * FACTOR_NIVEL[ajustes.nivel]
      * (FACTOR_DIAS[dias] || 1) * k);
  }
  return salida;
}

// ---------- Tiempo ----------

export function calentamiento(minutos) {
  return minutos <= 30 ? 3 : minutos <= 60 ? 5 : 7;
}

export function descanso(ejercicio, ajustes, minutos) {
  const base = ajustes.descansos[ejercicio.rol];
  return Math.round((minutos <= 45 ? base * 0.8 : base) / 5) * 5;
}

function segundosSerie(ejercicio, objetivo) {
  const [a, b] = rangoRepeticiones(ejercicio, objetivo);
  const media = (a + b) / 2;
  const s = ejercicio.tiempo ? media : media * 3.5 + 5;
  return ejercicio.unilateral ? s * 2 : s;
}

function segundosItem(item, ctx) {
  if (item.series <= 0) return 0;
  const ej = POR_ID[item.id];
  return (item.empezado ? 0 : preparacion(ej.rol, ctx))
    + item.series * segundosSerie(ej, ctx.ajustes.objetivo)
    + (item.series - 1) * descanso(ej, ctx.ajustes, ctx.minutos);
}

function segundosPareja(a, b, ctx) {
  const ea = POR_ID[a.id]; const eb = POR_ID[b.id];
  const vueltas = Math.min(a.series, b.series);
  const ronda = segundosSerie(ea, ctx.ajustes.objetivo) + segundosSerie(eb, ctx.ajustes.objetivo) + 15;
  const desc = Math.max(descanso(ea, ctx.ajustes, ctx.minutos), descanso(eb, ctx.ajustes, ctx.minutos));
  const larga = a.series > b.series ? ea : eb;
  const sueltas = Math.abs(a.series - b.series);
  return preparacion(ea.rol, ctx) + preparacion(eb.rol, ctx) + vueltas * ronda + (vueltas - 1) * desc
    + sueltas * (segundosSerie(larga, ctx.ajustes.objetivo) + desc);
}

const principales = (id) => Object.entries(POR_ID[id].musculos).filter(([, c]) => c === 1).map(([m]) => m);

// Agrupa accesorios de músculos distintos en superseries.
// Primero lo pesado, luego los accesorios; dentro de cada grupo, el orden de la sesión.
function agrupar(items, conSuperseries) {
  const grupo = (i) => (POR_ID[i.id].rol === 'accesorio' ? 1 : 0);
  const orden = [...items].sort((a, b) => grupo(a) - grupo(b) || a.hueco.indice - b.hueco.indice);
  const usados = new Set();
  const bloques = [];
  orden.forEach((a, i) => {
    if (usados.has(a)) return;
    usados.add(a);
    if (conSuperseries && POR_ID[a.id].rol === 'accesorio') {
      const ma = principales(a.id);
      const b = orden.slice(i + 1).find((x) => !usados.has(x)
        && !principales(x.id).some((m) => ma.includes(m)));
      if (b) { usados.add(b); bloques.push([a, b]); return; }
    }
    bloques.push([a]);
  });
  return bloques;
}

function minutosSesion(items, conSuperseries, ctx) {
  let s = calentamiento(ctx.minutos) * 60;
  for (const b of agrupar(items, conSuperseries)) {
    s += b.length === 2 ? segundosPareja(b[0], b[1], ctx) : segundosItem(b[0], ctx);
  }
  return (s / 60) * ctx.ajustes.ritmo;
}

// ---------- Elección de ejercicio ----------

export function disponibles(patron, ajustes) {
  const pool = EJERCICIOS.filter((x) => x.patron === patron
    && (!x.material || ajustes.material.includes(x.material))
    && !ajustes.excluidos.includes(x.id));
  return pool;
}

export function elegir(patron, variante, ajustes) {
  let pool = disponibles(patron, ajustes);
  const elegido = ajustes.cambios[`${patron}:${variante}`];
  if (elegido && pool.some((x) => x.id === elegido)) return POR_ID[elegido];
  if (ajustes.nivel === 'inicial') {
    const sinDominadas = pool.filter((x) => x.id !== 'dominadas');
    if (sinDominadas.length) pool = sinDominadas;
  }
  const conMaterial = pool.filter((x) => x.material);
  if (conMaterial.length) pool = conMaterial;
  return pool.length ? pool[variante % pool.length] : null;
}

// ---------- Valor de una serie ----------

function marginal(m, volumen, objetivos) {
  const v = volumen[m]; const t = objetivos[m];
  const base = Math.max(0, 1 - v / (t * 1.15));
  return base + (v < Math.min(MINIMO_SEMANAL, t) ? 0.6 : 0);
}
const fatiga = (v) => (v < 6 ? 1 : v < 9 ? 0.6 : 0.2);

function valorSerie(ej, numSerie, volumen, volSesion, objetivos, objetivo) {
  let v = 0;
  for (const [m, c] of Object.entries(ej.musculos)) {
    v += c * marginal(m, volumen, objetivos) * fatiga(volSesion[m] || 0);
  }
  const kf = PESO_FUERZA[objetivo];
  if (ej.rol === 'basico') v += kf * ([0.5, 0.5, 0.45, 0.3, 0.15][numSerie] || 0);
  else if (ej.rol === 'secundario') v += kf * ([0.15, 0.15][numSerie] || 0);
  return v;
}

const sumar = (vol, ej, series) => {
  for (const [m, c] of Object.entries(ej.musculos)) vol[m] = (vol[m] || 0) + c * series;
};

// ---------- Reparto de la semana ----------

function rellenar(dias, plantillas, previo, ajustes, objetivos, superEn) {
  const volumen = { ...previo };
  const sesiones = dias.map((d, i) => {
    const plantilla = SESIONES[plantillas[i]];
    const vistos = new Set();
    const huecos = plantilla.huecos.map(([patron, variante], indice) => {
      const ej = elegir(patron, variante, ajustes);
      if (!ej || vistos.has(ej.id)) return null;
      vistos.add(ej.id);
      return { patron, variante, indice, ej };
    }).filter(Boolean);
    return {
      ctx: { minutos: d.minutos, ajustes }, plantilla: plantillas[i], pilares: plantilla.pilares,
      huecos, items: [], vol: {}, sup: superEn[i],
    };
  });
  const max = SERIES_MAX[ajustes.nivel];
  let utilidad = 0;
  const cabe = (s, items) => minutosSesion(items, s.sup, s.ctx) <= s.ctx.minutos;
  const minSeries = (s, ej) => (ej.rol === 'basico' && s.ctx.minutos >= 45 ? 3 : 2);

  const poner = (s, h, series) => {
    let item = s.items.find((x) => x.hueco === h);
    if (!item) { item = { id: h.ej.id, hueco: h, series: 0 }; s.items.push(item); }
    for (let k = 0; k < series; k += 1) {
      utilidad += valorSerie(h.ej, item.series, volumen, s.vol, objetivos, ajustes.objetivo);
      item.series += 1;
      sumar(volumen, h.ej, 1); sumar(s.vol, h.ej, 1);
    }
    s.items.sort((a, b) => a.hueco.indice - b.hueco.indice);
  };
  const simular = (s, h, series) => {
    const actual = s.items.find((x) => x.hueco === h);
    return actual
      ? s.items.map((x) => (x === actual ? { ...x, series: x.series + series } : x))
      : [...s.items, { id: h.ej.id, hueco: h, series }];
  };

  // 1. Pilares de cada sesión.
  for (const s of sesiones) {
    for (const h of s.huecos.slice(0, s.pilares)) {
      const n = minSeries(s, h.ej);
      if (cabe(s, simular(s, h, n))) poner(s, h, n);
      else if (cabe(s, simular(s, h, 1)) && !s.items.length) poner(s, h, 1);
    }
  }
  // 2. El resto, siempre la serie que más aporta por minuto en toda la semana.
  for (let guarda = 0; guarda < 400; guarda += 1) {
    let mejor = null;
    for (const s of sesiones) {
      const base = minutosSesion(s.items, s.sup, s.ctx);
      for (const h of s.huecos) {
        const item = s.items.find((x) => x.hueco === h);
        // En sesiones cortas, mejor más ejercicios que una cuarta serie del primero.
        const tope = Math.min(max[h.ej.rol], h.ej.maxSeries || 9, s.ctx.minutos <= 35 ? 3 : 9);
        if (item && item.series >= tope) continue;
        const n = item ? 1 : minSeries(s, h.ej);
        let valor = 0;
        const v = { ...volumen }; const vs = { ...s.vol };
        for (let k = 0; k < n; k += 1) {
          valor += valorSerie(h.ej, (item?.series || 0) + k, v, vs, objetivos, ajustes.objetivo);
          sumar(v, h.ej, 1); sumar(vs, h.ej, 1);
        }
        if (valor / n < VALOR_MINIMO) continue;
        const total = minutosSesion(simular(s, h, n), s.sup, s.ctx);
        if (total > s.ctx.minutos) continue;
        const densidad = valor / Math.max(0.5, total - base);
        if (!mejor || densidad > mejor.densidad) mejor = { s, movs: [[h, n]], densidad };
      }
      if (!s.sup) continue;
      // Una superserie completa puede compensar aunque cada mitad por separado no.
      const libres = s.huecos.filter((h) => h.ej.rol === 'accesorio' && !s.items.some((x) => x.hueco === h));
      for (let i = 0; i < libres.length; i += 1) {
        for (let j = i + 1; j < libres.length; j += 1) {
          const [a, b] = [libres[i], libres[j]];
          if (principales(a.ej.id).some((m) => principales(b.ej.id).includes(m))) continue;
          let valor = 0;
          const v = { ...volumen }; const vs = { ...s.vol };
          for (let k = 0; k < 2; k += 1) {
            for (const h of [a, b]) {
              valor += valorSerie(h.ej, k, v, vs, objetivos, ajustes.objetivo);
              sumar(v, h.ej, 1); sumar(vs, h.ej, 1);
            }
          }
          if (valor / 4 < VALOR_MINIMO) continue;
          const total = minutosSesion([...s.items,
            { id: a.ej.id, hueco: a, series: 2 }, { id: b.ej.id, hueco: b, series: 2 }], true, s.ctx);
          if (total > s.ctx.minutos) continue;
          const densidad = valor / Math.max(0.5, total - base);
          if (!mejor || densidad > mejor.densidad) mejor = { s, movs: [[a, 2], [b, 2]], densidad };
        }
      }
    }
    if (!mejor) break;
    for (const [h, n] of mejor.movs) poner(mejor.s, h, n);
  }
  // 3. Qué se ha quedado fuera por tiempo.
  for (const s of sesiones) {
    s.fuera = s.huecos.filter((h) => !s.items.some((x) => x.hueco === h)
      && 2 * valorSerie(h.ej, 0, volumen, s.vol, objetivos, ajustes.objetivo) >= 2 * 0.3)
      .map((h) => h.ej.id);
  }
  return { sesiones, volumen, utilidad };
}

function permutaciones(lista) {
  if (lista.length <= 1) return [lista];
  return lista.flatMap((x, i) => permutaciones([...lista.slice(0, i), ...lista.slice(i + 1)]).map((r) => [x, ...r]));
}
function combinaciones(lista, n) {
  if (n === 0) return [[]];
  return lista.flatMap((x, i) => combinaciones(lista.slice(i + 1), n - 1).map((r) => [x, ...r]));
}

// Sin material para alguna zona (p. ej. tirón), ese reparto no sirve: cuerpo completo.
function repartoPosible(n, ajustes) {
  const sirve = REPARTOS[n].every((id) => new Set(SESIONES[id].huecos
    .map(([p, v]) => elegir(p, v, ajustes)?.id).filter(Boolean)).size >= 3);
  if (sirve) return REPARTOS[n];
  return Array.from({ length: n }, (_, i) => ['completoA', 'completoB', 'completoC'][i % 3]);
}

function candidatos(pendientes, hechas, ajustes) {
  const n = Math.min(6, pendientes.length + hechas.length);
  const r = pendientes.length;
  const quitar = (lista) => {
    const resto = [...lista];
    let encajan = true;
    for (const h of hechas) {
      const i = resto.indexOf(h.plantilla);
      if (i >= 0) resto.splice(i, 1); else encajan = false;
    }
    return { resto, encajan };
  };
  const base = quitar(repartoPosible(n, ajustes));
  const bases = [];
  if (base.encajan) bases.push(base.resto.slice(0, Math.max(r, base.resto.length)));
  else {
    // La semana ha cambiado a mitad: probar los repartos que sí encajan con lo hecho.
    for (const k of [1, 2, 3, 4, 5, 6]) {
      const q = quitar(repartoPosible(k, ajustes));
      if (q.resto.length >= r) bases.push(q.resto);
    }
  }
  const salida = new Map();
  for (const b of bases) {
    for (const c of combinaciones(b, r).slice(0, 20)) {
      const ordenes = r <= 4 ? permutaciones(c) : c.map((_, i) => [...c.slice(i), ...c.slice(0, i)]);
      for (const o of ordenes) {
        const clave = o.join();
        if (!salida.has(clave)) salida.set(clave, { orden: o, base: c });
      }
    }
  }
  return [...salida.values()].slice(0, 160);
}

const CHOQUE = {
  torso: ['torso', 'empuje', 'tiron'], empuje: ['torso', 'empuje'], tiron: ['torso', 'tiron'], pierna: ['pierna'], completo: [],
};
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

function penalizacion(dias, orden, hechas, base) {
  const linea = [
    ...hechas.map((h) => ({ fecha: h.fecha, zona: SESIONES[h.plantilla]?.zonas || 'completo' })),
    ...dias.map((d, i) => ({ fecha: d.fecha, zona: SESIONES[orden[i]].zonas })),
  ].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  let p = 0;
  for (let i = 1; i < linea.length; i += 1) {
    if (diasEntre(linea[i - 1].fecha, linea[i].fecha) <= 1 && CHOQUE[linea[i - 1].zona].includes(linea[i].zona)) p += 4;
    // Cuerpo completo al día siguiente de una sesión por zonas repite músculos sin descanso.
    if (diasEntre(linea[i - 1].fecha, linea[i].fecha) <= 1
      && (linea[i - 1].zona === 'completo') !== (linea[i].zona === 'completo')) p += 6;
  }
  for (let i = 0; i < orden.length; i += 1) {
    for (let j = i + 1; j < orden.length; j += 1) if (base.indexOf(orden[i]) > base.indexOf(orden[j])) p += 0.5;
  }
  return p;
}

/**
 * dias:   [{ fecha: 'AAAA-MM-DD', minutos }] pendientes de entrenar, máx. 6
 * hechas: [{ fecha, plantilla, volumen }] sesiones ya entrenadas esta semana
 */
export function planificar(dias, hechas, ajustes) {
  const objetivos = objetivosSemanales(ajustes, Math.min(6, dias.length + hechas.length));
  const previo = Object.fromEntries(Object.keys(MUSCULOS).map((m) => [m, 0]));
  for (const h of hechas) for (const [m, v] of Object.entries(h.volumen)) previo[m] += v;
  const pendientes = [...dias].sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
    .slice(0, Math.max(0, 6 - hechas.length));
  if (!pendientes.length) return { sesiones: [], volumen: previo, objetivos };

  let mejor = null;
  const nada = pendientes.map(() => false);
  for (const { orden, base } of candidatos(pendientes, hechas, ajustes)) {
    const r = rellenar(pendientes, orden, previo, ajustes, objetivos, nada);
    const nota = r.utilidad - penalizacion(pendientes, orden, hechas, base);
    if (!mejor || nota > mejor.nota + 1e-9) mejor = { ...r, nota, orden };
  }
  // Superseries solo en las sesiones a las que les falta tiempo.
  if (ajustes.superseries) {
    const donde = mejor.sesiones.map((s) => s.fuera.length > 0);
    if (donde.some(Boolean)) {
      const r = rellenar(pendientes, mejor.orden, previo, ajustes, objetivos, donde);
      if (r.utilidad > mejor.utilidad) mejor = { ...mejor, ...r };
    }
  }

  return {
    objetivos,
    volumen: mejor.volumen,
    sesiones: mejor.sesiones.map((s, i) => ({
      fecha: pendientes[i].fecha,
      minutos: pendientes[i].minutos,
      plantilla: s.plantilla,
      nombre: SESIONES[s.plantilla].nombre,
      previstos: Math.round(minutosSesion(s.items, s.sup, s.ctx)),
      calentamiento: calentamiento(pendientes[i].minutos),
      bloques: describir(s.items, s.sup, s.ctx),
      fuera: s.fuera,
    })),
  };
}

function describir(items, sup, ctx) {
  return agrupar(items, sup).map((b) => {
    const seg = b.length === 2 ? segundosPareja(b[0], b[1], ctx) : segundosItem(b[0], ctx);
    return {
      superserie: b.length === 2,
      minutos: (seg / 60) * ctx.ajustes.ritmo,
      items: b.map((x) => {
        const ej = POR_ID[x.id];
        return {
          id: x.id, series: x.series, reps: rangoRepeticiones(ej, ctx.ajustes.objetivo),
          descanso: descanso(ej, ctx.ajustes, ctx.minutos),
          hueco: x.hueco ? `${x.hueco.patron}:${x.hueco.variante}` : null,
        };
      }),
    };
  });
}

/** Minutos que faltan para acabar un entreno en marcha. */
export function minutosRestantes(bloques, ajustes, minutos) {
  const ctx = { ajustes, minutos };
  let s = 0;
  for (const b of bloques) {
    const quedan = b.items.map((x) => ({ id: x.id, series: x.series - x.hechas, empezado: x.hechas > 0 })).filter((x) => x.series > 0);
    if (quedan.length === 2) s += segundosPareja(quedan[0], quedan[1], ctx);
    else if (quedan.length === 1) s += segundosItem(quedan[0], ctx) + (quedan[0].empezado ? descanso(POR_ID[quedan[0].id], ajustes, minutos) : 0);
  }
  return (s / 60) * ajustes.ritmo;
}

/**
 * Recorta un entreno en marcha para que quepa en `limite` minutos.
 * Quita primero lo que menos aporta por minuto: series finales de accesorios,
 * luego accesorios enteros, luego secundarios. Nunca borra series ya hechas.
 */
export function recortar(bloques, limite, ajustes, minutos) {
  const copia = bloques.map((b) => ({ ...b, items: b.items.map((x) => ({ ...x })) }));
  const PESO = { basico: 3, secundario: 2, accesorio: 1 };
  for (let guarda = 0; guarda < 200; guarda += 1) {
    const ahora = minutosRestantes(copia, ajustes, minutos);
    if (ahora <= limite) break;
    let peor = null;
    for (const b of copia) {
      for (const x of b.items) {
        if (x.series - x.hechas <= 0) continue;
        x.series -= 1;
        const ahorro = ahora - minutosRestantes(copia, ajustes, minutos);
        x.series += 1;
        // Cuantas menos series quedan, más cuesta quitar otra: así se recorta parejo.
        const perdida = PESO[POR_ID[x.id].rol] * (1 + 1.2 / x.series);
        const nota = perdida / Math.max(0.1, ahorro);
        if (!peor || nota < peor.nota) peor = { x, nota };
      }
    }
    if (!peor) break;
    peor.x.series -= 1;
  }
  return copia;
}

/** Series por músculo de una sesión registrada. */
export function volumenDe(ejercicios) {
  const vol = Object.fromEntries(Object.keys(MUSCULOS).map((m) => [m, 0]));
  for (const x of ejercicios) {
    const ej = POR_ID[x.id];
    if (ej) sumar(vol, ej, x.series.length);
  }
  return vol;
}

/** Ajusta la estimación de tiempo a lo que tardas de verdad. */
export function nuevoRitmo(ritmo, previstos, reales) {
  if (!(previstos >= 10) || !(reales >= 10) || reales > 240) return ritmo;
  const observado = (reales / previstos) * ritmo;
  return Math.round(Math.min(1.5, Math.max(0.75, ritmo * 0.7 + observado * 0.3)) * 100) / 100;
}
