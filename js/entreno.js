// Entreno en marcha: qué serie toca, descanso, recortes y guardado.
import { E, guardarActiva, guardarSesion, historialDe, hoy, planDe, lunesDe, diasDe, ponerDia } from './estado.js';
import { POR_ID } from './datos.js';
import { sugerencia } from './progresion.js';
import {
  recortar, minutosRestantes, volumenDe, nuevoRitmo, calentamiento, rangoRepeticiones, descanso,
} from './planificador.js';

export function prepararItem(it) {
  const ej = POR_ID[it.id];
  const s = sugerencia(ej, it.reps, historialDe(it.id), hoy(), E.marcas[it.id]);
  return { ...it, registros: [], hechas: 0, peso: s.peso, objetivo: s.reps, nota: s.texto };
}

export async function empezar(fecha) {
  const plan = planDe(lunesDe(fecha)).sesiones.find((s) => s.fecha === fecha);
  if (!plan) return false;
  E.activa = {
    id: `${hoy()}-${Date.now().toString(36)}`, fecha: hoy(), prevista: fecha, plantilla: plan.plantilla, tipo: plan.tipo, nombre: plan.nombre,
    minutos: plan.minutos, calentamiento: plan.calentamiento, previstos: plan.previstos, inicio: Date.now(), bloque: 0, descanso: null,
    bloques: plan.bloques.map((b) => ({ ...b, items: b.items.map(prepararItem) })),
  };
  // Si se entrena hoy lo que estaba previsto para otro día, ese día se mueve a hoy.
  if (fecha !== hoy()) {
    await ponerDia(fecha, null);
    if (!diasDe(lunesDe(hoy())).dias[hoy()]) await ponerDia(hoy(), { min: plan.minutos, tipo: plan.tipo });
  }
  await guardarActiva();
  return true;
}

export const pendiente = (it) => it.registros.length < it.series;

/** En una superserie se alterna: toca el que lleva menos series hechas. */
export function itemActual(a = E.activa) {
  const b = a.bloques[a.bloque];
  if (!b) return null;
  if (a.elegido != null && b.items[a.elegido] && pendiente(b.items[a.elegido])) return b.items[a.elegido];
  const quedan = b.items.filter(pendiente);
  if (!quedan.length) return b.items[0];
  return quedan.reduce((m, x) => (x.registros.length < m.registros.length ? x : m));
}

function siguienteBloque(a) {
  const n = a.bloques.length;
  for (let k = 1; k <= n; k += 1) {
    const i = (a.bloque + k) % n;
    if (a.bloques[i].items.some(pendiente)) return i;
  }
  return -1;
}
export const todoHecho = (a = E.activa) => !a.bloques.some((b) => b.items.some(pendiente));

export async function registrar(peso, reps) {
  const a = E.activa; const b = a.bloques[a.bloque]; const it = itemActual(a);
  it.registros.push({ peso, reps });
  it.hechas = it.registros.length;
  it.peso = peso;
  a.elegido = null;
  const otro = b.items.find((x) => x !== it);
  const cambio = otro && pendiente(otro) && otro.registros.length < it.registros.length;
  if (!b.items.some(pendiente)) {
    const sig = siguienteBloque(a);
    if (sig >= 0) a.bloque = sig;
  }
  if (todoHecho(a) || cambio) a.descanso = null;
  else a.descanso = { inicio: Date.now(), fin: Date.now() + it.descanso * 1000 };
  await guardarActiva();
}

export async function alargarDescanso(seg) {
  const d = E.activa?.descanso; if (!d) return;
  d.fin = Math.max(Date.now(), d.fin) + seg * 1000;
  d.avisado = false;
  await guardarActiva();
}
export async function saltarDescanso() { if (E.activa) { E.activa.descanso = null; await guardarActiva(); } }

export const transcurridos = (a = E.activa) => (Date.now() - a.inicio) / 60000;
export function restantes(a = E.activa) {
  const cal = a.bloques.some((b) => b.items.some((x) => x.registros.length)) ? 0 : Math.max(0, a.calentamiento * E.ajustes.ritmo - transcurridos(a));
  return cal + minutosRestantes(a.bloques, E.ajustes, a.minutos);
}

/** Deja el entreno en `minutos` y devuelve qué ha cambiado. */
export async function ajustarA(minutos) {
  const a = E.activa;
  const antes = a.bloques.flatMap((b) => b.items);
  const cal = restantes(a) - minutosRestantes(a.bloques, E.ajustes, a.minutos);
  const nuevos = recortar(a.bloques, Math.max(0, minutos - cal), E.ajustes, a.minutos);
  const despues = nuevos.flatMap((b) => b.items);
  const quitados = []; const recortados = [];
  antes.forEach((x, i) => {
    if (despues[i].series === x.series) return;
    (despues[i].series === 0 ? quitados : recortados).push(POR_ID[x.id].nombre);
  });
  a.bloques = nuevos.map((b) => ({ ...b, items: b.items.filter((x) => x.series > 0) })).filter((b) => b.items.length);
  a.elegido = null;
  if (!a.bloques.length) a.bloque = 0;
  else {
    a.bloque = Math.min(a.bloque, a.bloques.length - 1);
    if (!a.bloques[a.bloque].items.some(pendiente)) a.bloque = Math.max(0, siguienteBloque(a));
  }
  await guardarActiva();
  return { quitados, recortados };
}

export async function cambiarEjercicio(b, i, id) {
  const it = E.activa.bloques[b].items[i];
  const nuevo = prepararItem({ ...it, id, series: Math.max(1, it.series - it.registros.length), reps: rangoRepeticiones(POR_ID[id], E.ajustes.objetivo), descanso: descanso(POR_ID[id], E.ajustes, E.activa.minutos) });
  if (it.registros.length) {
    // Lo que ya hiciste se queda apuntado en su ejercicio.
    it.series = it.registros.length;
    E.activa.bloques.splice(b + 1, 0, { superserie: false, minutos: E.activa.bloques[b].minutos / 2, items: [nuevo] });
    E.activa.bloque = b + 1;
  } else E.activa.bloques[b].items[i] = nuevo;
  E.activa.elegido = null;
  await guardarActiva();
}

export async function anadirEjercicio(id) {
  const ej = POR_ID[id]; const a = E.activa;
  a.bloques.push({
    superserie: false, minutos: 6,
    items: [prepararItem({ id, series: 3, reps: rangoRepeticiones(ej, E.ajustes.objetivo), descanso: descanso(ej, E.ajustes, a.minutos), hueco: null })],
  });
  a.bloque = a.bloques.length - 1;
  a.elegido = null;
  await guardarActiva();
}

export async function terminar() {
  const a = E.activa;
  const items = a.bloques.flatMap((b) => b.items).filter((x) => x.registros.length);
  if (!items.length) { E.activa = null; await guardarActiva(); return null; }
  const juntos = new Map();
  for (const x of items) juntos.set(x.id, [...(juntos.get(x.id) || []), ...x.registros]);
  const ejercicios = [...juntos].map(([id, series]) => ({ id, series }));
  const duracion = Math.max(1, Math.round(transcurridos(a)));
  // Comparar solo lo que se ha hecho de verdad, para que la estimación aprenda bien.
  const hecho = a.bloques.map((b) => ({ ...b, items: b.items.map((x) => ({ id: x.id, series: x.registros.length, hechas: 0 })) }));
  const estimado = calentamiento(a.minutos) * E.ajustes.ritmo + minutosRestantes(hecho, E.ajustes, a.minutos);
  const sesion = {
    id: a.id, fecha: a.fecha, plantilla: a.plantilla, tipo: a.tipo || null, nombre: a.nombre, minutos: a.minutos, previstos: Math.round(estimado), duracion,
    ejercicios, volumen: volumenDe(ejercicios),
  };
  await guardarSesion(sesion);
  if (!diasDe(lunesDe(a.fecha)).dias[a.fecha]) await ponerDia(a.fecha, { min: a.minutos, tipo: a.tipo });
  const ritmo = nuevoRitmo(E.ajustes.ritmo, estimado, duracion);
  E.activa = null;
  await guardarActiva();
  return { sesion, ritmo };
}

export async function descartar() { E.activa = null; await guardarActiva(); }

// ---------- Aviso de fin de descanso ----------
let audio;
export function prepararSonido() {
  if (E.ajustes.sonido === false) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'transient'; // suena por encima de tu música sin cortarla
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
  } catch { /* sin sonido */ }
}
export function pitar() {
  navigator.vibrate?.(200);
  if (!audio || E.ajustes.sonido === false) return;
  for (const [t, f] of [[0, 740], [0.18, 740], [0.36, 990]]) {
    const o = audio.createOscillator(); const g = audio.createGain();
    o.frequency.value = f; o.connect(g); g.connect(audio.destination);
    const t0 = audio.currentTime + t;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
    o.start(t0); o.stop(t0 + 0.17);
  }
}

let bloqueo;
export async function pantallaEncendida(si) {
  try {
    if (si && !bloqueo && document.visibilityState === 'visible' && navigator.wakeLock) {
      bloqueo = await navigator.wakeLock.request('screen');
      bloqueo.addEventListener('release', () => { bloqueo = null; });
    } else if (!si && bloqueo) { await bloqueo.release(); bloqueo = null; }
  } catch { bloqueo = null; }
}
