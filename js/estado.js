// Estado de la app y datos derivados (plan de la semana, historial, récords).
import * as almacen from './almacen.js';
import { AJUSTES_INICIALES, POR_ID, SESIONES, TIPO_DE_SESION } from './datos.js';
import { planificar, lineaDe, sugerirTipo, repetidos, describirTipo } from './planificador.js';
import { limpiarAjustes, limpiarSemanas } from './copia.js';
import { unaRep } from './progresion.js';

export const E = {
  ajustes: structuredClone(AJUSTES_INICIALES),
  semanas: {},      // lunes -> { fecha: { min, tipo } }; tipo null = que lo sugiera la app
  sesiones: [],     // entrenos guardados, del más antiguo al más reciente
  activa: null,     // entreno en marcha
  copia: null,      // fecha de la última copia de seguridad
  pesos: [],        // peso corporal: [{ fecha, kg }], del más antiguo al más reciente
  marcas: {},       // mejores marcas apuntadas a mano: ejercicio -> { peso, reps, fecha }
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
/** El texto que escribe el usuario (nombres de entrenos) se escapa siempre al pintarlo. */
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export const numero = (n, dec = 2) => {
  const r = Math.round(n * 10 ** dec) / 10 ** dec;
  return String(r).replace('.', ',');
};

// ---------- Carga y guardado ----------
const ordenar = () => E.sesiones.sort((a, b) => (a.fecha === b.fecha ? (a.id < b.id ? -1 : 1) : a.fecha < b.fecha ? -1 : 1));

export async function cargar() {
  const [ajustes, semanas, activa, copia, sesiones, pesos, marcas, aplazado] = await Promise.all([
    almacen.leer('ajustes'), almacen.leer('semanas'), almacen.leer('activa'), almacen.leer('copia'), almacen.leerSesiones(),
    almacen.leer('pesos'), almacen.leer('marcas'), almacen.leer('pesoAplazado'),
  ]);
  if (ajustes) E.ajustes = limpiarAjustes(ajustes);
  E.semanas = limpiarSemanas(semanas);
  E.pesos = pesos || [];
  E.marcas = marcas || {};
  E.pesoAplazado = aplazado || null;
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
export const guardarMarcas = () => almacen.guardar('marcas', E.marcas);
export async function guardarPeso(kg, fecha = hoy()) {
  E.pesos = [...E.pesos.filter((p) => p.fecha !== fecha), { fecha, kg }].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  await almacen.guardar('pesos', E.pesos);
}
export async function borrarPeso(fecha) {
  E.pesos = E.pesos.filter((p) => p.fecha !== fecha);
  await almacen.guardar('pesos', E.pesos);
}
export const aplazarPeso = () => { E.pesoAplazado = hoy(); return almacen.guardar('pesoAplazado', E.pesoAplazado); };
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
export async function ponerDia(fecha, dia) {
  const lunes = lunesDe(fecha);
  const dias = { ...diasDe(lunes).dias };
  if (dia) dias[fecha] = { min: dia.min, tipo: dia.tipo || null }; else delete dias[fecha];
  E.semanas[lunes] = dias;
  await guardarSemanas();
}
export const sesionesDe = (lunes) => E.sesiones.filter((s) => lunesDe(s.fecha) === lunes);

export const tipoDe = (s) => s.tipo || TIPO_DE_SESION[s.plantilla] || 'completo';
export const nombreSesion = (s) => s.nombre || SESIONES[s.plantilla]?.nombre || 'Entreno';
const paraPlan = (s) => ({ fecha: s.fecha, tipo: tipoDe(s), volumen: s.volumen });
/** Entrenos de las dos semanas previas: cuentan para sugerir, no para el volumen de esta. */
const anterioresA = (lunes) => E.sesiones.filter((s) => s.fecha < lunes && s.fecha >= sumarDias(lunes, -14)).map(paraPlan);

function pendientesDe(lunes, sin = null) {
  const h = hoy();
  const conSesion = new Set(sesionesDe(lunes).map((s) => s.fecha));
  return Object.entries(diasDe(lunes).dias).filter(([f]) => f >= h && f !== sin && !conSesion.has(f))
    .map(([fecha, d]) => ({ fecha, minutos: d.min, tipo: d.tipo && describirTipo(d.tipo, E.ajustes) ? d.tipo : null }));
}

let memoria = { clave: null, plan: null };
export function planDe(lunes) {
  const pendientes = pendientesDe(lunes); const hechas = sesionesDe(lunes).map(paraPlan); const antes = anterioresA(lunes);
  const { perfil, sonido, ...influyen } = E.ajustes;
  const clave = JSON.stringify([pendientes, hechas, antes, influyen]);
  if (memoria.clave !== clave) memoria = { clave, plan: planificar(pendientes, hechas, E.ajustes, antes) };
  return memoria.plan;
}

/** Qué conviene entrenar en una fecha, contando lo hecho y lo previsto en los demás días. */
export function sugerenciaPara(fecha) {
  const lunes = lunesDe(fecha);
  const otros = pendientesDe(lunes, fecha); const hechas = sesionesDe(lunes).map(paraPlan);
  const linea = lineaDe(otros, hechas, anterioresA(lunes), E.ajustes);
  const usados = [...hechas.map((h) => h.tipo), ...otros.map((d) => d.tipo).filter(Boolean)];
  return { ...sugerirTipo(fecha, otros.length + hechas.length + 1, usados, linea, E.ajustes), linea };
}
export const repeticionDe = (tipo, fecha) => repetidos(tipo, fecha, sugerenciaPara(fecha).linea, E.ajustes);

// ---------- Perfil ----------
export const pesoActual = () => E.pesos.at(-1)?.kg ?? null;
export function perfil() {
  const { tabla, altura, nacimiento } = E.ajustes.perfil;
  return { tabla, altura, edad: nacimiento ? new Date().getFullYear() - nacimiento : null };
}
/** Toca preguntar el peso: nunca se ha apuntado o hace dos semanas o más. */
export function tocaPeso() {
  const limite = sumarDias(hoy(), -14);
  if (E.pesoAplazado && E.pesoAplazado > limite) return false;
  return !E.pesos.length || E.pesos.at(-1).fecha <= limite;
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
