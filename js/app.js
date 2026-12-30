// Arranque, navegación y respuesta a los toques.
import {
  E, cargar, hoy, lunesDe, diasDe, ponerDia, planDe, nombreDia, diaMes, mayus, numero, guardarAjustes, guardarActiva,
  guardarSesion, borrarSesion, restaurar, marcarCopia, sesionesDe, guardarPeso, borrarPeso, aplazarPeso, guardarMarcas,
} from './estado.js';
import {
  POR_ID, EJERCICIOS, PATRONES, AJUSTES_INICIALES, TIPOS, PROPUESTA,
} from './datos.js';
import { disponibles, volumenDe, elegir, describirTipo, ejerciciosDeTipo } from './planificador.js';
import { leerCopia } from './copia.js';
import { FORMATO_COPIA } from './almacen.js';
import * as V from './vistas.js';
import * as T from './entreno.js';
import { activarGraficas } from './graficas.js';

const $ = (s) => document.querySelector(s);
const vista = $('#vista'); const pie = $('#pie'); const hoja = $('#hoja'); const aviso = $('#aviso');

// ---------- Navegación ----------
const ruta = () => location.hash.replace(/^#\//, '').split('/').filter(Boolean);
const ir = (r) => { if (location.hash === `#/${r}`) pintar(); else location.hash = `#/${r}`; };
const posiciones = new Map(); let rutaPintada = null;

function pintar() {
  const [a = 'semana', b, c] = ruta();
  const clave = [a, b, c].filter(Boolean).join('/');
  const misma = clave === rutaPintada;
  if (!misma && rutaPintada) posiciones.set(rutaPintada, scrollY);
  let html; let abajo = V.pestanas(a);
  const lunes = /^\d{4}-\d{2}-\d{2}$/.test(b || '') ? b : lunesDe(hoy());

  if (!E.ajustes.configurado) { html = V.bienvenida(); abajo = ''; } else if (a === 'dia' && b) { html = V.dia(b); abajo = V.pieDia(b) || V.pestanas('semana'); } else if (a === 'entreno') { html = V.entreno(); abajo = V.pieEntreno() || V.pestanas(''); } else if (a === 'progreso') html = V.progreso(b);
  else if (a === 'historial') html = b ? V.sesionGuardada(b, c === 'nuevo') : V.historial();
  else if (a === 'ajustes' && b === 'tipos' && c) {
    if (prepararBorrador(c)) { html = V.editorTipo(borrador); abajo = '<div class="ancho"><button class="boton" data-accion="guardar-tipo">Guardar</button></div>'; } else html = V.tipos();
  } else if (a === 'ajustes') html = { ejercicios: V.ejercicios, como: V.como, tipos: V.tipos }[b]?.() ?? V.ajustes();
  else { html = V.semana(lunesDe(lunes)); abajo = V.pestanas('semana'); }

  if (E.activa && a !== 'entreno' && E.ajustes.configurado && !(b === 'tipos' && c)) {
    abajo = `<a class="seguir" href="#/entreno"><span>Seguir con el entreno</span><span class="cifra">${Math.floor(T.transcurridos())} min</span></a>${V.pestanas(a === 'dia' ? 'semana' : a)}`;
  }
  vista.innerHTML = html;
  pie.innerHTML = abajo;
  document.documentElement.style.setProperty('--alto-pie', `${pie.offsetHeight}px`);
  activarGraficas(vista);
  if (!misma) {
    scrollTo(0, posiciones.get(clave) && a !== 'dia' && a !== 'entreno' ? posiciones.get(clave) : 0);
    vista.focus({ preventScroll: true });
  }
  rutaPintada = clave;
  sinConexion();
  T.pantallaEncendida(Boolean(E.activa) && a === 'entreno');
  latido();
}
addEventListener('hashchange', pintar);

/** Dice en Ajustes si la app ya está guardada entera en el móvil. */
async function sinConexion() {
  if (!$('#sin-conexion')) return;
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null);
  const p = $('#sin-conexion'); if (!p) return;
  p.textContent = reg?.active ? 'La app está lista para usarse sin conexión.' : 'La app aún no está lista para usarse sin conexión. Ábrela un momento con internet.';
}

// ---------- Editor de tipos ----------
let borrador = null;
function prepararBorrador(id) {
  if (borrador?.ruta === id) return true;
  if (id === 'nuevo') borrador = { ruta: id, id: `mio-${Date.now().toString(36)}`, nombre: '', ejercicios: [], nuevo: true };
  else {
    const t = describirTipo(id, E.ajustes);
    if (!t) return false;
    borrador = { ruta: id, id, nombre: t.nombre, ejercicios: ejerciciosDeTipo(id, E.ajustes), nuevo: false };
  }
  return true;
}
const primero = (id) => Object.entries(POR_ID[id].musculos).find(([, c]) => c === 1)[0];
const trabaja = (id, m) => POR_ID[id].musculos[m] === 1;
addEventListener('hashchange', () => { if (ruta()[1] !== 'tipos' || ruta()[2] !== borrador?.ruta) borrador = null; }, { capture: true });

// ---------- Avisos y hojas ----------
let quitarAviso;
function avisar(texto, boton) {
  clearTimeout(quitarAviso);
  aviso.textContent = texto;
  if (boton) {
    const b = document.createElement('button');
    b.textContent = boton.texto; b.onclick = () => { aviso.textContent = ''; boton.hacer(); };
    aviso.append(b);
  }
  quitarAviso = setTimeout(() => { aviso.textContent = ''; }, boton ? 12000 : 3800);
}
function abrirHoja(titulo, cuerpo) {
  hoja.innerHTML = `<div class="cabecera"><h2 id="hoja-titulo">${titulo}</h2><button class="icono" data-accion="cerrar-hoja" aria-label="Cerrar">${V.ICONO.cerrar}</button></div>${cuerpo}`;
  if (!hoja.open) hoja.showModal();
}
const cerrarHoja = () => { if (hoja.open) hoja.close(); };
hoja.addEventListener('click', (ev) => { if (ev.target === hoja) cerrarHoja(); });
function confirmar(titulo, texto, si, accion) {
  abrirHoja(titulo, `<p class="nota" style="margin-bottom:18px">${texto}</p><button class="boton peligro" id="si">${si}</button><button class="boton suave" data-accion="cerrar-hoja">Cancelar</button>`);
  $('#si').onclick = async () => { cerrarHoja(); await accion(); };
}

// ---------- Hoja de un día ----------
let diaAbierto = null;
function hojaDia() {
  const { fecha, minutos, tipo } = diaAbierto; const previsto = diasDe(lunesDe(fecha)).dias[fecha]; const y = hoja.open ? hoja.scrollTop : 0;
  abrirHoja(`${mayus(nombreDia(fecha))}, ${diaMes(fecha)}`, `${V.selectorMinutos(minutos)}${V.selectorTipo(fecha, tipo)}
    ${previsto ? '<button class="enlace" data-accion="quitar-dia" style="color:var(--peligro);margin-top:10px">No entreno este día</button>' : ''}
    <div class="fijo-abajo"><button class="boton" data-accion="guardar-dia">${previsto ? 'Guardar' : 'Entrenar este día'}</button></div>`);
  hoja.scrollTop = y;
}
const acotar = (m) => Math.min(180, Math.max(15, m));

// ---------- Campos del entreno ----------
const aNumero = (t) => { const n = parseFloat(String(t).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
function leerCarga() {
  const ej = POR_ID[T.itemActual().id];
  const peso = aNumero($('#peso').value); const reps = Math.round(aNumero($('#reps').value) || 0);
  return { ej, peso: peso ?? (ej.corporal ? 0 : null), reps };
}
function refrescarDiscos() { const d = $('#discos'); if (d) d.innerHTML = V.discosHTML(aNumero($('#peso').value)); }
function guardarBorrador() {
  // Lo escrito en los campos sobrevive a un cierre de la app o a repintar.
  const it = T.itemActual(); const p = $('#peso'); if (!it || !p) return;
  it.peso = aNumero(p.value);
  const r = Math.round(aNumero($('#reps').value) || 0);
  if (r) it.objetivo = r;
  guardarActiva();
}

function opcionesCambio(id, accion, extra = '') {
  const ej = POR_ID[id]; const xs = disponibles(ej.patron, E.ajustes).filter((x) => x.id !== id);
  return xs.length ? `<div class="opciones">${xs.map((x) => `<button data-accion="${accion}" data-id="${x.id}" ${extra}>${x.nombre}</button>`).join('')}</div>` : '<p class="nota" style="margin:12px 0">No hay otro ejercicio parecido con tu material.</p>';
}
const enHoja = {};

// ---------- Acciones ----------
const acciones = {
  'cerrar-hoja': cerrarHoja,
  async configurar() { E.ajustes.configurado = true; await guardarAjustes(); navigator.storage?.persist?.(); rutaPintada = null; ir('semana'); },

  'abrir-dia': (el) => {
    const { fecha } = el.dataset; const s = sesionesDe(lunesDe(fecha)).filter((x) => x.fecha === fecha).pop();
    if (s) { ir(`historial/${s.id}`); return; }
    if (fecha < hoy()) { avisar('Ese día ya ha pasado.'); return; }
    const { dias } = diasDe(lunesDe(fecha));
    diaAbierto = { fecha, minutos: dias[fecha]?.min || Object.values(dias).pop()?.min || 60, tipo: dias[fecha]?.tipo || null };
    hojaDia();
  },
  'elegir-tipo': (el) => { diaAbierto.tipo = el.dataset.tipo || null; hojaDia(); },
  async minutos(el) {
    const { delta, valor } = el.dataset;
    if (hoja.open && enHoja.justo != null) { enHoja.justo = Math.max(5, valor ? +valor : enHoja.justo + +delta); hojaJusto(); return; }
    if (hoja.open) { diaAbierto.minutos = acotar(valor ? +valor : diaAbierto.minutos + +delta); hojaDia(); return; }
    const fecha = ruta()[1]; const d = diasDe(lunesDe(fecha)).dias[fecha];
    await ponerDia(fecha, { min: acotar(valor ? +valor : d.min + +delta), tipo: d.tipo }); pintar();
  },
  async 'guardar-dia'() { await ponerDia(diaAbierto.fecha, { min: diaAbierto.minutos, tipo: diaAbierto.tipo }); cerrarHoja(); pintar(); },
  async 'quitar-dia'() { await ponerDia(diaAbierto.fecha, null); cerrarHoja(); if (ruta()[0] === 'dia') ir('semana'); else pintar(); },

  'opciones-ejercicio': (el) => {
    const { id, hueco, tipo } = el.dataset;
    abrirHoja(POR_ID[id].nombre, `<p class="nota">Cámbialo por otro. Se quedará así en las próximas semanas.</p>${opcionesCambio(id, 'cambiar-siempre', `data-hueco="${hueco}" data-tipo="${tipo}" data-antes="${id}"`)}
      ${E.ajustes.cambios[hueco] ? `<button class="enlace" data-accion="recomendado" data-hueco="${hueco}">Volver al recomendado</button><br>` : ''}<button class="enlace" style="color:var(--peligro)" data-accion="excluir-siempre" data-id="${id}">No proponerlo nunca</button>`);
  },
  async 'cambiar-siempre'(el) {
    const { hueco, tipo, antes, id } = el.dataset;
    const propio = E.ajustes.tipos[tipo];
    if (propio) propio.ejercicios = [...new Set(propio.ejercicios.map((x) => (x === antes ? id : x)))];
    else E.ajustes.cambios[hueco] = id;
    await guardarAjustes(); cerrarHoja(); pintar();
  },
  async recomendado(el) { delete E.ajustes.cambios[el.dataset.hueco]; await guardarAjustes(); cerrarHoja(); pintar(); },
  async 'excluir-siempre'(el) {
    const { id } = el.dataset; E.ajustes.excluidos.push(id); await guardarAjustes(); cerrarHoja(); pintar();
    avisar(`${POR_ID[id].nombre} ya no se propone.`, { texto: 'Deshacer', hacer: async () => { E.ajustes.excluidos = E.ajustes.excluidos.filter((x) => x !== id); await guardarAjustes(); pintar(); } });
  },

  async empezar(el) { T.prepararSonido(); if (await T.empezar(el.dataset.fecha)) ir('entreno'); },
  sumar(el) {
    const c = $(`#${el.dataset.campo}`); const paso = +c.dataset.paso; const v = aNumero(c.value);
    let n = v == null ? +c.dataset.inicial : v + paso * +el.dataset.signo;
    if (el.dataset.campo === 'reps') n = Math.max(1, n);
    c.value = numero(Math.max(0, n));
    refrescarDiscos(); guardarBorrador();
  },
  async 'serie-hecha'() {
    T.prepararSonido();
    const { ej, peso, reps } = leerCarga();
    if (peso == null || (peso === 0 && !ej.corporal)) { $('#peso').focus(); avisar('Anota el peso que has usado.'); return; }
    if (!reps) { $('#reps').focus(); avisar(ej.tiempo ? 'Anota los segundos.' : 'Anota las repeticiones.'); return; }
    const antes = E.activa.bloque; aviso.textContent = '';
    await T.registrar(peso, reps); pintar();
    if (E.activa.bloque !== antes) scrollTo(0, 0);
  },
  async 'mas-descanso'() { await T.alargarDescanso(30); pintar(); },
  async saltar() { await T.saltarDescanso(); pintar(); },
  async siguiente() { const a = E.activa; const i = a.bloques.findIndex((b) => b.items.some(T.pendiente)); if (i >= 0) a.bloque = i; a.elegido = null; await guardarActiva(); pintar(); scrollTo(0, 0); },
  async 'ir-a'(el) { E.activa.bloque = +el.dataset.b; E.activa.elegido = +el.dataset.i; await guardarActiva(); pintar(); scrollTo(0, 0); },
  async 'elegir-pareja'(el) { E.activa.elegido = +el.dataset.i; await guardarActiva(); pintar(); },
  async 'mas-series'(el) {
    const it = T.itemActual(); const n = it.series + +el.dataset.delta;
    if (n < Math.max(1, it.registros.length)) return;
    it.series = Math.min(12, n); await guardarActiva(); pintar();
  },
  async 'borrar-serie'(el) {
    const it = E.activa.bloques[+el.dataset.b].items[+el.dataset.i]; const [r] = it.registros.splice(+el.dataset.k, 1); it.hechas = it.registros.length;
    await guardarActiva(); pintar();
    avisar('Serie borrada.', { texto: 'Deshacer', hacer: async () => { it.registros.splice(+el.dataset.k, 0, r); it.hechas = it.registros.length; await guardarActiva(); pintar(); } });
  },
  'cambiar-hoy': (el) => {
    const { b, i } = el.dataset;
    abrirHoja('Cambiar solo por hoy', opcionesCambio(E.activa.bloques[+b].items[+i].id, 'aplicar-cambio', `data-b="${b}" data-i="${i}"`));
  },
  async 'aplicar-cambio'(el) { await T.cambiarEjercicio(+el.dataset.b, +el.dataset.i, el.dataset.id); cerrarHoja(); pintar(); },
  'anadir-ejercicio': () => hojaAnadir(new Set(E.activa.bloques.flatMap((b) => b.items.map((x) => x.id))), 'aplicar-anadir'),
  async 'aplicar-anadir'(el) { await T.anadirEjercicio(el.dataset.id); cerrarHoja(); pintar(); scrollTo(0, 0); },
  'voy-justo': () => { enHoja.justo = Math.max(5, Math.round(Math.min(T.restantes(), Math.max(5, E.activa.minutos - T.transcurridos())) / 5) * 5); hojaJusto(); },
  async 'aplicar-justo'() {
    const { quitados, recortados } = await T.ajustarA(enHoja.justo); cerrarHoja(); pintar(); scrollTo(0, 0);
    const t = [quitados.length && `Quitado: ${V.lista(quitados)}.`, recortados.length && `Menos series en ${V.lista(recortados)}.`].filter(Boolean).join(' ');
    avisar(t || 'Ya cabe en ese tiempo. No he cambiado nada.');
  },
  terminar: () => {
    const items = E.activa.bloques.flatMap((b) => b.items); const hechas = items.reduce((a, x) => a + x.registros.length, 0);
    const total = items.reduce((a, x) => a + x.series, 0);
    if (hechas && hechas >= total) { guardarEntreno(); return; }
    abrirHoja('Terminar entreno', hechas
      ? `<p class="nota" style="margin-bottom:18px">Has hecho ${hechas} de ${total} series. Lo que falta se tendrá en cuenta en los próximos días de la semana.</p><button class="boton" data-accion="guardar-entreno">Guardar entreno</button><button class="boton peligro" data-accion="descartar">Descartarlo</button>`
      : '<p class="nota" style="margin-bottom:18px">No has apuntado ninguna serie, así que no hay nada que guardar.</p><button class="boton peligro" data-accion="descartar">Salir sin guardar</button><button class="boton suave" data-accion="cerrar-hoja">Seguir entrenando</button>');
  },
  'guardar-entreno': () => { cerrarHoja(); return guardarEntreno(); },
  descartar: () => {
    const n = E.activa.bloques.flatMap((b) => b.items).reduce((a, x) => a + x.registros.length, 0);
    const salir = async () => { await T.descartar(); cerrarHoja(); ir('semana'); };
    if (!n) return salir();
    return confirmar('Descartar entreno', `Se borrarán las ${n} series que has apuntado.`, 'Descartar', salir);
  },

  'borrar-sesion': (el) => confirmar('Borrar entreno', 'Se borrarán todas sus series y dejará de contar en tus gráficas.', 'Borrar entreno', async () => { await borrarSesion(el.dataset.id); ir('historial'); }),
  async descanso(el) { const d = E.ajustes.descansos; const { rol, delta } = el.dataset; d[rol] = Math.min(300, Math.max(30, d[rol] + +delta)); await guardarAjustes(); pintar(); },
  async 'reiniciar-ritmo'() { E.ajustes.ritmo = AJUSTES_INICIALES.ritmo; await guardarAjustes(); pintar(); },
  exportar, importar: () => $('#archivo').click(),

  // Tipos de entrenamiento
  'musculo-tipo': (el) => {
    const m = el.dataset.musculo; leerNombreTipo();
    if (borrador.ejercicios.some((id) => trabaja(id, m))) borrador.ejercicios = borrador.ejercicios.filter((id) => primero(id) !== m && !(trabaja(id, m) && !borrador.ejercicios.some((x) => primero(x) === m)));
    else for (const [p, v] of PROPUESTA[m]) { const ej = elegir(p, v, E.ajustes); if (ej && !borrador.ejercicios.includes(ej.id)) borrador.ejercicios.push(ej.id); }
    pintar();
  },
  'subir-tipo': (el) => { const i = +el.dataset.i; const l = borrador.ejercicios; leerNombreTipo(); [l[i - 1], l[i]] = [l[i], l[i - 1]]; pintar(); },
  'quitar-tipo': (el) => { leerNombreTipo(); borrador.ejercicios.splice(+el.dataset.i, 1); pintar(); },
  'anadir-a-tipo': () => { leerNombreTipo(); hojaAnadir(new Set(borrador.ejercicios), 'aplicar-a-tipo'); },
  'aplicar-a-tipo': (el) => { borrador.ejercicios.push(el.dataset.id); cerrarHoja(); pintar(); },
  async 'guardar-tipo'() {
    leerNombreTipo();
    if (!borrador.nombre) { $('#nombre-tipo').focus(); avisar('Ponle un nombre.'); return; }
    if (!borrador.ejercicios.length) { avisar('Añade al menos un ejercicio.'); return; }
    E.ajustes.tipos[borrador.id] = { nombre: borrador.nombre, ejercicios: borrador.ejercicios };
    await guardarAjustes(); borrador = null; ir('ajustes/tipos'); avisar('Tipo guardado.');
  },
  'borrar-tipo': () => {
    const { id, nombre } = borrador; const serie = Boolean(TIPOS[id]);
    confirmar(serie ? 'Volver al original' : 'Borrar tipo', serie ? 'Recuperará los ejercicios que trae la app.' : `«${V.nombreTipo(id) || nombre}» dejará de aparecer al planificar. Tus entrenos guardados no se tocan.`, serie ? 'Recuperar' : 'Borrar', async () => {
      delete E.ajustes.tipos[id]; await guardarAjustes(); borrador = null; ir('ajustes/tipos');
    });
  },
  async compartir() {
    const url = location.origin + location.pathname;
    if (navigator.share) { try { await navigator.share({ title: 'Entreno', text: 'App para planificar y registrar tus entrenos. Ábrela en Safari y añádela a la pantalla de inicio.', url }); } catch (e) { if (e.name !== 'AbortError') throw e; } return; }
    await navigator.clipboard.writeText(url); avisar('Enlace copiado.');
  },

  // Peso y fuerza
  async 'guardar-peso'() {
    const kg = aNumero($('#peso-hoy').value);
    if (!kg || kg < 25 || kg > 350) { $('#peso-hoy').focus(); avisar('Escribe tu peso en kilos.'); return; }
    await guardarPeso(Math.round(kg * 10) / 10); pintar(); avisar('Peso guardado.');
  },
  async 'aplazar-peso'() { await aplazarPeso(); pintar(); },
  async 'borrar-peso'(el) {
    const p = E.pesos.find((x) => x.fecha === el.dataset.fecha); await borrarPeso(p.fecha); pintar();
    avisar('Peso borrado.', { texto: 'Deshacer', hacer: async () => { await guardarPeso(p.kg, p.fecha); pintar(); } });
  },
  'ver-fuerza': () => {
    const falta = [!E.pesos.length && 'tu peso', !E.ajustes.perfil.tabla && 'con quién compararte'].filter(Boolean);
    if (falta.length) avisar(`Falta ${V.lista(falta)}.`); else pintar();
  },
  marca: (el) => {
    const { id } = el.dataset; const m = E.marcas[id];
    abrirHoja(POR_ID[id].nombre, `<p class="nota">Tu mejor serie, aunque la hicieras antes de usar la app. Con el peso de la barra incluido.</p>
      <div class="linea"><span>Peso</span><span class="con-unidad"><input id="marca-peso" inputmode="decimal" autocomplete="off" value="${m ? numero(m.peso) : ''}" placeholder="–" aria-label="Peso en kilos"> kg</span></div>
      <div class="linea"><span>Repeticiones</span><span class="con-unidad"><input id="marca-reps" inputmode="numeric" autocomplete="off" value="${m ? m.reps : ''}" placeholder="–" aria-label="Repeticiones"></span></div>
      <div style="margin-top:20px"><button class="boton" data-accion="guardar-marca" data-id="${id}">Guardar marca</button>${m ? `<button class="boton peligro" data-accion="borrar-marca" data-id="${id}">Borrar marca</button>` : ''}</div>`);
  },
  async 'guardar-marca'(el) {
    const peso = aNumero($('#marca-peso').value); const reps = Math.round(aNumero($('#marca-reps').value) || 0);
    if (!peso || peso > 600) { $('#marca-peso').focus(); avisar('Escribe el peso en kilos.'); return; }
    if (reps < 1 || reps > 10) { $('#marca-reps').focus(); avisar('Pon entre 1 y 10 repeticiones. Con más, el cálculo no es fiable.'); return; }
    E.marcas[el.dataset.id] = { peso, reps, fecha: hoy() }; await guardarMarcas(); cerrarHoja(); pintar();
  },
  async 'borrar-marca'(el) { delete E.marcas[el.dataset.id]; await guardarMarcas(); cerrarHoja(); pintar(); },
};
function leerNombreTipo() { const c = $('#nombre-tipo'); if (c) borrador.nombre = c.value.trim(); }
function hojaAnadir(ya, accion) {
  abrirHoja('Añadir ejercicio', Object.entries(PATRONES).map(([p, t]) => {
    const xs = EJERCICIOS.filter((x) => x.patron === p && !ya.has(x.id));
    return xs.length ? `<h3 style="margin-top:16px">${t}</h3><div class="opciones" style="margin-top:6px">${xs.map((x) => `<button data-accion="${accion}" data-id="${x.id}">${x.nombre}</button>`).join('')}</div>` : '';
  }).join(''));
}
function hojaJusto() {
  abrirHoja('¿Cuántos minutos te quedan?', `<p class="nota">Quito primero los accesorios y guardo los básicos.</p>${V.selectorMinutos(enHoja.justo).replace(/<div class="rapidos">.*$/s, '')}<div style="margin-top:20px"><button class="boton" data-accion="aplicar-justo">Ajustar entreno</button></div>`);
}
hoja.addEventListener('close', () => { enHoja.justo = null; diaAbierto = null; });

async function guardarEntreno() {
  const r = await T.terminar();
  if (!r) { ir('semana'); return; }
  E.ajustes.ritmo = r.ritmo; await guardarAjustes();
  ir(`historial/${r.sesion.id}/nuevo`);
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-accion]');
  if (!el) return;
  Promise.resolve(acciones[el.dataset.accion]?.(el)).catch(fallo);
});

// ---------- Cambios en formularios ----------
const enRango = (el, min, max) => { const n = aNumero(el.value); return n != null && n >= min && n <= max ? n : null; };
function personal(clave, el, min, max, aviso) {
  const n = enRango(el, min, max);
  if (el.value.trim() && n == null) avisar(aviso);
  E.ajustes.perfil[clave] = n == null ? null : Math.round(n);
}
const cambios = {
  estilo: (el) => { E.ajustes.estilo = el.value; },
  tabla: (el) => { E.ajustes.perfil.tabla = el.value || null; },
  altura: (el) => personal('altura', el, 100, 250, 'Escribe la altura en centímetros, por ejemplo 178.'),
  nacimiento: (el) => personal('nacimiento', el, 1920, +el.dataset.max, 'Escribe el año con cuatro cifras.'),
  async 'peso-corporal'(el) {
    const n = enRango(el, 25, 350);
    if (n != null) await guardarPeso(Math.round(n * 10) / 10); else if (el.value.trim()) avisar('Escribe tu peso en kilos.');
  },
  objetivo: (el) => { E.ajustes.objetivo = el.value; },
  nivel: (el) => { E.ajustes.nivel = el.value; },
  material: () => { E.ajustes.material = [...vista.querySelectorAll('[data-cambio="material"]:checked')].map((x) => x.value); },
  prioridad: (el) => { if (el.value) E.ajustes.prioridad[el.dataset.musculo] = el.value; else delete E.ajustes.prioridad[el.dataset.musculo]; },
  superseries: (el) => { E.ajustes.superseries = el.checked; },
  sonido: (el) => { E.ajustes.sonido = el.checked; },
  barra: (el) => { E.ajustes.pesoBarra = +el.value; },
  excluir: (el) => { E.ajustes.excluidos = el.checked ? E.ajustes.excluidos.filter((x) => x !== el.value) : [...E.ajustes.excluidos, el.value]; },
};
document.addEventListener('change', async (ev) => {
  const el = ev.target; const d = el.dataset;
  try {
    if (el.id === 'archivo') { await importar(el.files[0]); el.value = ''; return; }
    if (d.cambio === 'ver-ejercicio') { history.replaceState(null, '', `#/progreso/${el.value}`); const y = scrollY; rutaPintada = `progreso/${el.value}`; pintar(); scrollTo(0, y); return; }
    if (cambios[d.cambio]) { await cambios[d.cambio](el); await guardarAjustes(); return; }
    if (d.editar) {
      const r = E.activa.bloques[+d.b].items[+d.i].registros[+d.k]; const v = aNumero(el.value);
      if (v == null || (d.editar === 'reps' && v < 1)) el.value = numero(r[d.editar]); else r[d.editar] = d.editar === 'reps' ? Math.round(v) : v;
      await guardarActiva(); return;
    }
    if (d.guardada) {
      const s = structuredClone(E.sesiones.find((x) => x.id === d.id)); const r = s.ejercicios[+d.i].series[+d.k]; const v = aNumero(el.value);
      if (v == null || (d.guardada === 'reps' && v < 1)) { el.value = numero(r[d.guardada]); return; }
      r[d.guardada] = d.guardada === 'reps' ? Math.round(v) : v; s.volumen = volumenDe(s.ejercicios);
      await guardarSesion(s); avisar('Cambio guardado.'); return;
    }
    if (el.id === 'peso' || el.id === 'reps') { guardarBorrador(); refrescarDiscos(); }
  } catch (e) { fallo(e); }
});
document.addEventListener('input', (ev) => { if (ev.target.id === 'peso') refrescarDiscos(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'peso-hoy') acciones['guardar-peso']().catch(fallo); });
document.addEventListener('focusin', (ev) => { if (ev.target.matches('input[inputmode]')) setTimeout(() => ev.target.select?.(), 0); });

// ---------- Reloj y descanso ----------
function latido() {
  const a = E.activa; if (!a) return;
  const r = $('#reloj'); if (r) r.innerHTML = V.reloj();
  const d = a.descanso; const c = $('#cuenta'); if (!d || !c) return;
  const queda = (d.fin - Date.now()) / 1000;
  const s = Math.max(0, Math.ceil(queda));
  c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('#barra-descanso').style.transform = `scaleX(${Math.max(0, Math.min(1, queda / ((d.fin - d.inicio) / 1000)))})`;
  if (queda <= 0 && !$('#descanso').classList.contains('fin')) {
    $('#descanso').classList.add('fin');
    $('#descanso .que').textContent = $('#descanso .que').textContent.replace('Descansa. Luego, serie', 'Ya puedes con la serie');
    if (!d.avisado) { d.avisado = true; guardarActiva(); if (queda > -3) T.pitar(); }
  }
}
setInterval(latido, 250);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { if (E.activa) guardarActiva(); return; }
  if (E.activa && ruta()[0] === 'entreno') T.pantallaEncendida(true);
  if (diaPintado !== hoy()) { diaPintado = hoy(); pintar(); }
});
let diaPintado = hoy();

// ---------- Copia de seguridad ----------
async function exportar() {
  const datos = JSON.stringify({ app: 'entreno', formato: FORMATO_COPIA, creada: new Date().toISOString(), ajustes: E.ajustes, semanas: E.semanas, sesiones: E.sesiones, pesos: E.pesos, marcas: E.marcas });
  const archivo = new File([datos], `entreno-${hoy()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [archivo] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [archivo] }); } catch (e) { if (e.name === 'AbortError') return; throw e; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(archivo); a.download = archivo.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  await marcarCopia(); pintar(); avisar('Copia guardada.');
}
async function importar(archivo) {
  if (!archivo) return;
  let c;
  try { c = leerCopia(await archivo.text()); } catch (e) { avisar(e.message); return; }
  confirmar('Recuperar copia', `La copia tiene ${c.sesiones.length} ${c.sesiones.length === 1 ? 'entreno' : 'entrenos'}. Sustituirá los ${E.sesiones.length} que hay ahora${E.activa ? ' y el entreno en marcha' : ''}.`, 'Sustituir mis datos', async () => {
    c.ajustes.configurado = true; await restaurar(c); rutaPintada = null; ir('semana'); avisar('Copia recuperada.');
  });
}

function fallo(e) {
  console.error(e);
  avisar('No se ha podido guardar. Cierra la app del todo y vuelve a abrirla.');
}
addEventListener('unhandledrejection', (ev) => fallo(ev.reason));

// ---------- Arranque ----------
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  let habia = Boolean(sw.controller); // en la primera visita aún no hay nada que actualizar
  sw.ready.then(sinConexion);
  sw.register('sw.js').then((reg) => {
    const ofrecer = (nuevo) => { if (sw.controller) avisar('Hay una versión nueva.', { texto: 'Actualizar', hacer: () => nuevo.postMessage('activar') }); };
    if (reg.waiting) ofrecer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nuevo = reg.installing;
      nuevo?.addEventListener('statechange', () => { if (nuevo.state === 'installed') ofrecer(nuevo); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && navigator.onLine) reg.update().catch(() => {}); });
  }).catch(() => {});
  sw.addEventListener('controllerchange', () => { if (habia) location.reload(); habia = true; });
}
cargar().then(() => { if (E.activa && !location.hash) location.hash = '#/entreno'; pintar(); }).catch((e) => {
  console.error(e);
  vista.innerHTML = '<h1>No se pueden abrir tus datos</h1><p class="nota" style="margin-top:8px">Cierra la app del todo y vuelve a abrirla. Si estás en una ventana privada, ábrela en una normal.</p>';
});
