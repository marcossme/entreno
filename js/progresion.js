// Qué peso y repeticiones tocan hoy, según lo que hiciste la última vez.
import { DISCOS } from './datos.js';

export const redondear = (peso, paso) => Math.max(0, Math.round(peso / paso) * paso);
const limpio = (n) => Math.round(n * 100) / 100;

/** Fuerza estimada: el peso máximo que podrías levantar una sola vez (Epley). */
export function unaRep(peso, reps) {
  if (!peso || !reps) return 0;
  return reps === 1 ? peso : peso * (1 + Math.min(reps, 20) / 30);
}

export function pesoDeTrabajo(series) {
  const cuenta = new Map();
  for (const s of series) cuenta.set(s.peso, (cuenta.get(s.peso) || 0) + 1);
  return [...cuenta.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
}

const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const kg = (n) => `${String(limpio(n)).replace('.', ',')} kg`;

/**
 * historial: [{ fecha, series: [{peso, reps}] }] de ese ejercicio, lo más reciente primero.
 * Doble progresión: primero se suman repeticiones, y al completar el rango sube el peso.
 */
export function sugerencia(ej, [min, max], historial, hoy, marca = null) {
  const ultima = historial.find((h) => h.series.length);
  if (!ultima) {
    if (marca && !ej.corporal && !ej.tiempo) {
      // Peso con el que saldría el centro del rango dejando un par de repeticiones de margen.
      const p = limpio(redondear(unaRep(marca.peso, marca.reps) / (1 + ((min + max) / 2 + 2) / 30), ej.paso));
      return { peso: p, reps: min, tipo: 'primera', texto: `Por tu marca de ${kg(marca.peso)} × ${marca.reps}, empieza con ${kg(p)}.` };
    }
    if (ej.tiempo) return { peso: 0, reps: min, tipo: 'primera', texto: `Primera vez: aguanta ${min} segundos con buena postura.` };
    if (ej.corporal) return { peso: 0, reps: min, tipo: 'primera', texto: 'Primera vez: hazlo sin lastre y para cuando te queden unas 2 repeticiones.' };
    return { peso: null, reps: min, tipo: 'primera', texto: 'Primera vez: elige un peso con el que te sobren unas 2 repeticiones.' };
  }
  const peso = pesoDeTrabajo(ultima.series);
  const enPeso = ultima.series.filter((s) => s.peso === peso);
  const peor = Math.min(...enPeso.map((s) => s.reps));
  const parado = dias(ultima.fecha, hoy);

  if (ej.tiempo) {
    const reps = peor >= max ? max : Math.min(max, peor + ej.paso);
    return { peso, reps, tipo: peor >= max ? 'mantener' : 'reps', texto: peor >= max ? `Ya aguantas ${max} segundos. Añade peso si te resulta fácil.` : `La última vez aguantaste ${peor} segundos. Busca ${reps}.` };
  }
  if (parado > 21 && peso > 0) {
    const p = limpio(redondear(peso * 0.9, ej.paso));
    return { peso: p, reps: min, tipo: 'bajar', texto: `Llevas ${parado} días sin hacerlo. Empieza con ${kg(p)} y recupera el ritmo.` };
  }
  if (enPeso.length >= 2 && peor >= max) {
    if (ej.corporal && peso === 0 && ej.rol !== 'basico') {
      return { peso, reps: peor + 1, tipo: 'reps', texto: `Hiciste ${peor} en todas las series. Busca ${peor + 1}, o añade lastre.` };
    }
    const p = limpio(peso + ej.paso);
    return { peso: p, reps: min, tipo: 'subir', texto: ej.corporal && peso === 0 ? `Completaste ${max} en todas las series. Añade ${kg(p)} de lastre.` : `Completaste ${max} en todas las series. Sube a ${kg(p)}.` };
  }
  const previa = historial.filter((h) => h.series.length)[1];
  const flojo = (h) => {
    const s = h.series.filter((x) => x.peso === peso);
    return s.length > 0 && s.reduce((a, x) => a + x.reps, 0) / s.length < min;
  };
  if (peso > 0 && flojo(ultima) && previa && flojo(previa)) {
    const p = limpio(redondear(peso * 0.93, ej.paso));
    return { peso: p < peso ? p : limpio(Math.max(0, peso - ej.paso)), reps: max, tipo: 'bajar', texto: `Dos veces por debajo de ${min} repeticiones. Baja a ${kg(p < peso ? p : Math.max(0, peso - ej.paso))} y vuelve a subir.` };
  }
  const reps = Math.min(max, Math.max(min, peor + 1));
  const con = peso > 0 ? `con ${kg(peso)}` : 'sin lastre';
  return { peso, reps, tipo: 'reps', texto: `La última vez, ${enPeso.map((s) => s.reps).join(', ')} ${con}. Busca ${reps} en cada serie.` };
}

/** Discos por lado para llegar a un peso con barra. */
export function discosPorLado(peso, barra) {
  let resto = (peso - barra) / 2;
  if (!(resto > 0)) return { discos: [], falta: resto < 0 ? limpio(resto * 2) : 0 };
  const discos = [];
  for (const d of DISCOS) {
    while (resto >= d - 1e-9) { discos.push(d); resto -= d; }
  }
  return { discos, falta: limpio(resto * 2) };
}
