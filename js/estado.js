// Estado de la app y datos derivados (plan de la semana, historial, récords).
import * as almacen from './almacen.js';
import { AJUSTES_INICIALES, POR_ID } from './datos.js';
import { planificar } from './planificador.js';
import { limpiarAjustes } from './copia.js';
import { unaRep } from './progresion.js';

export const E = {
  ajustes: structuredClone(AJUSTES_INICIALES),
  semanas: {},      // lunes -> { fecha: minutos }
  sesiones: [],     // entrenos guardados, del más antiguo al más reciente
  activa: null,     // entreno en marcha
  copia: null,      // fecha de la última copia de seguridad
};

// ---------- Fechas (siempre hora local) ----------
const dos = (n) => String(n).padStart(2, '0');
export const aTexto = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const aFecha = (t) => { const [a, m, d] = t.split('-').map(Number); return new Date(a, m - 1, d, 12); };
export const hoy = () => aTexto(new Date());
export const sumarDias = (t, n) => { const d = aFecha(t); d.setDate(d.getDate() + n); return aTexto(d); };
export const lunesDe = (t) => sumarDias(t, -((aFecha(t).getDay() + 6) % 7));
export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const nombreDia = (t) => DIAS[(aFecha(t).getDay() + 6) % 7];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const mes = (t) => MESES[aFecha(t).getMonth()];
export const diaMes = (t) => `${aFecha(t).getDate()} de ${mes(t)}`;
export const corta = (t) => `${aFecha(t).getDate()} ${mes(t).slice(0, 3)}`;
export const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export const numero = (n, dec = 2) => {
  const r = Math.round(n * 10 ** dec) / 10 ** dec;
  return String(r).replace('.', ',');
};

// ---------- Carga y guardado ----------
const ordenar = () => E.sesiones.sort((a, b) => (a.fecha === b.fecha ? (a.id < b.id ? -1 : 1) : a.fecha < b.fecha ? -1 : 1));

export async function cargar() {
  const [ajustes, semanas, activa, copia, sesiones] = await Promise.all([
    almacen.leer('ajustes'), almacen.leer('semanas'), almacen.leer('activa'), almacen.leer('copia'), almacen.leerSesiones(),
  ]);
  if (ajustes) E.ajustes = limpiarAjustes(ajustes);
  E.semanas = semanas || {};
  E.activa = activa || null;
  E.copia = copia || null;
  E.sesiones = sesiones || [];
  ordenar();
}
export const guardarAjustes = () => almacen.guardar('ajustes', E.ajustes);
export const guardarSemanas = () => almacen.guardar('semanas', E.semanas);
export const guardarActiva = () => (E.activa ? almacen.guardar('activa', E.activa) : almacen.borrar('activa'));
export async function guardarSesion(s) {
  await almacen.guardarSesion(s);
  E.sesiones = [...E.sesiones.filter((x) => x.id !== s.id), s];
  ordenar();
}
export async function borrarSesion(id) {
  await almacen.borrarSesion(id);
  E.sesiones = E.sesiones.filter((x) => x.id !== id);
}
export async function restaurar(copia) {
  await almacen.reemplazarTodo(copia);
  E.activa = null;
  await cargar();
}
export const marcarCopia = () => { E.copia = hoy(); return almacen.guardar('copia', E.copia); };

// ---------- Semana ----------
/** Días elegidos de una semana. Si aún no se ha tocado, repite los de la última. */
export function diasDe(lunes) {
  if (E.semanas[lunes]) return { dias: E.semanas[lunes], repetida: false };
  const previa = Object.keys(E.semanas).filter((k) => k < lunes && Object.keys(E.semanas[k]).length).sort().pop();
  if (!previa) return { dias: {}, repetida: false };
  const salto = Math.round((aFecha(lunes) - aFecha(previa)) / 864e5);
  return {
    dias: Object.fromEntries(Object.entries(E.semanas[previa]).map(([f, m]) => [sumarDias(f, salto), m])),
    repetida: true,
  };
}
export async function ponerDia(fecha, minutos) {
  const lunes = lunesDe(fecha);
  const dias = { ...diasDe(lunes).dias };
  if (minutos) dias[fecha] = minutos; else delete dias[fecha];
  E.semanas[lunes] = dias;
  await guardarSemanas();
}
export const sesionesDe = (lunes) => E.sesiones.filter((s) => lunesDe(s.fecha) === lunes);

let memoria = { clave: null, plan: null };
export function planDe(lunes) {
  const { dias } = diasDe(lunes);
  const hechas = sesionesDe(lunes);
  const conSesion = new Set(hechas.map((s) => s.fecha));
  const h = hoy();
  const pendientes = Object.entries(dias).filter(([f]) => f >= h && !conSesion.has(f))
    .map(([fecha, minutos]) => ({ fecha, minutos }));
  const clave = JSON.stringify([pendientes, hechas.map((s) => [s.fecha, s.plantilla, s.volumen]), E.ajustes]);
  if (memoria.clave !== clave) memoria = { clave, plan: planificar(pendientes, hechas, E.ajustes) };
  return memoria.plan;
}

// ---------- Historial ----------
/** Series de un ejercicio, lo más reciente primero. */
export function historialDe(id, antesDe = null) {
  const salida = [];
  for (let i = E.sesiones.length - 1; i >= 0; i -= 1) {
    const s = E.sesiones[i];
    if (antesDe && (s.fecha > antesDe.fecha || (s.fecha === antesDe.fecha && s.id >= antesDe.id))) continue;
    const series = s.ejercicios.filter((x) => x.id === id).flatMap((x) => x.series);
    if (series.length) salida.push({ fecha: s.fecha, sesion: s.id, series });
  }
  return salida;
}

/** Cómo se mide el progreso de un ejercicio: fuerza estimada, repeticiones o segundos. */
export function medida(id, historial) {
  const ej = POR_ID[id];
  if (ej.tiempo) return { nombre: 'Mejor tiempo', unidad: 's', de: (s) => s.reps };
  if (ej.corporal && !historial.some((h) => h.series.some((s) => s.peso > 0))) {
    return { nombre: 'Más repeticiones en una serie', unidad: 'rep.', de: (s) => s.reps };
  }
  return { nombre: 'Fuerza estimada', unidad: 'kg', de: (s) => unaRep(s.peso, s.reps) };
}
export function mejorSerie(series, m) {
  return series.reduce((a, s) => (!a || m.de(s) > m.de(a) ? s : a), null);
}

export function recordsDe(sesion) {
  const salida = [];
  for (const x of sesion.ejercicios) {
    const antes = historialDe(x.id, sesion);
    if (!antes.length) continue;
    const m = medida(x.id, [...antes, { series: x.series }]);
    const previo = Math.max(...antes.flatMap((h) => h.series.map(m.de)));
    const mejor = mejorSerie(x.series, m);
    if (previo > 0 && m.de(mejor) > previo + 0.01) salida.push({ id: x.id, serie: mejor, valor: m.de(mejor), previo, m });
  }
  return salida;
}
