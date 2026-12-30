// Validación de una copia de seguridad antes de meterla en la app.
import { POR_ID, SESIONES, MATERIAL, MUSCULOS, OBJETIVOS, NIVELES, AJUSTES_INICIALES } from './datos.js';
import { volumenDe } from './planificador.js';

const num = (x, min, max, defecto) => (typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : defecto);
const esFecha = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x));

export function limpiarAjustes(a = {}) {
  const d = structuredClone(AJUSTES_INICIALES);
  const huecoValido = ([k, id]) => {
    const [patron, v] = k.split(':');
    return POR_ID[id] && POR_ID[id].patron === patron && /^\d$/.test(v);
  };
  return {
    objetivo: OBJETIVOS[a.objetivo] ? a.objetivo : d.objetivo,
    nivel: NIVELES[a.nivel] ? a.nivel : d.nivel,
    material: Array.isArray(a.material) ? a.material.filter((m) => MATERIAL[m]) : d.material,
    prioridad: Object.fromEntries(Object.entries(a.prioridad || {}).filter(([m, p]) => MUSCULOS[m] && ['mas', 'menos'].includes(p))),
    excluidos: Array.isArray(a.excluidos) ? a.excluidos.filter((id) => POR_ID[id]) : [],
    cambios: Object.fromEntries(Object.entries(a.cambios || {}).filter(huecoValido)),
    descansos: {
      basico: num(a.descansos?.basico, 30, 300, d.descansos.basico),
      secundario: num(a.descansos?.secundario, 30, 300, d.descansos.secundario),
      accesorio: num(a.descansos?.accesorio, 30, 300, d.descansos.accesorio),
    },
    superseries: a.superseries !== false,
    sonido: a.sonido !== false,
    pesoBarra: num(a.pesoBarra, 0, 50, d.pesoBarra),
    ritmo: num(a.ritmo, 0.75, 1.5, 1),
    configurado: a.configurado === true,
  };
}

function limpiarSesion(s) {
  if (!s || !esFecha(s.fecha) || !Array.isArray(s.ejercicios)) return null;
  const ejercicios = s.ejercicios.filter((x) => POR_ID[x?.id] && Array.isArray(x.series)).map((x) => ({
    id: x.id,
    series: x.series.map((y) => ({ peso: num(y?.peso, 0, 1000, 0), reps: num(y?.reps, 1, 1000, null) })).filter((y) => y.reps),
  })).filter((x) => x.series.length);
  if (!ejercicios.length) return null;
  return {
    id: typeof s.id === 'string' && /^[\w-]{1,60}$/.test(s.id) ? s.id : `${s.fecha}-${Math.random().toString(36).slice(2, 8)}`,
    fecha: s.fecha,
    plantilla: SESIONES[s.plantilla] ? s.plantilla : 'completoUnico',
    minutos: num(s.minutos, 1, 600, 60),
    previstos: num(s.previstos, 0, 600, 0),
    duracion: num(s.duracion, 0, 600, 0),
    ejercicios,
    volumen: volumenDe(ejercicios),
  };
}

export function leerCopia(texto) {
  let c;
  try { c = JSON.parse(texto); } catch { throw new Error('El archivo no es una copia de esta app.'); }
  if (c?.app !== 'entreno' || !Array.isArray(c.sesiones)) throw new Error('El archivo no es una copia de esta app.');
  const semanas = {};
  for (const [k, dias] of Object.entries(c.semanas || {})) {
    if (!esFecha(k) || typeof dias !== 'object' || !dias) continue;
    semanas[k] = Object.fromEntries(Object.entries(dias)
      .filter(([f, m]) => esFecha(f) && num(m, 10, 240, 0)));
  }
  return { ajustes: limpiarAjustes(c.ajustes), semanas, sesiones: c.sesiones.map(limpiarSesion).filter(Boolean) };
}
