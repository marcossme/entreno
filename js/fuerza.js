// Valoración de la fuerza frente a datos publicados. Funciones puras.
//
// Dos referencias, porque ninguna sirve para todo:
// 1. Población general: press de banca dividido por el peso corporal, por edad y sexo.
//    The Cooper Institute, Physical Fitness Assessments and Norms (2013). Medido en máquina.
// 2. Quienes compiten en powerlifting: sentadilla, banca y peso muerto por categoría de peso.
//    van den Hoek y otros, J Sci Med Sport 2024;27(10):734-742 (CC BY 4.0). 809.986 marcas.
//
// Para la altura no hay tablas publicadas de estos ejercicios. Se estima lo que pesa de
// media en España alguien de esa altura, edad y sexo (IMC medio del estudio ENE-COVID,
// AESAN/ISCIII 2023, tabla 19) y se aplica a ese peso la tabla de población general.

import { unaRep } from './progresion.js';

export const TABLAS = { h: 'Hombres', m: 'Mujeres' };
export const LEVANTAMIENTOS = ['banca', 'sentadilla', 'peso-muerto'];

const PC_GENERAL = [5, 25, 50, 75, 95];
const GENERAL = { // edad mínima del grupo -> veces el peso corporal
  h: [[20, [0.72, 0.90, 1.06, 1.26, 1.63]], [30, [0.65, 0.81, 0.93, 1.08, 1.35]], [40, [0.59, 0.74, 0.84, 0.96, 1.20]], [50, [0.53, 0.66, 0.75, 0.87, 1.05]], [60, [0.49, 0.60, 0.68, 0.79, 0.94]]],
  m: [[20, [0.44, 0.53, 0.65, 0.77, 1.01]], [30, [0.39, 0.49, 0.57, 0.65, 0.82]], [40, [0.35, 0.45, 0.52, 0.60, 0.77]], [50, [0.31, 0.41, 0.46, 0.53, 0.68]], [60, [0.26, 0.39, 0.45, 0.53, 0.72]]],
};

const PC_COMPITE = [10, 30, 50, 70, 90];
// [peso máximo de la categoría, sentadilla, banca, peso muerto]
const COMPITE = {
  h: [
    [53, [1.13, 1.44, 1.64, 1.89, 2.27], [0.76, 0.94, 1.08, 1.23, 1.51], [1.55, 1.88, 2.12, 2.38, 2.77]],
    [59, [1.46, 1.86, 2.18, 2.50, 2.95], [1.03, 1.31, 1.54, 1.79, 2.29], [1.90, 2.38, 2.71, 3.06, 3.49]],
    [66, [1.59, 2.02, 2.30, 2.58, 2.95], [1.09, 1.37, 1.56, 1.76, 2.06], [2.03, 2.50, 2.80, 3.08, 3.47]],
    [74, [1.69, 2.08, 2.33, 2.57, 2.91], [1.15, 1.41, 1.58, 1.75, 2.01], [2.10, 2.51, 2.77, 3.02, 3.38]],
    [83, [1.71, 2.06, 2.29, 2.51, 2.83], [1.16, 1.40, 1.56, 1.72, 1.96], [2.08, 2.44, 2.68, 2.91, 3.24]],
    [93, [1.66, 2.00, 2.20, 2.41, 2.72], [1.14, 1.36, 1.52, 1.67, 1.89], [1.99, 2.32, 2.54, 2.75, 3.06]],
    [105, [1.58, 1.90, 2.10, 2.30, 2.59], [1.09, 1.31, 1.46, 1.61, 1.83], [1.86, 2.18, 2.38, 2.58, 2.87]],
    [120, [1.47, 1.78, 1.98, 2.17, 2.45], [1.02, 1.26, 1.40, 1.54, 1.75], [1.69, 2.00, 2.18, 2.37, 2.64]],
    [Infinity, [1.25, 1.58, 1.78, 1.97, 2.24], [0.87, 1.11, 1.26, 1.40, 1.59], [1.38, 1.70, 1.89, 2.08, 2.33]],
  ],
  m: [
    [43, [1.00, 1.23, 1.43, 1.64, 2.01], [0.63, 0.76, 0.87, 1.00, 1.25], [1.33, 1.65, 1.87, 2.09, 2.48]],
    [47, [1.22, 1.55, 1.79, 2.05, 2.40], [0.74, 0.91, 1.07, 1.24, 1.58], [1.64, 2.03, 2.29, 2.57, 2.96]],
    [52, [1.27, 1.59, 1.80, 2.03, 2.39], [0.74, 0.91, 1.04, 1.19, 1.45], [1.66, 2.00, 2.25, 2.50, 2.88]],
    [57, [1.26, 1.57, 1.78, 1.99, 2.32], [0.72, 0.89, 1.02, 1.16, 1.40], [1.64, 1.97, 2.20, 2.44, 2.77]],
    [63, [1.22, 1.52, 1.73, 1.93, 2.24], [0.70, 0.86, 0.98, 1.12, 1.33], [1.59, 1.89, 2.10, 2.33, 2.65]],
    [69, [1.18, 1.47, 1.67, 1.86, 2.16], [0.67, 0.82, 0.93, 1.06, 1.27], [1.52, 1.80, 2.01, 2.21, 2.52]],
    [76, [1.15, 1.43, 1.62, 1.82, 2.10], [0.64, 0.79, 0.90, 1.03, 1.24], [1.46, 1.73, 1.93, 2.13, 2.42]],
    [84, [1.06, 1.32, 1.51, 1.69, 1.97], [0.60, 0.73, 0.84, 0.96, 1.15], [1.36, 1.61, 1.78, 1.96, 2.23]],
    [Infinity, [0.85, 1.11, 1.29, 1.47, 1.73], [0.50, 0.61, 0.70, 0.80, 0.98], [1.07, 1.31, 1.47, 1.65, 1.90]],
  ],
};
const COLUMNA = { sentadilla: 1, banca: 2, 'peso-muerto': 3 };

// IMC medio en España por edad mínima del grupo: [hombres, mujeres].
const IMC = [[18, 23.8, 22.6], [25, 25.0, 23.9], [30, 26.0, 24.5], [35, 26.4, 24.9], [40, 27.0, 25.0], [45, 27.2, 25.6], [50, 27.7, 26.1], [55, 27.9, 26.5], [60, 28.1, 26.9], [65, 27.9, 27.3], [70, 28.1, 27.3], [75, 27.6, 27.9], [80, 27.6, 27.7], [85, 27.0, 27.0], [90, 26.2, 26.3]];

/** Percentil por interpolación. Fuera de la tabla devuelve el extremo y lo avisa. */
export function percentil(valor, pcs, valores) {
  if (valor < valores[0]) return { p: pcs[0], fuera: 'debajo' };
  if (valor > valores[valores.length - 1]) return { p: pcs[pcs.length - 1], fuera: 'encima' };
  const i = Math.max(1, valores.findIndex((v) => valor <= v));
  const t = (valor - valores[i - 1]) / (valores[i] - valores[i - 1]);
  return { p: Math.round(pcs[i - 1] + t * (pcs[i] - pcs[i - 1])), fuera: null };
}

const grupo = (tabla, edad) => [...tabla].reverse().find(([min]) => edad >= min);

/** Peso medio en España de alguien de esa altura, edad y sexo. */
export function pesoMedio(altura, edad, tabla) {
  const g = grupo(IMC, edad);
  return g && altura ? g[tabla === 'h' ? 1 : 2] * (altura / 100) ** 2 : null;
}

const comparar = (kilos, base, pcs, veces) => {
  const escala = veces.map((v, i) => ({ p: pcs[i], kg: v * base }));
  return { ...percentil(kilos, pcs, escala.map((e) => e.kg)), escala, media: escala[2].kg };
};

/**
 * perfil: { tabla: 'h'|'m', altura (cm)|null, edad|null }, peso en kg, kilos = máximo a una repetición.
 * Devuelve las comparaciones posibles con los datos que haya.
 */
export function valorar(id, kilos, peso, perfil) {
  const { tabla, altura, edad } = perfil;
  if (!tabla || !peso || !kilos) return null;
  const clases = COMPITE[tabla];
  const i = clases.findIndex(([max]) => peso <= max);
  const compite = {
    ...comparar(kilos, peso, PC_COMPITE, clases[i][COLUMNA[id]]),
    desde: i ? clases[i - 1][0] : null, hasta: Number.isFinite(clases[i][0]) ? clases[i][0] : null,
  };
  const salida = { veces: kilos / peso, compite, porPeso: null, porAltura: null, edadDesde: null };
  if (id === 'banca' && edad >= 20) {
    const [min, veces] = grupo(GENERAL[tabla], edad);
    salida.edadDesde = min;
    salida.porPeso = comparar(kilos, peso, PC_GENERAL, veces);
    const medio = pesoMedio(altura, edad, tabla);
    if (medio) salida.porAltura = { ...comparar(kilos, medio, PC_GENERAL, veces), pesoMedio: medio };
  }
  return salida;
}

/** Mejor marca reciente: series de 1 a 10 repeticiones, donde la estimación es fiable. */
export function mejorMarca(historial, manual, hoy, dias = 90) {
  const todas = historial.flatMap((h) => h.series.map((s) => ({ ...s, fecha: h.fecha })))
    .concat(manual ? [manual] : []).filter((s) => s.peso > 0 && s.reps >= 1 && s.reps <= 10);
  const recientes = todas.filter((s) => (Date.parse(hoy) - Date.parse(s.fecha)) / 864e5 <= dias);
  const lista = recientes.length ? recientes : todas;
  return lista.reduce((a, s) => { const kilos = unaRep(s.peso, s.reps); return !a || kilos > a.kilos ? { ...s, kilos } : a; }, null);
}
