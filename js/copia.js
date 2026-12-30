// Validación de una copia de seguridad antes de meterla en la app.
import {
  POR_ID, SESIONES, TIPOS, ESTILOS, MATERIAL, MUSCULOS, OBJETIVOS, NIVELES, AJUSTES_INICIALES,
} from './datos.js';
import { volumenDe } from './planificador.js';

const num = (x, min, max, defecto) => (typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : defecto);
const esFecha = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x));

const ID_TIPO = /^[\w-]{1,40}$/;
const texto = (t, max = 40) => (typeof t === 'string' ? t.trim().slice(0, max) : '');

function limpiarTipos(tipos) {
  const salida = {};
  for (const [id, t] of Object.entries(tipos || {})) {
    if (!ID_TIPO.test(id) || !Array.isArray(t?.ejercicios)) continue;
    const ejercicios = [...new Set(t.ejercicios.filter((x) => POR_ID[x]))];
    const nombre = texto(t.nombre) || TIPOS[id]?.nombre || 'Mi entrenamiento';
    if (ejercicios.length) salida[id] = { nombre, ejercicios };
  }
  return salida;
}

/** Acepta también el formato antiguo, en el que cada día eran solo los minutos. */
export function limpiarSemanas(semanas) {
  const salida = {};
  for (const [k, dias] of Object.entries(semanas || {})) {
    if (!esFecha(k) || typeof dias !== 'object' || !dias) continue;
    salida[k] = {};
    for (const [f, d] of Object.entries(dias)) {
      const min = num(typeof d === 'number' ? d : d?.min, 10, 240, 0);
      if (esFecha(f) && min) salida[k][f] = { min, tipo: typeof d?.tipo === 'string' && ID_TIPO.test(d.tipo) ? d.tipo : null };
    }
  }
  return salida;
}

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
    estilo: ESTILOS[a.estilo] ? a.estilo : d.estilo,
    tipos: limpiarTipos(a.tipos),
    perfil: {
      tabla: ['h', 'm'].includes(a.perfil?.tabla) ? a.perfil.tabla : null,
      altura: num(a.perfil?.altura, 100, 250, null),
      nacimiento: num(a.perfil?.nacimiento, 1900, 2100, null),
    },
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
    plantilla: SESIONES[s.plantilla] || /^tipo:[\w-]{1,40}$/.test(s.plantilla) ? s.plantilla : 'completoUnico',
    ...(typeof s.tipo === 'string' && ID_TIPO.test(s.tipo) ? { tipo: s.tipo } : {}),
    ...(texto(s.nombre) ? { nombre: texto(s.nombre) } : {}),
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
  const pesos = (Array.isArray(c.pesos) ? c.pesos : []).filter((p) => esFecha(p?.fecha) && num(p.kg, 25, 350, 0))
    .map((p) => ({ fecha: p.fecha, kg: p.kg })).sort((x, y) => (x.fecha < y.fecha ? -1 : 1));
  const marcas = Object.fromEntries(Object.entries(c.marcas || {})
    .filter(([id, m]) => POR_ID[id] && esFecha(m?.fecha) && num(m.peso, 1, 1000, 0) && num(m.reps, 1, 30, 0))
    .map(([id, m]) => [id, { peso: m.peso, reps: Math.round(m.reps), fecha: m.fecha }]));
  return {
    ajustes: limpiarAjustes(c.ajustes), semanas: limpiarSemanas(c.semanas), pesos, marcas,
    sesiones: c.sesiones.map(limpiarSesion).filter(Boolean),
  };
}
