// Planificador semanal. Funciones puras: reciben datos y devuelven un plan.
//
// Quien usa la app decide el tipo de entrenamiento de cada día. En los días que
// deja sin decidir, se sugiere el tipo que cubre los músculos más atrasados.
//
// Luego, los ejercicios. Idea: cada serie aporta estímulo a unos músculos y cuesta unos minutos.
// El plan reparte los minutos disponibles de TODA la semana entre las series
// que más aportan, con dos reglas por encima: los ejercicios pilares de cada
// sesión entran primero y ningún músculo baja de 4 series si hay hueco.

import {
  EJERCICIOS, POR_ID, SESIONES, TIPOS, OBJETIVO_SERIES, MUSCULOS,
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

// ---------- Tipos de entrenamiento ----------

/** Todos los tipos: los de serie (retocados o no) y los propios. */
export function tiposDisponibles(ajustes) {
  const propios = Object.keys(ajustes.tipos).filter((id) => !TIPOS[id]);
  return [...Object.keys(TIPOS), ...propios].map((id) => describirTipo(id, ajustes));
}

export function describirTipo(id, ajustes) {
  const retocado = ajustes.tipos[id];
  if (!retocado) return TIPOS[id] ? { id, nombre: TIPOS[id].nombre, musculos: TIPOS[id].musculos, propio: false, retocado: false } : null;
  const musculos = {};
  for (const x of retocado.ejercicios) for (const m of principales(x)) musculos[m] = (musculos[m] || 0) + 1;
  const tope = Math.max(1, ...Object.values(musculos));
  for (const m of Object.keys(musculos)) musculos[m] = Math.max(0.4, musculos[m] / tope);
  return { id, nombre: retocado.nombre, musculos, propio: !TIPOS[id], retocado: Boolean(TIPOS[id]) };
}

/** Lista de ejercicios de un tipo, para enseñarla o empezar a editarla. */
export function ejerciciosDeTipo(id, ajustes) {
  if (ajustes.tipos[id]) return [...ajustes.tipos[id].ejercicios];
  const ids = [];
  for (const s of TIPOS[id].sesiones.slice(0, 1)) {
    for (const [p, v] of SESIONES[s].huecos) { const ej = elegir(p, v, ajustes); if (ej && !ids.includes(ej.id)) ids.push(ej.id); }
  }
  return ids;
}

const sirve = (ej, ajustes) => (!ej.material || ajustes.material.includes(ej.material)) && !ajustes.excluidos.includes(ej.id);

/** Los ejercicios concretos de un tipo la vez número `vez` que sale en la semana. */
function montarSesion(tipo, vez, unica, ajustes) {
  const propio = ajustes.tipos[tipo];
  if (propio) {
    const huecos = propio.ejercicios.map((id) => POR_ID[id]).filter((ej) => ej && sirve(ej, ajustes))
      .map((ej, indice) => ({ patron: ej.patron, variante: null, indice, ej }));
    const pesados = huecos.filter((h) => h.ej.rol !== 'accesorio').length;
    return { clave: `tipo:${tipo}`, huecos, pilares: Math.min(2, Math.max(1, pesados)) };
  }
  const { sesiones } = TIPOS[tipo];
  const clave = tipo === 'completo' && unica ? 'completoUnico' : sesiones[vez % sesiones.length];
  const vistos = new Set();
  const huecos = SESIONES[clave].huecos.map(([patron, variante], indice) => {
    const ej = elegir(patron, variante, ajustes);
    if (!ej || vistos.has(ej.id)) return null;
    vistos.add(ej.id);
    return { patron, variante, indice, ej };
  }).filter(Boolean);
  return { clave, huecos, pilares: SESIONES[clave].pilares };
}
const cuantosEjercicios = (tipo, ajustes) => montarSesion(tipo, 0, false, ajustes).huecos.length;

// ---------- Reparto de los ejercicios ----------

function rellenar(dias, montadas, previo, ajustes, objetivos, superEn) {
  const volumen = { ...previo };
  const sesiones = dias.map((d, i) => ({
    ctx: { minutos: d.minutos, ajustes }, clave: montadas[i].clave, pilares: montadas[i].pilares,
    huecos: montadas[i].huecos, items: [], vol: {}, sup: superEn[i],
  }));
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
  // 3. Si sobra tiempo, completar la sesión: más ejercicios y series de lo suyo,
  //    hasta el punto en que otra serie en el mismo día ya casi no aporta.
  for (const s of sesiones) {
    for (let guarda = 0; guarda < 60; guarda += 1) {
      const base = minutosSesion(s.items, s.sup, s.ctx);
      let mejor = null;
      for (const h of s.huecos) {
        const item = s.items.find((x) => x.hueco === h);
        const tope = Math.min(max[h.ej.rol], h.ej.maxSeries || 9);
        if (item && item.series >= tope) continue;
        const n = item ? 1 : 2;
        const [m] = principales(h.ej.id);
        const dia = s.vol[m] || 0;
        if (dia >= 12 || volumen[m] >= objetivos[m] * 1.6 && dia >= 8) continue;
        const total = minutosSesion(simular(s, h, n), s.sup, s.ctx);
        if (total > s.ctx.minutos) continue;
        // Mejor un ejercicio nuevo que otra serie de uno que ya está.
        const nota = ((dia < 8 ? 1 : 0.5) * (item ? 0.8 : 1)) / Math.max(0.5, (total - base) / n);
        if (!mejor || nota > mejor.nota) mejor = { h, n, nota };
      }
      if (!mejor) break;
      poner(s, mejor.h, mejor.n);
    }
  }
  // 4. Qué se ha quedado fuera por tiempo.
  for (const s of sesiones) {
    s.fuera = s.huecos.filter((h) => !s.items.some((x) => x.hueco === h)
      && 2 * valorSerie(h.ej, 0, volumen, s.vol, objetivos, ajustes.objetivo) >= 2 * 0.3)
      .map((h) => h.ej.id);
  }
  return { sesiones, volumen, utilidad };
}

// ---------- Sugerencias ----------

const vacio = () => Object.fromEntries(Object.keys(MUSCULOS).map((m) => [m, 0]));
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// A igualdad de atraso, primero los grupos grandes.
const TAMANO = { pechoTriceps: 1.08, espaldaBiceps: 1.07, pierna: 1.06, hombro: 0.85 };

/** Entre qué tipos se sugiere, según el estilo elegido y los días de la semana. */
function candidatosSugerencia(nDias, usados, ajustes) {
  const valen = (ids) => ids.filter((id) => cuantosEjercicios(id, ajustes) >= 3);
  const grupos = valen(['pechoTriceps', 'espaldaBiceps', 'pierna', 'hombro']);
  const hayGrupos = usados.some((t) => t !== 'completo' && t !== 'torso');
  if (grupos.length < 3 || ajustes.estilo === 'completo') return ['completo'];
  if (ajustes.estilo === 'grupos' || hayGrupos) return grupos;
  return nDias <= 3 ? ['completo'] : nDias === 4 ? ['torso', 'pierna'] : grupos;
}

/**
 * Qué tipo conviene entrenar en `fecha`.
 * lineaTiempo: [{ fecha, volumen, hecha }] entrenos hechos (también de semanas
 * anteriores) y los ya previstos en otros días.
 * Devuelve { tipo, motivo: { clase, musculo, dias, hechas, objetivo } }.
 */
export function sugerirTipo(fecha, nDias, usados, lineaTiempo, ajustes) {
  const objetivos = objetivosSemanales(ajustes, Math.min(6, Math.max(1, nDias)));
  const vol = vacio(); const hecho = vacio(); const ultima = {}; const choca = vacio();
  for (const s of lineaTiempo) {
    const d = diasEntre(s.fecha, fecha); // positivo: antes de `fecha`
    for (const m of Object.keys(MUSCULOS)) {
      const v = s.volumen[m] || 0;
      if (Math.abs(d) <= 6) { vol[m] += v; if (s.hecha) hecho[m] += v; }
      if (v >= 2 && d > 0 && (!ultima[m] || ultima[m].d > d)) ultima[m] = { d, hecha: s.hecha };
      if (Math.abs(d) <= 1 && v >= 3) choca[m] = 1;
    }
  }
  const falta = (m) => Math.max(0, 1 - vol[m] / objetivos[m]);
  let mejor = null;
  for (const tipo of candidatosSugerencia(nDias, usados, ajustes)) {
    const { musculos } = describirTipo(tipo, ajustes);
    let nota = 0; let peso = 0;
    for (const [m, w] of Object.entries(musculos)) {
      const atraso = Math.min(10, ultima[m]?.d ?? 10) / 10;
      nota += w * (falta(m) + 0.35 * atraso - 0.9 * choca[m]);
      peso += w;
    }
    nota = (nota / peso) * (TAMANO[tipo] || 1);
    if (!mejor || nota > mejor.nota + 1e-9) mejor = { tipo, nota, musculos };
  }
  // El motivo habla del músculo principal más atrasado de ese tipo.
  const musculo = Object.entries(mejor.musculos).filter(([, w]) => w >= 1)
    .map(([m]) => m).sort((x, y) => falta(y) - falta(x) || (ultima[y]?.d ?? 99) - (ultima[x]?.d ?? 99))[0];
  const u = ultima[musculo];
  const hechas = Math.round(hecho[musculo]);
  let clase = 'reparto';
  if (mejor.tipo === 'completo') clase = 'completo';
  else if (u?.hecha && u.d >= 5) clase = 'dias';
  else if (hechas > 0) clase = 'series';
  else if (!u && lineaTiempo.some((s) => s.hecha)) clase = 'nunca';
  return { tipo: mejor.tipo, motivo: { clase, musculo, dias: u?.d, hechas, objetivo: objetivos[musculo] } };
}

/** Músculos principales que se repiten el día antes o después de `fecha`. */
export function repetidos(tipo, fecha, lineaTiempo, ajustes) {
  const principalesDeTipo = Object.entries(describirTipo(tipo, ajustes).musculos).filter(([, w]) => w >= 1).map(([m]) => m);
  for (const s of lineaTiempo) {
    const d = diasEntre(s.fecha, fecha);
    if (Math.abs(d) !== 1) continue;
    const m = principalesDeTipo.find((x) => (s.volumen[x] || 0) >= 4);
    if (m) return { musculo: m, fecha: s.fecha, antes: d === 1, hecha: s.hecha };
  }
  return null;
}

/** Volumen aproximado de una sesión suelta, para saber qué cubre un día ya decidido. */
function volumenPrevisto(tipo, minutos, ajustes, objetivos) {
  const { volumen } = rellenar([{ minutos }], [montarSesion(tipo, 0, false, ajustes)], vacio(), ajustes, objetivos, [false]);
  return volumen;
}

/**
 * dias:      [{ fecha: 'AAAA-MM-DD', minutos, tipo }] por entrenar; tipo null = que lo sugiera la app
 * hechas:    [{ fecha, tipo, volumen }] sesiones ya entrenadas esta semana
 * anteriores: lo mismo, de las semanas previas (solo influyen en las sugerencias)
 */
export function planificar(dias, hechas, ajustes, anteriores = []) {
  const nDias = dias.length + hechas.length;
  const objetivos = objetivosSemanales(ajustes, Math.min(6, nDias));
  const previo = vacio();
  for (const h of hechas) for (const m of Object.keys(previo)) previo[m] += h.volumen[m] || 0;
  const pendientes = [...dias].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const linea = lineaDe(pendientes, hechas, anteriores, ajustes, objetivos);
  if (!pendientes.length) return { sesiones: [], volumen: previo, objetivos, linea };

  // 1. Tipo de cada día: el elegido o, si no hay, el sugerido.
  const usados = [...hechas.map((h) => h.tipo), ...pendientes.map((d) => d.tipo).filter(Boolean)];
  const tipos = []; const motivos = [];
  for (const d of pendientes) {
    if (d.tipo && describirTipo(d.tipo, ajustes)) { tipos.push(d.tipo); motivos.push(null); continue; }
    const s = sugerirTipo(d.fecha, nDias, usados, linea, ajustes);
    tipos.push(s.tipo); motivos.push(s.motivo);
    linea.push({ fecha: d.fecha, hecha: false, volumen: volumenPrevisto(s.tipo, d.minutos, ajustes, objetivos) });
  }
  // 2. Ejercicios de cada sesión; si un tipo se repite, se alternan.
  const cuenta = {};
  for (const h of hechas) cuenta[h.tipo] = (cuenta[h.tipo] || 0) + 1;
  const montadas = tipos.map((t) => {
    const vez = cuenta[t] || 0; cuenta[t] = vez + 1;
    return montarSesion(t, vez, nDias === 1, ajustes);
  });
  const nada = pendientes.map(() => false);
  let mejor = rellenar(pendientes, montadas, previo, ajustes, objetivos, nada);
  // 3. Superseries solo en las sesiones a las que les falta tiempo.
  if (ajustes.superseries) {
    const donde = mejor.sesiones.map((s) => s.fuera.length > 0);
    if (donde.some(Boolean)) {
      const r = rellenar(pendientes, montadas, previo, ajustes, objetivos, donde);
      if (r.utilidad > mejor.utilidad) mejor = r;
    }
  }

  return {
    objetivos,
    linea,
    volumen: mejor.volumen,
    sesiones: mejor.sesiones.map((s, i) => ({
      fecha: pendientes[i].fecha,
      minutos: pendientes[i].minutos,
      tipo: tipos[i],
      sugerida: motivos[i],
      plantilla: s.clave,
      nombre: describirTipo(tipos[i], ajustes).nombre,
      previstos: Math.round(minutosSesion(s.items, s.sup, s.ctx)),
      calentamiento: calentamiento(pendientes[i].minutos),
      bloques: describir(s.items, s.sup, s.ctx),
      fuera: s.fuera,
    })).filter((s) => s.bloques.length),
  };
}

/** Lo hecho y lo ya decidido, en una sola lista, para calcular sugerencias. */
export function lineaDe(pendientes, hechas, anteriores, ajustes, objetivos = objetivosSemanales(ajustes, 3)) {
  return [
    ...anteriores.map((s) => ({ fecha: s.fecha, volumen: s.volumen, hecha: true })),
    ...hechas.map((s) => ({ fecha: s.fecha, volumen: s.volumen, hecha: true })),
    ...pendientes.filter((d) => d.tipo && describirTipo(d.tipo, ajustes))
      .map((d) => ({ fecha: d.fecha, hecha: false, volumen: volumenPrevisto(d.tipo, d.minutos, ajustes, objetivos) })),
  ];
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
          hueco: x.hueco?.variante != null ? `${x.hueco.patron}:${x.hueco.variante}` : null,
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
