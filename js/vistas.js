// Pantallas. Cada función devuelve HTML; los toques los atiende app.js.
import {
  E, hoy, lunesDe, sumarDias, nombreDia, diaMes, corta, mes, mayus, esc, numero, aFecha, diasDe, planDe, sesionesDe,
  historialDe, medida, mejorSerie, recordsDe, nombreSesion, sugerenciaPara, repeticionDe, pesoActual, perfil, tocaPeso,
} from './estado.js';
import {
  POR_ID, EJERCICIOS, PATRONES, ROLES, MUSCULOS, MATERIAL, OBJETIVOS, NIVELES, ESTILOS, TIPOS,
} from './datos.js';
import { barraSesion, discosBarra, volumenMusculos, linea, columnas, escalaFuerza } from './graficas.js';
import { sugerencia } from './progresion.js';
import { tiposDisponibles, describirTipo, ejerciciosDeTipo } from './planificador.js';
import { valorar, mejorMarca, TABLAS, LEVANTAMIENTOS } from './fuerza.js';
import { itemActual, pendiente, restantes, transcurridos, todoHecho } from './entreno.js';

const I = (d) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONO = {
  atras: I('<path d="m15 5-7 7 7 7"/>'), delante: I('<path d="m9 5 7 7-7 7"/>'),
  cerrar: I('<path d="M6 6l12 12M18 6 6 18"/>'), hecho: I('<path d="m5 13 4.5 4.5L19 7"/>'),
  semana: I('<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>'),
  progreso: I('<path d="M4 19h16M5 15l4.5-5 3.5 3 6-7"/>'),
  subir: I('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  historial: I('<path d="M5 6h14M5 12h14M5 18h9"/>'),
  ajustes: I('<path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.6"/><circle cx="9" cy="16" r="2.6"/>'),
};
const disco = (rol) => `<i class="disco ${rol}"></i>`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const lista = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
const minuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const nombres = (ids) => lista(ids.map((id, i) => (i ? minuscula(POR_ID[id].nombre) : POR_ID[id].nombre)));
const rango = ([a, b], ej) => `${a} a ${b} ${ej.tiempo ? 's' : 'rep.'}`;

export const pestanas = (activa) => `<nav class="pestanas" aria-label="Secciones">${[
  ['semana', 'Semana'], ['progreso', 'Progreso'], ['historial', 'Historial'], ['ajustes', 'Ajustes'],
].map(([id, t]) => `<a href="#/${id}"${id === activa ? ' aria-current="page"' : ''}>${ICONO[id]}${t}</a>`).join('')}</nav>`;

const leyenda = `<div class="leyenda">${Object.entries(ROLES).map(([r, t]) => `<span>${disco(r)}${t}</span>`).join('')}</div>`;

// ---------- Tipos de entrenamiento y sugerencias ----------
const musculo = (m) => MUSCULOS[m].toLowerCase();
export const nombreTipo = (id) => esc(describirTipo(id, E.ajustes)?.nombre || 'Entreno');
export function textoMotivo(m) {
  if (m.clase === 'dias') return `Hace ${m.dias} días que no entrenas ${musculo(m.musculo)}.`;
  if (m.clase === 'series') return `Llevas ${m.hechas} de ${m.objetivo} series de ${musculo(m.musculo)} en los últimos siete días.`;
  if (m.clase === 'nunca') return `No has entrenado ${musculo(m.musculo)} en las dos últimas semanas.`;
  if (m.clase === 'completo') return 'Con estos días, es lo que mejor reparte el trabajo.';
  return 'Para repartir la semana entre todos los músculos.';
}
export function selectorTipo(fecha, tipo) {
  const s = sugerenciaPara(fecha);
  const elegido = tipo && describirTipo(tipo, E.ajustes) ? tipo : null;
  const rep = repeticionDe(elegido || s.tipo, fecha);
  return `<h3 style="margin-top:20px">¿Qué vas a entrenar?</h3>
    <button class="tipo-auto" data-accion="elegir-tipo" data-tipo="" aria-pressed="${!elegido}"><b>Lo que me sugiera la app</b><span>Ahora, ${minuscula(nombreTipo(s.tipo))}. ${textoMotivo(s.motivo)}</span></button>
    <div class="tipos">${tiposDisponibles(E.ajustes).map((t) => `<button data-accion="elegir-tipo" data-tipo="${t.id}" aria-pressed="${t.id === elegido}">${esc(t.nombre)}</button>`).join('')}</div>
    ${elegido && rep ? `<p class="nota" style="margin-top:12px">${rep.antes ? (rep.hecha ? `El ${nombreDia(rep.fecha)} entrenaste` : `El ${nombreDia(rep.fecha)} ya tienes`) : `El ${nombreDia(rep.fecha)} también tienes`} ${musculo(rep.musculo)}. Suele rendir más dejar un día entre medias.</p>` : ''}`;
}

// ---------- Datos personales ----------
const anoMax = new Date().getFullYear() - 10;
export function camposPerfil() {
  const p = E.ajustes.perfil;
  return `<label class="linea"><span>Peso actual</span><span class="con-unidad"><input inputmode="decimal" autocomplete="off" data-cambio="peso-corporal" value="${pesoActual() == null ? '' : numero(pesoActual(), 1)}" placeholder="–"> kg</span></label>
    <label class="linea"><span>Altura</span><span class="con-unidad"><input inputmode="numeric" autocomplete="off" data-cambio="altura" value="${p.altura ?? ''}" placeholder="–"> cm</span></label>
    <label class="linea"><span>Año de nacimiento</span><span class="con-unidad"><input inputmode="numeric" autocomplete="off" maxlength="4" data-cambio="nacimiento" data-max="${anoMax}" value="${p.nacimiento ?? ''}" placeholder="–"></span></label>
    <label class="linea"><span>Compararme con</span><select data-cambio="tabla"><option value="">Elegir</option>${Object.entries(TABLAS).map(([k, t]) => `<option value="${k}"${p.tabla === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
}

// ---------- Primera vez ----------
const radios = (nombre, opciones, valor) => Object.entries(opciones).map(([k, t]) => `<label class="opcion"><input type="radio" name="${nombre}" value="${k}" data-cambio="${nombre}"${k === valor ? ' checked' : ''}><span>${t}</span></label>`).join('');
const material = () => Object.entries(MATERIAL).map(([k, t]) => `<label class="opcion"><input type="checkbox" value="${k}" data-cambio="material"${E.ajustes.material.includes(k) ? ' checked' : ''}><span>${t}</span></label>`).join('');

export function bienvenida() {
  return `<h1>Antes de tu primera semana</h1>
  <p class="nota" style="margin-top:8px">Lo he dejado marcado con lo más habitual. Cambia lo que no encaje contigo.</p>
  <fieldset class="grupo"><legend>Tu objetivo</legend>${radios('objetivo', OBJETIVOS, E.ajustes.objetivo)}</fieldset>
  <fieldset class="grupo"><legend>Tiempo entrenando con pesas</legend>${radios('nivel', NIVELES, E.ajustes.nivel)}</fieldset>
  <fieldset class="grupo"><legend>Material de tu gimnasio</legend>${material()}</fieldset>
  <fieldset class="grupo"><legend>Cómo quieres las sugerencias</legend><p class="nota">Cada día podrás elegir tú qué entrenas. Esto es para cuando prefieras que te lo sugiera.</p>${radios('estilo', ESTILOS, E.ajustes.estilo)}</fieldset>
  <fieldset class="grupo"><legend>Sobre ti</legend><p class="nota">Opcional. Sirve para comparar tu fuerza con la media y se queda en tu móvil.</p>${camposPerfil()}</fieldset>
  <div style="margin-top:28px"><button class="boton" data-accion="configurar">Elegir mis días</button></div>`;
}

// ---------- Semana ----------
export const instalada = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const esIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function avisosSemana() {
  if (esIphone() && !instalada()) {
    return `<div class="recuadro"><h3>Instálala antes de apuntar nada</h3>
      <p>Abierta desde el icono funciona sin conexión y guarda los datos aparte de Safari.</p>
      <ol><li>Pulsa el botón Compartir de Safari.</li><li>Elige «Añadir a pantalla de inicio».</li><li>Ábrela siempre desde el icono.</li></ol></div>`;
  }
  if (tocaPeso()) {
    const u = E.pesos.at(-1);
    return `<div class="recuadro"><h3>¿Cuánto pesas ahora?</h3><p>${u ? `La última vez apuntaste ${numero(u.kg, 1)} kg, el ${diaMes(u.fecha)}.` : 'Con tu peso puedo comparar tu fuerza con la media.'}</p>
      <div class="peso-rapido"><span class="con-unidad"><input id="peso-hoy" inputmode="decimal" autocomplete="off" aria-label="Peso en kilos" placeholder="${u ? numero(u.kg, 1) : '–'}"> kg</span><button class="boton" data-accion="guardar-peso">Guardar</button></div>
      <button class="enlace" data-accion="aplazar-peso">Ahora no</button></div>`;
  }
  const ref = E.copia || E.sesiones[0]?.fecha;
  if (E.sesiones.length >= 4 && ref && sumarDias(ref, 21) < hoy()) {
    return `<div class="recuadro"><h3>Haz una copia de seguridad</h3><p>${E.copia ? `La última es del ${diaMes(E.copia)}.` : 'Todavía no has hecho ninguna.'} Si pierdes el móvil, es lo único que salva tus entrenos.</p>
      <button class="enlace" data-accion="exportar">Guardar copia ahora</button></div>`;
  }
  return '';
}

export function semana(lunes) {
  const h = hoy(); const actual = lunesDe(h);
  const { dias, repetida } = diasDe(lunes);
  const plan = planDe(lunes); const hechas = sesionesDe(lunes);
  const fechas = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const titulo = lunes === actual ? 'Esta semana' : lunes === sumarDias(actual, 7) ? 'La semana que viene' : lunes === sumarDias(actual, -7) ? 'La semana pasada' : `Semana del ${corta(lunes)}`;

  const celdas = fechas.map((f) => {
    const hecha = hechas.some((s) => s.fecha === f); const min = dias[f]?.min;
    const clases = ['dia', f === h && 'hoy', f < h && 'pasado', hecha && 'hecho', min && !hecha && f >= h && 'plan', min && !hecha && f < h && 'perdido'].filter(Boolean).join(' ');
    const texto = hecha ? 'Hecho' : min ? `${min}′` : '';
    return `<button class="${clases}" data-accion="abrir-dia" data-fecha="${f}" aria-label="${nombreDia(f)} ${diaMes(f)}: ${hecha ? 'entrenado' : min ? `${min} minutos` : 'sin entreno'}">
      <span class="letra">${nombreDia(f).slice(0, 3)}</span><span class="num">${aFecha(f).getDate()}</span><span class="min">${texto}</span></button>`;
  }).join('');

  const escala = Math.max(...plan.sesiones.map((s) => s.minutos), 30);
  const filas = plan.sesiones.map((s, i) => `<a class="sesion${i === 0 && lunes === actual ? ' primera' : ''}" href="#/dia/${s.fecha}">
      <div class="fila"><h2>${s.fecha === h ? 'Hoy' : s.fecha === sumarDias(h, 1) ? 'Mañana' : mayus(nombreDia(s.fecha))}</h2><span class="tiempo cifra">${s.minutos} min</span></div>
      <p class="tipo">${esc(s.nombre)}, ${plural(s.bloques.reduce((a, b) => a + b.items.length, 0), 'ejercicio', 'ejercicios')}</p>
      ${s.sugerida ? `<p class="tipo">Sugerido. ${textoMotivo(s.sugerida)}</p>` : ''}
      ${barraSesion(s, escala)}</a>`).join('');
  const nDias = Object.keys(dias).filter((f) => f >= h).length + hechas.length;

  let cuerpo;
  if (plan.sesiones.length) {
    cuerpo = `${repetida && lunes >= actual ? '<p class="nota" style="margin-top:12px">Mismos días y entrenos que la última semana. Toca un día para cambiarlo.</p>' : ''}
      <div class="sesiones">${filas}</div>${nDias >= 7 ? '<p class="nota" style="margin-top:14px">Son siete días seguidos. Deja alguno para descansar.</p>' : ''}${leyenda}`;
  } else if (lunes < actual) {
    cuerpo = `<div class="vacio"><p>${hechas.length ? `Entrenaste ${plural(hechas.length, 'día', 'días')}.` : 'No hay entrenos en esta semana.'}</p></div>`;
  } else if (hechas.length) {
    cuerpo = `<div class="vacio"><h2>No quedan días previstos</h2><p>Llevas ${plural(hechas.length, 'entreno', 'entrenos')} esta semana. Toca un día para añadir otro.</p></div>`;
  } else {
    cuerpo = `<div class="vacio"><h2>¿Qué días vas a entrenar?</h2><p>Toca un día, di cuánto tiempo tendrás y elige qué entrenar. Si no lo tienes claro, te lo sugiero.</p></div>`;
  }

  // Si hoy no hay nada previsto, qué tocaría.
  let tocaHoy = '';
  if (lunes === actual && !dias[h] && !hechas.some((s) => s.fecha === h) && (E.sesiones.length || nDias)) {
    const s = sugerenciaPara(h);
    tocaHoy = `<div class="toca"><p><b>Si entrenas hoy, te sugiero ${minuscula(nombreTipo(s.tipo))}.</b> ${textoMotivo(s.motivo)}</p><button class="enlace" data-accion="abrir-dia" data-fecha="${h}">Entrenar hoy</button></div>`;
  }

  const hecho = Object.fromEntries(Object.keys(MUSCULOS).map((m) => [m, hechas.reduce((a, s) => a + s.volumen[m], 0)]));
  const vol = nDias ? `<section class="seccion"><h2>Series por músculo</h2>
      ${volumenMusculos(hecho, plan.volumen, plan.objetivos)}
      <div class="leyenda"><span><i class="muestra hecho"></i>Hechas</span><span><i class="muestra pendiente"></i>Planificadas</span><span><i class="muestra meta"></i>Objetivo</span></div></section>` : '';

  return `<div class="cabecera"><div><h1>${titulo}</h1><p class="nota">Del ${lunes.slice(5, 7) === fechas[6].slice(5, 7) ? aFecha(lunes).getDate() : diaMes(lunes)} al ${diaMes(fechas[6])}</p></div>
    <div style="display:flex"><a class="icono" href="#/semana/${sumarDias(lunes, -7)}" aria-label="Semana anterior">${ICONO.atras}</a><a class="icono" href="#/semana/${sumarDias(lunes, 7)}" aria-label="Semana siguiente">${ICONO.delante}</a></div></div>
    ${avisosSemana()}<div class="dias">${celdas}</div>${tocaHoy}${cuerpo}${vol}`;
}

// ---------- Un día del plan ----------
export const selectorMinutos = (minutos) => `<div class="minutos"><button class="paso" data-accion="minutos" data-delta="-5" aria-label="Cinco minutos menos">−</button>
    <output class="cifra">${minutos}<small>min</small></output><button class="paso" data-accion="minutos" data-delta="5" aria-label="Cinco minutos más">+</button></div>
    <div class="rapidos">${[30, 45, 60, 75, 90].map((m) => `<button data-accion="minutos" data-valor="${m}" aria-pressed="${m === minutos}">${m}</button>`).join('')}</div>`;

export function dia(fecha) {
  const lunes = lunesDe(fecha); const s = planDe(lunes).sesiones.find((x) => x.fecha === fecha);
  const volver = `<a class="atras" href="#/semana/${lunes}">${ICONO.atras}Semana</a>`;
  if (!s) return `${volver}<h1>${mayus(nombreDia(fecha))}</h1><div class="vacio"><p>No hay entreno planificado para este día.</p></div>`;
  const total = s.bloques.flatMap((b) => b.items).reduce((a, x) => a + x.series, 0);
  return `${volver}<h1>${fecha === hoy() ? 'Hoy' : mayus(nombreDia(fecha))}</h1>
    <button class="tipo-dia" data-accion="abrir-dia" data-fecha="${fecha}"><span><b>${esc(s.nombre)}</b>${s.sugerida ? `<br><span class="nota">Sugerido. ${textoMotivo(s.sugerida)}</span>` : ''}</span><span class="cambiar">Cambiar</span></button>
    ${selectorMinutos(s.minutos)}
    <div style="margin-top:22px">${barraSesion(s, s.minutos)}</div>
    <p class="nota" style="margin-top:10px">${plural(total, 'serie', 'series')} en unos ${s.previstos} min, con ${s.calentamiento} de calentamiento.</p>
    <div class="ejercicios">${s.bloques.map((b) => `<div class="bloque${b.superserie ? ' super' : ''}">${b.superserie ? '<p class="etiqueta-super">Superserie: alterna los dos y descansa al final</p>' : ''}${b.items.map((it) => {
    const ej = POR_ID[it.id]; const sug = sugerencia(ej, it.reps, historialDe(it.id), hoy(), E.marcas[it.id]);
    const peso = sug.peso ? `, ${ej.corporal ? '+' : ''}${numero(sug.peso)} kg` : '';
    return `<button class="ejercicio" data-accion="opciones-ejercicio" data-id="${it.id}" data-hueco="${it.hueco}" data-tipo="${s.tipo}"><span class="marca">${disco(ej.rol)}</span><span class="texto"><span class="nombre">${ej.nombre}</span><br><span class="detalle">${it.series} series de ${rango(it.reps, ej)}${peso}</span></span></button>`;
  }).join('')}</div>`).join('')}</div>
    <p class="nota" style="margin-top:12px">Toca un ejercicio para cambiarlo por otro.</p>
    <a class="enlace" href="#/ajustes/tipos/${s.tipo}">Elegir los ejercicios de este entrenamiento</a>
    ${s.fuera.length ? `<div class="fuera"><h3>Se queda fuera por tiempo</h3><p class="nota">${nombres(s.fuera)}.</p></div>` : ''}`;
}

export const pieDia = (fecha) => {
  const s = planDe(lunesDe(fecha)).sesiones.find((x) => x.fecha === fecha);
  if (!s) return '';
  if (E.activa) return '';
  return `<div class="ancho"><button class="boton" data-accion="empezar" data-fecha="${fecha}">${fecha === hoy() ? 'Empezar entreno' : 'Hacer este entreno hoy'}</button></div>`;
};

// ---------- Entreno en marcha ----------
const etiquetaPeso = (ej) => (ej.corporal ? 'Lastre (kg)' : ej.material === 'mancuernas' ? 'Mancuerna (kg)' : 'Peso (kg)');

export function entreno() {
  const a = E.activa;
  if (!a) return `<h1>No hay ningún entreno en marcha</h1><div style="margin-top:20px"><a class="boton" href="#/semana">Ver la semana</a></div>`;
  const b = a.bloques[a.bloque]; const it = b ? itemActual(a) : null;
  const barra = barraSesion({ ...a, calentamiento: a.calentamiento }, a.minutos, { bloque: a.bloque });
  const arriba = `<div class="marcha-arriba"><p class="reloj cifra" id="reloj">${reloj()}</p><button class="enlace" data-accion="voy-justo">Voy justo de tiempo</button></div>${barra}`;
  const resto = `<div class="ejercicios">${a.bloques.map((x, i) => `<div class="bloque${x.superserie ? ' super' : ''}">${x.items.map((y, j) => {
    const ej = POR_ID[y.id]; const fin = !pendiente(y);
    return `<button class="ejercicio${fin ? ' terminado' : ''}" data-accion="ir-a" data-b="${i}" data-i="${j}"${i === a.bloque ? ' aria-current="step"' : ''}><span class="marca">${disco(ej.rol)}</span><span class="texto"><span class="nombre">${ej.nombre}</span><br><span class="detalle">${fin ? 'Terminado' : `${y.registros.length} de ${plural(y.series, 'serie', 'series')}`}</span></span>${fin ? ICONO.hecho : ''}</button>`;
  }).join('')}</div>`).join('')}</div>
    <div class="acciones-linea"><button class="enlace" data-accion="anadir-ejercicio">Añadir ejercicio</button><button class="enlace" data-accion="terminar">Terminar entreno</button></div>`;
  if (!it) return `${arriba}<div class="vacio"><h2>No queda nada por hacer</h2></div>${resto}`;

  const ej = POR_ID[it.id]; const j = b.items.indexOf(it); const acabado = !pendiente(it);
  const pareja = b.items.length === 2 ? `<div class="pareja" role="group" aria-label="Superserie">${b.items.map((x, i) => `<button data-accion="elegir-pareja" data-i="${i}" aria-pressed="${x === it}">${POR_ID[x.id].nombre}</button>`).join('')}</div>` : '';
  const objetivo = Math.max(1, it.registros.length && it.registros.at(-1).peso === it.peso ? it.registros.at(-1).reps : it.objetivo);
  const paso = ej.tiempo ? 5 : 1;
  const carga = acabado ? '' : `<div class="carga">
      <div class="campo"><label for="peso">${etiquetaPeso(ej)}</label><input id="peso" inputmode="decimal" autocomplete="off" value="${it.peso == null ? '' : numero(it.peso)}" placeholder="0" data-paso="${ej.paso}" data-inicial="${ej.barra ? E.ajustes.pesoBarra : ej.paso * 4}">
        <div class="pasos"><button class="paso" data-accion="sumar" data-campo="peso" data-signo="-1" aria-label="Menos peso">−</button><button class="paso" data-accion="sumar" data-campo="peso" data-signo="1" aria-label="Más peso">+</button></div></div>
      <div class="campo"><label for="reps">${ej.tiempo ? 'Segundos' : ej.unilateral ? 'Rep. por lado' : 'Repeticiones'}</label><input id="reps" inputmode="numeric" autocomplete="off" value="${objetivo}" data-paso="${paso}" data-inicial="${it.reps[0]}">
        <div class="pasos"><button class="paso" data-accion="sumar" data-campo="reps" data-signo="-1" aria-label="${ej.tiempo ? 'Menos segundos' : 'Menos repeticiones'}">−</button><button class="paso" data-accion="sumar" data-campo="reps" data-signo="1" aria-label="${ej.tiempo ? 'Más segundos' : 'Más repeticiones'}">+</button></div></div>
    </div>${ej.barra ? `<div class="discos" id="discos">${discosHTML(it.peso)}</div>` : ''}`;
  const n = Math.max(it.series, it.registros.length);
  const filas = Array.from({ length: n }, (_, k) => {
    const r = it.registros[k];
    if (r) {
      return `<div class="serie"><span class="n">${k + 1}</span><label class="editable"><input inputmode="decimal" value="${numero(r.peso)}" data-editar="peso" data-b="${a.bloque}" data-i="${j}" data-k="${k}" aria-label="Peso de la serie ${k + 1}"> kg</label>
        <label class="editable"><input inputmode="numeric" value="${r.reps}" data-editar="reps" data-b="${a.bloque}" data-i="${j}" data-k="${k}" aria-label="${ej.tiempo ? 'Segundos' : 'Repeticiones'} de la serie ${k + 1}"> ${ej.tiempo ? 's' : 'rep.'}</label>
        <button class="icono" data-accion="borrar-serie" data-b="${a.bloque}" data-i="${j}" data-k="${k}" aria-label="Borrar la serie ${k + 1}">${ICONO.cerrar}</button></div>`;
    }
    const ahora = k === it.registros.length;
    return `<div class="serie${ahora ? ' ahora' : ''}"><span class="n">${k + 1}</span><span class="falta" style="grid-column:span 3">${ahora ? 'Ahora' : 'Pendiente'}, ${rango(it.reps, ej)}</span></div>`;
  }).join('');
  return `${arriba}${pareja}<section class="actual"><h1>${ej.nombre}</h1><p class="consejo">${it.nota}</p>${carga}<div class="series">${filas}</div>
      <div class="acciones-linea"><button class="enlace" data-accion="mas-series" data-delta="1">Añadir serie</button>${pendiente(it) ? '<button class="enlace" data-accion="mas-series" data-delta="-1">Quitar serie</button>' : ''}<button class="enlace" data-accion="cambiar-hoy" data-b="${a.bloque}" data-i="${j}">Cambiar ejercicio</button></div></section>
    <section class="seccion"><h2>Todo el entreno</h2>${resto}</section>`;
}
export function discosHTML(peso) {
  if (!peso) return '<p class="nota">Pon el peso total, con la barra incluida.</p>';
  const d = discosBarra(peso, E.ajustes.pesoBarra);
  return `${d.svg}<p class="nota">${d.texto}</p>`;
}
export function reloj() {
  const quedan = Math.round(restantes());
  return `${Math.floor(transcurridos())} min <span>${todoHecho() ? 'y todo hecho' : `y quedan unos ${quedan}`}</span>`;
}
export function pieEntreno() {
  const a = E.activa; if (!a) return '';
  const boton = todoHecho(a)
    ? '<button class="boton" data-accion="terminar">Guardar entreno</button>'
    : pendiente(itemActual(a)) ? '<button class="boton" data-accion="serie-hecha">Serie hecha</button>' : '<button class="boton" data-accion="siguiente">Siguiente ejercicio</button>';
  if (!a.descanso) return `<div class="ancho">${boton}</div>`;
  const it = itemActual(a);
  return `<div class="progreso-descanso"><i id="barra-descanso"></i></div><div class="ancho"><div class="descanso" id="descanso">
      <span class="que">Descansa. Luego, serie ${it.registros.length + 1} de ${minuscula(POR_ID[it.id].nombre)}</span>
      <span class="cuenta" id="cuenta" role="timer"></span><button data-accion="mas-descanso">+30 s</button><button data-accion="saltar">Saltar</button></div>${boton}</div>`;
}

// ---------- Progreso ----------
const seccionesProgreso = (cual) => `<h1>Progreso</h1><nav class="segmentos" aria-label="Apartados de progreso">${[['', 'Ejercicios'], ['fuerza', 'Tu fuerza'], ['peso', 'Tu peso']]
  .map(([k, t]) => `<a href="#/progreso${k ? `/${k}` : ''}"${k === cual ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;

export function progreso(id) {
  if (id === 'fuerza') return fuerza();
  if (id === 'peso') return peso();
  if (!E.sesiones.length) {
    return `${seccionesProgreso('')}<div class="vacio"><h2>Aún no hay datos</h2><p>Cuando guardes tu primer entreno verás aquí tu fuerza en cada ejercicio y las series por músculo.</p><a class="boton" href="#/semana">Ver la semana</a></div>`;
  }
  const cuenta = {};
  for (const s of E.sesiones) for (const x of s.ejercicios) cuenta[x.id] = (cuenta[x.id] || 0) + 1;
  const ids = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a] || POR_ID[a].nombre.localeCompare(POR_ID[b].nombre));
  const el = cuenta[id] ? id : ids[0];
  const hist = historialDe(el); const m = medida(el, hist); const ej = POR_ID[el];
  const conPeso = hist.some((h) => h.series.some((s) => s.peso > 0));
  const serieTexto = (s) => (ej.tiempo ? `${s.reps} s` : s.peso ? `${numero(s.peso)} kg × ${s.reps}` : `${s.reps} rep.`);
  const puntos = [...hist].reverse().map((h) => { const s = mejorSerie(h.series, m); return { fecha: h.fecha, valor: m.de(s), etiqueta: serieTexto(s), h }; });
  const ult = puntos.at(-1); const ref = puntos.find((p) => p.fecha >= sumarDias(ult.fecha, -56));
  const cambio = ult.valor - ref.valor;
  const mejor = puntos.reduce((a, p) => (p.valor > a.valor ? p : a));

  const estaSemana = lunesDe(hoy());
  const semanas = Array.from({ length: 10 }, (_, i) => sumarDias(estaSemana, -7 * (9 - i))).map((l) => {
    const ss = sesionesDe(l);
    return { lunes: l, valor: ss.reduce((a, s) => a + s.duracion, 0), detalle: plural(ss.length, 'entreno', 'entrenos') };
  });
  const marcas = ids.map((x) => { const h = historialDe(x); const mm = medida(x, h); const s = mejorSerie(h.flatMap((y) => y.series), mm); return { x, s, mm, v: mm.de(s) }; });
  const texto = (x, s) => (POR_ID[x].tiempo ? `${s.reps} s` : s.peso ? `${numero(s.peso)} kg × ${s.reps}` : `${s.reps} rep.`);

  return `${seccionesProgreso('')}
    <div style="margin-top:18px"><label class="nota" for="elegir-ejercicio">Ejercicio</label><select class="selector" id="elegir-ejercicio" data-cambio="ver-ejercicio" style="margin-top:4px">${ids.map((x) => `<option value="${x}"${x === el ? ' selected' : ''}>${POR_ID[x].nombre}</option>`).join('')}</select></div>
    <div class="resumen"><div><b class="cifra">${numero(mejor.valor, 1)} ${m.unidad}</b><span>Tu mejor marca</span></div>
      ${puntos.length > 1 ? `<div><b class="cifra">${cambio > 0 ? '+' : ''}${numero(cambio, 1)} ${m.unidad}</b><span>Desde el ${corta(ref.fecha)}</span></div>` : ''}</div>
    <section class="seccion" style="margin-top:24px"><h2>${m.nombre}</h2>${conPeso && !ej.tiempo ? `<p class="nota" style="margin-top:2px">Peso máximo que podrías levantar una vez${ej.corporal ? ', contando solo el lastre' : ''}, calculado con tu mejor serie de cada día.</p>` : ''}
      ${linea(puntos, m.unidad, `${m.nombre} en ${ej.nombre}`)}
      ${puntos.length === 1 ? '<p class="nota">Con la próxima sesión verás la tendencia.</p>' : ''}
      <details><summary>Ver todas las sesiones</summary><table><thead><tr><th>Día</th><th>Series</th><th>${m.unidad === 'kg' ? 'Estimado' : 'Mejor'}</th></tr></thead><tbody>${[...puntos].reverse().map((p) => `<tr><td>${corta(p.fecha)}</td><td>${p.h.series.map(serieTexto).join('<br>')}</td><td>${numero(p.valor, 1)} ${m.unidad}</td></tr>`).join('')}</tbody></table></details></section>
    <section class="seccion"><h2>Minutos por semana</h2>${columnas(semanas, 'min', 'Minutos entrenados por semana en las últimas diez semanas')}
      <details><summary>Ver tabla</summary><table><thead><tr><th>Semana del</th><th>Entrenos</th><th>Minutos</th></tr></thead><tbody>${[...semanas].reverse().map((s) => `<tr><td>${corta(s.lunes)}</td><td>${s.detalle}</td><td>${s.valor}</td></tr>`).join('')}</tbody></table></details></section>
    <section class="seccion"><h2>Mejores series</h2><table><thead><tr><th>Ejercicio</th><th>Serie</th></tr></thead><tbody>${marcas.map(({ x, s }) => `<tr><td>${POR_ID[x].nombre}</td><td>${texto(x, s)}</td></tr>`).join('')}</tbody></table></section>`;
}

// ---------- Tu fuerza ----------
const redondo = (p) => Math.min(95, Math.max(5, Math.round(p / 5) * 5));
function veredicto(c) {
  if (c.p < 25) return 'por debajo de la media';
  if (c.p < 40) return 'algo por debajo de la media';
  if (c.p <= 60) return 'en la media';
  return c.p <= 75 ? 'algo por encima de la media' : 'por encima de la media';
}
const masQue = (c, quien) => (c.fuera === 'debajo' ? `Estás por debajo del ${c.p} % ${quien}.` : `Levantas más que el ${redondo(c.p)} % ${quien}.`);

export function fuerza() {
  const p = perfil(); const kg = pesoActual();
  const arriba = seccionesProgreso('fuerza');
  if (!p.tabla || !kg) {
    return `${arriba}<section class="seccion"><h2>Para comparar tu fuerza</h2><p class="nota">Me faltan algunos datos. Se quedan en tu móvil.</p>${camposPerfil()}
      <div style="margin-top:20px"><button class="boton" data-accion="ver-fuerza">Ver mi valoración</button></div></section>`;
  }
  const gente = p.tabla === 'h' ? 'hombres' : 'mujeres';
  const bloques = LEVANTAMIENTOS.map((id) => {
    const ej = POR_ID[id]; const m = mejorMarca(historialDe(id), E.marcas[id], hoy());
    const boton = `<button class="enlace" data-accion="marca" data-id="${id}">${E.marcas[id] ? 'Cambiar la marca apuntada' : 'Apuntar mi mejor marca'}</button>`;
    if (!m) return `<section class="seccion"><h2>${ej.nombre}</h2><p class="nota">Aún no hay series de este ejercicio. Entrénalo o apunta tu mejor marca.</p>${boton}</section>`;
    const v = valorar(id, m.kilos, kg, p); const g = v.porPeso; const a = v.porAltura; const c = v.compite;
    const edad = v.edadDesde === 60 ? 'de 60 años o más' : `de ${v.edadDesde} a ${v.edadDesde + 9} años`;
    const categoria = c.hasta ? `de hasta ${c.hasta} kg` : `de más de ${c.desde} kg`;
    return `<section class="seccion"><h2>${ej.nombre}</h2>
      <div class="resumen" style="margin-top:8px"><div><b class="cifra">${numero(m.kilos, 0)} kg</b><span>Máximo estimado</span></div><div><b class="cifra">${numero(v.veces, 2)}</b><span>Veces tu peso</span></div></div>
      <p class="nota" style="margin-top:8px">Calculado con ${numero(m.peso)} kg × ${m.reps}, del ${corta(m.fecha)}.</p>
      ${g ? `<h3 style="margin-top:18px">Para tu peso, ${veredicto(g)}</h3><p class="nota">${masQue(g, `de los ${gente} ${edad}`.replace('los mujeres', 'las mujeres'))}</p>${escalaFuerza(m.kilos, g.escala)}` : ''}
      ${a ? `<h3 style="margin-top:14px">Para tu altura, ${veredicto(a)}</h3><p class="nota">Alguien de ${p.altura} cm y tu edad pesa de media ${numero(a.pesoMedio, 0)} kg en España, y levantaría unos ${numero(a.media, 0)} kg.</p>${escalaFuerza(m.kilos, a.escala)}` : ''}
      ${id === 'banca' && !g ? `<p class="nota" style="margin-top:14px">${p.edad == null ? 'Añade tu año de nacimiento en Ajustes para compararte con la población general.' : 'La tabla de población general empieza a los 20 años.'}</p>` : ''}
      ${g && !a ? '<p class="nota" style="margin-top:10px">Añade tu altura en Ajustes para tenerla en cuenta.</p>' : ''}
      <h3 style="margin-top:14px">Frente a quienes compiten</h3><p class="nota">${c.fuera === 'debajo' ? `Estás por debajo del 10 % de quienes compiten en powerlifting en la categoría ${categoria}. Es lo normal si no compites.` : `${masQue(c, `de quienes compiten en powerlifting en la categoría ${categoria}`)}`}</p>${escalaFuerza(m.kilos, c.escala, 'Media en competición')}
      ${boton}</section>`;
  }).join('');
  return `${arriba}<p class="nota" style="margin-top:16px">Con ${numero(kg, 1)} kg${p.altura ? ` y ${p.altura} cm` : ''}. La franja azul es la zona central, donde está cerca de la mitad de la gente.</p>${bloques}
    <details style="margin-top:26px"><summary>De dónde salen estas comparaciones</summary><div class="prosa">
      <p><b>Población general.</b> Tablas del Cooper Institute (2013), de press de banca según edad y sexo. Se midió en una máquina, así que con barra libre cuesta algo más llegar a la misma cifra. Para sentadilla y peso muerto no he encontrado una tabla equivalente.</p>
      <p><b>Quienes compiten.</b> 809.986 marcas de competiciones de powerlifting con control antidopaje, por sexo y categoría de peso (van den Hoek y otros, 2024). Es gente muy entrenada: su media está muy por encima de la de un gimnasio.</p>
      <p><b>Altura.</b> No hay tablas de fuerza por altura. Es una estimación: tomo el peso medio en España para tu altura, edad y sexo (estudio ENE-COVID) y le aplico la tabla de población general.</p>
      <p>Tu máximo también es estimado, a partir de tu mejor serie de hasta 10 repeticiones en los últimos tres meses. Tómalo como orientación.</p></div></details>`;
}

// ---------- Tu peso ----------
export function peso() {
  const ps = E.pesos; const u = ps.at(-1);
  const apuntar = `<div class="peso-rapido" style="margin-top:12px"><span class="con-unidad"><input id="peso-hoy" inputmode="decimal" autocomplete="off" aria-label="Peso en kilos" placeholder="${u ? numero(u.kg, 1) : '–'}"> kg</span><button class="boton" data-accion="guardar-peso">Guardar</button></div>`;
  return `${seccionesProgreso('peso')}<section class="seccion"><h2>¿Cuánto pesas hoy?</h2>${apuntar}</section>
    ${ps.length ? `<section class="seccion"><h2>Evolución</h2>${linea(ps.map((x) => ({ fecha: x.fecha, valor: x.kg, etiqueta: '' })), 'kg', 'Peso corporal')}
      ${ps.length === 1 ? '<p class="nota">Con el próximo peso verás la evolución. Te preguntaré cada dos semanas.</p>' : ''}
      <table style="margin-top:14px"><thead><tr><th>Día</th><th>Peso</th><th></th></tr></thead><tbody>${[...ps].reverse().slice(0, 30).map((x) => `<tr><td>${diaMes(x.fecha)}</td><td>${numero(x.kg, 1)} kg</td><td><button class="enlace" data-accion="borrar-peso" data-fecha="${x.fecha}" style="padding:0;min-height:32px">Borrar</button></td></tr>`).join('')}</tbody></table></section>` : ''}`;
}

// ---------- Historial ----------
const MIN_SERIE = { basico: 3, secundario: 2.2, accesorio: 1.9 };
function comoBarra(s) {
  return { minutos: Math.max(s.duracion, 20), calentamiento: 3, bloques: s.ejercicios.map((x) => ({ minutos: x.series.length * MIN_SERIE[POR_ID[x.id].rol], items: [{ id: x.id, series: x.series.length }] })) };
}
export function historial() {
  if (!E.sesiones.length) return `<h1>Historial</h1><div class="vacio"><h2>Aún no hay entrenos</h2><p>Aquí quedará cada entreno que guardes, con sus series y pesos.</p><a class="boton" href="#/semana">Ver la semana</a></div>`;
  let previo = ''; let html = '';
  for (const s of [...E.sesiones].reverse()) {
    const m = `${mayus(mes(s.fecha))} de ${s.fecha.slice(0, 4)}`;
    if (m !== previo) { html += `${previo ? '</div></section>' : ''}<section class="seccion"><h2>${m}</h2><div class="sesiones" style="margin-top:10px">`; previo = m; }
    const b = comoBarra(s); b.minutos = Math.max(b.minutos, 3 + b.bloques.reduce((a, x) => a + x.minutos, 0));
    html += `<a class="sesion" href="#/historial/${s.id}"><div class="fila"><h3>${mayus(nombreDia(s.fecha))} ${aFecha(s.fecha).getDate()}</h3><span class="tiempo cifra">${s.duracion} min</span></div>
      <p class="tipo">${esc(nombreSesion(s))}, ${plural(s.ejercicios.reduce((a, x) => a + x.series.length, 0), 'serie', 'series')}</p>${barraSesion(b, Math.max(b.minutos, 75))}</a>`;
  }
  return `<h1>Historial</h1>${html}</div></section>`;
}

export function sesionGuardada(id, nueva) {
  const s = E.sesiones.find((x) => x.id === id);
  if (!s) return `<a class="atras" href="#/historial">${ICONO.atras}Historial</a><h1>Este entreno ya no existe</h1>`;
  const rec = recordsDe(s);
  const kilos = s.ejercicios.reduce((a, x) => a + (POR_ID[x.id].tiempo ? 0 : x.series.reduce((c, y) => c + y.peso * y.reps * (POR_ID[x.id].unilateral ? 2 : 1), 0)), 0);
  return `<a class="atras" href="#/${nueva ? 'semana' : 'historial'}">${ICONO.atras}${nueva ? 'Semana' : 'Historial'}</a>
    <h1>${nueva ? 'Entreno guardado' : `${mayus(nombreDia(s.fecha))}, ${diaMes(s.fecha)}`}</h1><p class="nota" style="margin-top:4px">${esc(nombreSesion(s))}</p>
    <div class="resumen"><div><b class="cifra">${s.duracion} min</b><span>Previstos ${s.previstos}</span></div><div><b class="cifra">${s.ejercicios.reduce((a, x) => a + x.series.length, 0)}</b><span>Series</span></div><div><b class="cifra">${numero(Math.round(kilos), 0)} kg</b><span>Movidos</span></div></div>
    ${rec.length ? `<div class="recuadro"><h3>${plural(rec.length, 'récord', 'récords')}</h3>${rec.map((r) => `<p>${POR_ID[r.id].nombre}: ${POR_ID[r.id].tiempo ? `${r.serie.reps} s` : r.serie.peso ? `${numero(r.serie.peso)} kg × ${r.serie.reps}` : `${r.serie.reps} rep.`}</p>`).join('')}</div>` : ''}
    <div class="ejercicios">${s.ejercicios.map((x, i) => { const ej = POR_ID[x.id]; return `<div class="bloque" style="padding:14px 0"><h3><a href="#/progreso/${x.id}" style="color:inherit;text-decoration-thickness:1px;text-underline-offset:3px">${ej.nombre}</a></h3>${x.series.map((y, k) => `<div class="serie"${k === x.series.length - 1 ? ' style="border:0"' : ''}><span class="n">${k + 1}</span>
      <label class="editable"><input inputmode="decimal" value="${numero(y.peso)}" data-guardada="peso" data-id="${s.id}" data-i="${i}" data-k="${k}" aria-label="Peso de la serie ${k + 1} de ${ej.nombre}"> kg</label>
      <label class="editable"><input inputmode="numeric" value="${y.reps}" data-guardada="reps" data-id="${s.id}" data-i="${i}" data-k="${k}" aria-label="${ej.tiempo ? 'Segundos' : 'Repeticiones'} de la serie ${k + 1} de ${ej.nombre}"> ${ej.tiempo ? 's' : 'rep.'}</label><span></span></div>`).join('')}</div>`; }).join('')}</div>
    <div style="margin-top:26px">${nueva ? '<a class="boton" href="#/semana">Ver la semana</a>' : ''}<button class="boton peligro" data-accion="borrar-sesion" data-id="${s.id}">Borrar entreno</button></div>`;
}

// ---------- Ajustes ----------
export function ajustes() {
  const a = E.ajustes;
  const desc = (rol) => `<div class="linea"><span>${ROLES[rol]}</span><span class="ajuste"><button class="paso" data-accion="descanso" data-rol="${rol}" data-delta="-15" aria-label="Menos descanso en ${ROLES[rol]}">−</button><output>${Math.floor(a.descansos[rol] / 60)}:${String(a.descansos[rol] % 60).padStart(2, '0')}</output><button class="paso" data-accion="descanso" data-rol="${rol}" data-delta="15" aria-label="Más descanso en ${ROLES[rol]}">+</button></span></div>`;
  return `<h1>Ajustes</h1>
    <fieldset class="grupo"><legend>Entrenamientos</legend>
      <a class="linea" href="#/ajustes/tipos"><span>Tipos de entrenamiento y sus ejercicios</span>${ICONO.delante}</a>
      <a class="linea" href="#/ajustes/ejercicios"><span>Ejercicios que no quiero</span><span class="nota">${a.excluidos.length || 'Ninguno'}</span></a></fieldset>
    <fieldset class="grupo"><legend>Sugerencias</legend><p class="nota">Cuando dejas que la app elija el entreno.</p>${radios('estilo', ESTILOS, a.estilo)}</fieldset>
    <fieldset class="grupo"><legend>Sobre ti</legend>${camposPerfil()}</fieldset>
    <fieldset class="grupo"><legend>Objetivo</legend>${radios('objetivo', OBJETIVOS, a.objetivo)}</fieldset>
    <fieldset class="grupo"><legend>Tiempo entrenando con pesas</legend>${radios('nivel', NIVELES, a.nivel)}</fieldset>
    <fieldset class="grupo"><legend>Material</legend>${material()}</fieldset>
    <fieldset class="grupo"><legend>Músculos</legend><p class="nota">Da más o menos series a los que quieras.</p>${Object.entries(MUSCULOS).map(([m, t]) => `<label class="linea"><span>${t}</span><select data-cambio="prioridad" data-musculo="${m}"><option value="menos"${a.prioridad[m] === 'menos' ? ' selected' : ''}>Menos</option><option value=""${a.prioridad[m] ? '' : ' selected'}>Normal</option><option value="mas"${a.prioridad[m] === 'mas' ? ' selected' : ''}>Más</option></select></label>`).join('')}</fieldset>
    <fieldset class="grupo"><legend>Descansos</legend><p class="nota">En sesiones de 45 minutos o menos se acortan un 20 %.</p>${Object.keys(ROLES).map(desc).join('')}
      <label class="opcion"><input type="checkbox" data-cambio="superseries"${a.superseries ? ' checked' : ''}><span>Usar superseries cuando falte tiempo</span></label>
      <label class="opcion"><input type="checkbox" data-cambio="sonido"${a.sonido ? ' checked' : ''}><span>Avisar con sonido al acabar el descanso</span></label></fieldset>
    <fieldset class="grupo"><legend>Barra</legend>
      <label class="linea"><span>Peso de la barra</span><select data-cambio="barra">${[20, 15, 10, 7.5].map((x) => `<option value="${x}"${x === a.pesoBarra ? ' selected' : ''}>${numero(x)} kg</option>`).join('')}</select></label></fieldset>
    <fieldset class="grupo"><legend>Tu ritmo</legend><p class="nota">${a.ritmo === 1 ? 'La app compara lo previsto con lo que tardas y corrige los tiempos sola.' : `Tardas un ${Math.abs(Math.round((a.ritmo - 1) * 100))} % ${a.ritmo > 1 ? 'más' : 'menos'} de lo previsto al principio. Los tiempos ya lo tienen en cuenta.`}</p>${a.ritmo !== 1 ? '<button class="enlace" data-accion="reiniciar-ritmo">Volver a empezar la estimación</button>' : ''}</fieldset>
    <fieldset class="grupo"><legend>Tus datos</legend><p class="nota">Están solo en este dispositivo. ${E.copia ? `Última copia: ${diaMes(E.copia)}.` : 'Aún no has guardado ninguna copia.'}</p><p class="nota" id="sin-conexion"></p>
      <div style="margin-top:10px"><button class="boton" data-accion="exportar">Guardar copia de seguridad</button><button class="boton suave" data-accion="importar">Recuperar una copia</button><input type="file" id="archivo" accept=".json,application/json" hidden></div></fieldset>
    <fieldset class="grupo"><legend>Compartir</legend><p class="nota">Quien abra el enlace empieza de cero y la adapta a su manera. Sus datos se quedan en su móvil y los tuyos en el tuyo.</p>
      <div style="margin-top:10px"><button class="boton suave" data-accion="compartir">Compartir la app</button></div></fieldset>
    <div class="acciones-linea" style="margin-top:22px"><a class="enlace" href="#/ajustes/como">Cómo decide el plan</a></div>`;
}

export function tipos() {
  const fila = (t) => {
    const ids = ejerciciosDeTipo(t.id, E.ajustes); const resto = ids.length - 2;
    const texto = resto > 1 ? `${nombres(ids.slice(0, 1))}, ${minuscula(POR_ID[ids[1]].nombre)} y ${resto} más` : nombres(ids);
    return `<a class="linea alta" href="#/ajustes/tipos/${t.id}"><span><b>${esc(t.nombre)}</b><br><span class="nota">${texto}${t.retocado ? '. Lista tuya' : ''}</span></span>${ICONO.delante}</a>`;
  };
  const todos = tiposDisponibles(E.ajustes); const mios = todos.filter((t) => t.propio);
  return `<a class="atras" href="#/ajustes">${ICONO.atras}Ajustes</a><h1>Tipos de entrenamiento</h1><p class="nota" style="margin-top:6px">Son los que aparecen al planificar un día. Entra en uno para elegir sus ejercicios.</p>
    ${mios.length ? `<fieldset class="grupo"><legend>Los tuyos</legend>${mios.map(fila).join('')}</fieldset>` : ''}
    <fieldset class="grupo"><legend>De la app</legend>${todos.filter((t) => !t.propio).map(fila).join('')}</fieldset>
    <div style="margin-top:24px"><a class="boton" href="#/ajustes/tipos/nuevo">Crear un tipo</a></div>`;
}

/** Editor de un tipo. borrador: { id, nombre, ejercicios, nuevo } */
export function editorTipo(b) {
  const activos = new Set(b.ejercicios.flatMap((id) => Object.entries(POR_ID[id].musculos).filter(([, c]) => c === 1).map(([m]) => m)));
  const fuera = (id) => E.ajustes.excluidos.includes(id) || (POR_ID[id].material && !E.ajustes.material.includes(POR_ID[id].material));
  return `<a class="atras" href="#/ajustes/tipos">${ICONO.atras}Tipos</a><h1>${b.nuevo ? 'Nuevo tipo' : esc(b.nombre)}</h1>
    <fieldset class="grupo"><legend>Nombre</legend><input class="campo-texto" id="nombre-tipo" maxlength="40" autocomplete="off" value="${esc(b.nombre)}" placeholder="Por ejemplo, Pecho y espalda"></fieldset>
    <fieldset class="grupo"><legend>Músculos</legend><p class="nota">Al marcar uno se añaden ejercicios para él.</p><div class="chips">${Object.entries(MUSCULOS).map(([m, t]) => `<button data-accion="musculo-tipo" data-musculo="${m}" aria-pressed="${activos.has(m)}">${t}</button>`).join('')}</div></fieldset>
    <fieldset class="grupo"><legend>Ejercicios</legend><p class="nota">Los primeros tienen prioridad cuando falta tiempo.</p>
      ${b.ejercicios.map((id, i) => `<div class="linea"><span class="marca">${disco(POR_ID[id].rol)}</span><span style="flex:1">${POR_ID[id].nombre}${fuera(id) ? '<br><span class="nota">No se usará: está excluido o te falta el material</span>' : ''}</span>
        ${i ? `<button class="icono" data-accion="subir-tipo" data-i="${i}" aria-label="Subir ${POR_ID[id].nombre}">${ICONO.subir}</button>` : ''}<button class="icono" data-accion="quitar-tipo" data-i="${i}" aria-label="Quitar ${POR_ID[id].nombre}">${ICONO.cerrar}</button></div>`).join('') || '<p class="nota">Aún no hay ninguno.</p>'}
      <button class="enlace" data-accion="anadir-a-tipo">Añadir ejercicio</button></fieldset>
    ${!b.nuevo && E.ajustes.tipos[b.id] ? `<div style="margin-top:20px"><button class="boton peligro" data-accion="borrar-tipo">${TIPOS[b.id] ? 'Volver al original' : 'Borrar este tipo'}</button></div>` : ''}`;
}

export function ejercicios() {
  const grupos = Object.entries(PATRONES).map(([p, t]) => `<fieldset class="grupo"><legend>${t}</legend>${EJERCICIOS.filter((x) => x.patron === p).map((x) => `<label class="opcion"><input type="checkbox" value="${x.id}" data-cambio="excluir"${E.ajustes.excluidos.includes(x.id) ? '' : ' checked'}><span>${x.nombre}</span></label>`).join('')}</fieldset>`).join('');
  return `<a class="atras" href="#/ajustes">${ICONO.atras}Ajustes</a><h1>Ejercicios</h1><p class="nota" style="margin-top:6px">Desmarca los que no quieras que te proponga nunca.</p>${grupos}`;
}

export function como() {
  const d = E.ajustes.descansos;
  return `<a class="atras" href="#/ajustes">${ICONO.atras}Ajustes</a><div class="prosa"><h1>Cómo decide el plan</h1>
    <p>Cada serie aporta estímulo a unos músculos y cuesta unos minutos. El plan reparte los minutos de toda la semana entre las series que más aportan. Por eso, si un día tienes menos tiempo, los demás lo compensan.</p>
    <h2>Qué entrenas cada día</h2><p>Lo decides tú. Si repites un tipo en la misma semana, se alternan los ejercicios, salvo que hayas hecho tu propia lista.</p>
    <h2>Cómo te sugiere un entreno</h2><p>Mira las series de cada músculo en los siete días de alrededor, los días que llevas sin entrenarlo y lo que ya tienes previsto. Sugiere el tipo que cubre lo más atrasado y evita repetir músculo en días seguidos.</p>
    <h2>Cuántas series</h2><p>A partir de cuatro días por semana sube el objetivo de series. Si en una sesión sobra tiempo, se completa con más ejercicios de lo suyo.</p>
    <h2>Cuando falta tiempo</h2><p>Entran primero los ejercicios que trabajan varios músculos a la vez. Lo primero que se quita son series y ejercicios accesorios. Si aun así no cabe, los accesorios se agrupan en superseries. Los básicos son lo último que se toca.</p>
    <h2>Cuánto dura</h2><p>El cálculo suma calentamiento, preparar cada ejercicio, las series y los descansos: ${numero(d.basico / 60, 1)} min en básicos, ${numero(d.secundario / 60, 1)} en secundarios y ${numero(d.accesorio / 60, 1)} en accesorios. Después de cada entreno se compara con lo que has tardado y se corrige.</p>
    <h2>Cuándo sube el peso</h2><p>Primero sumas repeticiones con el mismo peso. Cuando llegas al máximo del rango en todas las series, sube el peso. Si te quedas por debajo del mínimo dos veces seguidas, baja un poco.</p>
    <h2>Series por músculo</h2><p>Una serie en la que el músculo es el protagonista cuenta como una. Si solo ayuda, cuenta la mitad o menos. El plan intenta que ninguno baje de cuatro por semana.</p>
    <h2>En qué se basa</h2><p>La prioridad a los ejercicios multiarticulares, el mínimo de cuatro series y las superseries siguen la revisión de Iversen y otros, «No Time to Lift?», en Sports Medicine (2021). Contar la mitad las series indirectas sigue el metaanálisis de Pelland y otros sobre volumen y frecuencia. Los objetivos exactos por músculo y los tiempos son una estimación razonable de partida, no una regla médica.</p>
    <p>Si algo te duele, para y cambia el ejercicio. Para una lesión, consulta a un profesional.</p></div>`;
}
