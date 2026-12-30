// Dibujos en SVG: la barra de la sesión, los discos a cargar y las gráficas.
import { POR_ID, MUSCULOS } from './datos.js';
import { discosPorLado } from './progresion.js';
import { numero, corta } from './estado.js';

const COLOR = { basico: 'var(--rojo)', secundario: 'var(--azul)', accesorio: 'var(--amarillo)' };
const TINTA_EN = { basico: '#fff', secundario: '#fff', accesorio: '#17242D' };
const ALTO = { basico: 66, secundario: 48, accesorio: 32 };

/**
 * La sesión como una barra cargada: el largo es el tiempo disponible, cada disco un
 * ejercicio (ancho = minutos, alto y color = papel, número = series).
 */
export function barraSesion(sesion, escalaMinutos, estado = null) {
  const W = 340; const H = 70; const cy = H / 2;
  const k = W / Math.max(escalaMinutos, sesion.minutos);
  const largo = sesion.minutos * k;
  let x = Math.max(6, sesion.calentamiento * k);
  const nombres = [];
  let discos = '';
  sesion.bloques.forEach((b, i) => {
    const total = b.minutos * k;
    const w = Math.max(3, total / b.items.length - 2);
    const x0 = x;
    b.items.forEach((it, j) => {
      const ej = POR_ID[it.id]; const h = ALTO[ej.rol];
      const hechas = estado ? it.registros?.length || 0 : 0;
      const apagado = estado && i !== estado.bloque && hechas < it.series;
      if (apagado) discos += `<rect x="${x.toFixed(1)}" y="${cy - h / 2}" width="${w.toFixed(1)}" height="${h}" rx="3.5" fill="var(--fondo)"/>`;
      discos += `<rect x="${x.toFixed(1)}" y="${cy - h / 2}" width="${w.toFixed(1)}" height="${h}" rx="3.5" fill="${COLOR[ej.rol]}"${apagado ? ' opacity="0.38"' : ''}/>`;
      if (w >= 13) discos += `<text x="${(x + w / 2).toFixed(1)}" y="${cy + 4.3}" text-anchor="middle" fill="${TINTA_EN[ej.rol]}">${it.series}</text>`;
      x += w + (j === 0 && b.items.length === 2 ? 2 : 0);
      nombres.push(`${ej.nombre}, ${it.series} series`);
    });
    if (b.items.length === 2) discos += `<rect x="${x0.toFixed(1)}" y="${H - 5}" width="${(x - x0).toFixed(1)}" height="3" rx="1.5" fill="var(--tinta)"/>`;
    x = x0 + total;
  });
  return `<svg class="barra-sesion" viewBox="0 0 ${W} ${H}" role="img" aria-label="${nombres.join('; ')}">
    <rect x="0" y="${cy - 3}" width="${largo.toFixed(1)}" height="6" rx="3" fill="var(--acero)"/>
    <rect x="0" y="${cy - 9}" width="${Math.max(4, sesion.calentamiento * k - 2).toFixed(1)}" height="18" rx="3" fill="var(--acero-2)"/>
    ${discos}</svg>`;
}

const DISCO = {
  25: ['#C4232F', '#fff', 66, 17], 20: ['#1F5FB4', '#fff', 66, 15], 15: ['#E0A100', '#17242D', 58, 14],
  10: ['#1E7F4F', '#fff', 48, 13], 5: ['#F4F6F7', '#17242D', 36, 12], 2.5: ['#3A4852', '#fff', 28, 0], 1.25: ['#8B9AA3', '#fff', 22, 0],
};

/** Los discos que van a cada lado, con los colores de competición. */
export function discosBarra(peso, barra) {
  const { discos, falta } = discosPorLado(peso, barra);
  if (falta < 0) return { svg: '', texto: `La barra sola ya pesa ${numero(barra)} kg.` };
  if (!discos.length) return { svg: '', texto: 'Solo la barra, sin discos.' };
  let x = 58; let s = '';
  for (const d of discos) {
    const [color, tinta, alto] = DISCO[d];
    const w = d >= 5 ? 24 : 13;
    s += `<rect x="${x}" y="${37 - alto / 2}" width="${w}" height="${alto}" rx="4" fill="${color}"${d === 5 || d === 2.5 ? ' stroke="#A9B6BD"' : ''}/>`;
    if (d >= 5) s += `<text x="${x + w / 2}" y="41.3" text-anchor="middle" fill="${tinta}">${d}</text>`;
    x += w + 3;
  }
  const texto = `Por lado: ${discos.map((d) => numero(d)).join(' + ')}${falta ? `. Faltan ${numero(falta)} kg que no salen con discos normales` : ''}`;
  return {
    svg: `<svg viewBox="0 0 340 74" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      <rect x="0" y="33" width="52" height="8" fill="var(--acero-2)"/><rect x="46" y="26" width="9" height="22" rx="2" fill="var(--acero-2)"/>
      <rect x="55" y="31" width="${Math.max(120, x - 30)}" height="12" rx="3" fill="var(--acero)"/>${s}</svg>`,
    texto,
  };
}

/** Series por músculo frente al objetivo de la semana. */
export function volumenMusculos(hecho, total, objetivos) {
  const max = Math.max(...Object.keys(MUSCULOS).map((m) => Math.max(total[m] || 0, objetivos[m] || 0, 1))) * 1.04;
  const pct = (v) => `${((v / max) * 100).toFixed(1)}%`;
  return `<div class="musculos">${Object.entries(MUSCULOS).map(([m, nombre]) => {
    const h = hecho[m] || 0; const t = Math.max(total[m] || 0, h);
    return `<div class="musculo"><span>${nombre}</span><span class="pista">
      ${h ? `<i class="tramo hecho" style="left:0;width:${pct(h)}"></i>` : ''}${t > h ? `<i class="tramo pendiente" style="left:${h ? `calc(${pct(h)} + 2px)` : 0};width:${h ? `calc(${pct(t - h)} - 2px)` : pct(t)}"></i>` : ''}
      <i class="meta" style="left:${pct(objetivos[m])}"></i></span>
      <span class="valor"><b>${numero(t, 1)}</b> de ${objetivos[m]}</span></div>`;
  }).join('')}</div>`;
}

function marcas(min, max, n = 4) {
  const bruto = (max - min || 1) / n;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((x) => x * pot).find((x) => x >= bruto);
  const a = Math.floor(min / paso) * paso; const b = Math.ceil(max / paso) * paso;
  const v = [];
  for (let x = a; x <= b + paso / 2; x += paso) v.push(Math.round(x * 1000) / 1000);
  return v;
}

/** puntos: [{ fecha, valor, etiqueta }] del más antiguo al más reciente. */
export function linea(puntos, unidad, etiqueta) {
  const W = 340; const H = 196; const izq = 34; const der = 14; const arr = 24; const aba = 24;
  const vs = puntos.map((p) => p.valor);
  const margen = Math.max((Math.max(...vs) - Math.min(...vs)) * 0.15, Math.max(...vs) * 0.02, 0.5);
  const ys = marcas(Math.max(0, Math.min(...vs) - margen), Math.max(...vs) + margen);
  const [y0, y1] = [ys[0], ys[ys.length - 1]];
  const t = puntos.map((p) => Date.parse(p.fecha)); const t0 = t[0]; const t1 = t[t.length - 1];
  const X = (i) => (t1 === t0 ? (izq + W - der) / 2 : izq + 6 + ((t[i] - t0) / (t1 - t0)) * (W - izq - der - 12));
  const Y = (v) => arr + (1 - (v - y0) / (y1 - y0)) * (H - arr - aba);
  const pts = puntos.map((p, i) => [X(i), Y(p.valor)]);
  const u = pts[pts.length - 1]; const ultimo = puntos[puntos.length - 1];
  const todos = puntos.length <= 14;
  const datos = JSON.stringify(puntos.map((p, i) => [+(pts[i][0]).toFixed(1), +(pts[i][1]).toFixed(1), corta(p.fecha), `${numero(p.valor, 1)} ${unidad}`, p.etiqueta]));
  return `<div class="grafica" data-linea='${datos}'><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${etiqueta}. Último valor: ${numero(ultimo.valor, 1)} ${unidad}">
    ${ys.map((v) => `<line class="rejilla" x1="${izq}" x2="${W - der}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${izq - 7}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${numero(v, 1)}</text>`).join('')}
    <text x="${puntos.length > 1 ? izq + 6 : u[0]}" y="${H - 5}" text-anchor="${puntos.length > 1 ? 'start' : 'middle'}">${corta(puntos[0].fecha)}</text>
    ${puntos.length > 1 ? `<text x="${W - der}" y="${H - 5}" text-anchor="end">${corta(ultimo.fecha)}</text>` : ''}
    <line class="guia" x1="0" x2="0" y1="${arr}" y2="${H - aba}" stroke="var(--tinta-2)" stroke-width="1" visibility="hidden"/>
    <polyline points="${pts.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ')}" fill="none" stroke="var(--azul)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${(todos ? pts : [u]).map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="var(--azul)" stroke="var(--fondo)" stroke-width="2"/>`).join('')}
    <circle class="foco" r="5.5" fill="var(--azul)" stroke="var(--fondo)" stroke-width="2" visibility="hidden"/>
    <text class="fuerte" x="${Math.min(u[0], W - der)}" y="${(u[1] - 11).toFixed(1)}" text-anchor="${puntos.length > 1 ? 'end' : 'middle'}">${numero(ultimo.valor, 1)}</text>
  </svg><div class="globo" hidden></div></div>`;
}

/** Dónde queda tu marca en una escala de referencia. escala: [{ p, kg }] de menor a mayor. */
export function escalaFuerza(kilos, escala, nombreMedia = 'Media') {
  const W = 340; const izq = 8; const der = 8; const y = 34;
  const [min, max] = [Math.min(escala[0].kg, kilos) * 0.94, Math.max(escala.at(-1).kg, kilos) * 1.04];
  const X = (kg) => izq + ((kg - min) / (max - min)) * (W - izq - der);
  const media = escala[2].kg; const xt = X(kilos); const xm = X(media);
  const ancla = (x) => (x < 45 ? 'start' : x > W - 45 ? 'end' : 'middle');
  return `<div class="grafica escala"><svg viewBox="0 0 ${W} 66" role="img" aria-label="Tú, ${numero(kilos, 0)} kg. ${nombreMedia}, ${numero(media, 0)} kg">
    <rect x="${X(escala[0].kg)}" y="${y - 4}" width="${X(escala.at(-1).kg) - X(escala[0].kg)}" height="8" rx="4" fill="var(--linea)"/>
    <rect x="${X(escala[1].kg)}" y="${y - 4}" width="${X(escala[3].kg) - X(escala[1].kg)}" height="8" fill="var(--azul-claro)"/>
    <line x1="${xm}" x2="${xm}" y1="${y - 9}" y2="${y + 11}" stroke="var(--tinta-2)" stroke-width="1.5" stroke-dasharray="4 3"/>
    <circle cx="${xt}" cy="${y}" r="7.5" fill="var(--azul)" stroke="var(--fondo)" stroke-width="2"/>
    <text class="fuerte" x="${xt}" y="${y - 16}" text-anchor="${ancla(xt)}">Tú, ${numero(kilos, 0)} kg</text>
    <text x="${xm}" y="${y + 26}" text-anchor="${ancla(xm)}">${nombreMedia}, ${numero(media, 0)} kg</text></svg></div>`;
}

/** Columnas por semana. datos: [{ lunes, valor }] */
export function columnas(datos, unidad, etiqueta) {
  const W = 340; const H = 150; const izq = 34; const arr = 18; const aba = 22;
  const ys = marcas(0, Math.max(...datos.map((d) => d.valor), 1), 3);
  const top = ys[ys.length - 1];
  const Y = (v) => arr + (1 - v / top) * (H - arr - aba);
  const banda = (W - izq) / datos.length; const w = Math.min(22, banda - 5);
  const X = (i) => izq + banda * i + (banda - w) / 2;
  const n = datos.length;
  const puntos = JSON.stringify(datos.map((d, i) => [+(X(i) + w / 2).toFixed(1), +Y(d.valor).toFixed(1), `Semana del ${corta(d.lunes)}`, `${numero(d.valor, 0)} ${unidad}`, d.detalle]));
  return `<div class="grafica" data-linea='${puntos}'><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${etiqueta}">
    ${ys.map((v) => `<line class="rejilla" x1="${izq}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${izq - 7}" y="${Y(v) + 4}" text-anchor="end">${numero(v, 0)}</text>`).join('')}
    ${datos.map((d, i) => (d.valor ? `<path d="M${X(i)} ${Y(0)}V${Y(d.valor) + 4}q0-4 4-4h${w - 8}q4 0 4 4V${Y(0)}z" fill="var(--azul)"/>` : '')).join('')}
    ${datos[n - 1].valor ? `<text class="fuerte" x="${X(n - 1) + w / 2}" y="${Y(datos[n - 1].valor) - 6}" text-anchor="middle">${numero(datos[n - 1].valor, 0)}</text>` : ''}
    <text x="${X(0) + w / 2 - 6}" y="${H - 4}">${corta(datos[0].lunes)}</text><text x="${W}" y="${H - 4}" text-anchor="end">Esta semana</text>
  </svg><div class="globo" hidden></div></div>`;
}

/** Al tocar o arrastrar sobre una gráfica, enseña el punto más cercano. */
export function activarGraficas(raiz) {
  for (const g of raiz.querySelectorAll('[data-linea]')) {
    const puntos = JSON.parse(g.dataset.linea);
    const svg = g.querySelector('svg'); const globo = g.querySelector('.globo');
    const guia = g.querySelector('.guia'); const foco = g.querySelector('.foco');
    const mover = (ev) => {
      const r = svg.getBoundingClientRect(); const esc = 340 / r.width;
      const x = (ev.clientX - r.left) * esc;
      const p = puntos.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
      if (guia) { guia.setAttribute('x1', p[0]); guia.setAttribute('x2', p[0]); guia.setAttribute('visibility', 'visible'); }
      if (foco) { foco.setAttribute('cx', p[0]); foco.setAttribute('cy', p[1]); foco.setAttribute('visibility', 'visible'); }
      globo.innerHTML = `<b>${p[3]}</b><br>${p[2]}${p[4] ? `, ${p[4]}` : ''}`;
      globo.hidden = false;
      const mitad = globo.offsetWidth / 2;
      globo.style.left = `${Math.min(r.width - mitad, Math.max(mitad, p[0] / esc))}px`;
      globo.style.top = `${p[1] / esc < 70 ? p[1] / esc + 18 : p[1] / esc - globo.offsetHeight - 16}px`;
    };
    const fuera = () => { globo.hidden = true; guia?.setAttribute('visibility', 'hidden'); foco?.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointerdown', mover);
    svg.addEventListener('pointermove', mover);
    svg.addEventListener('pointerleave', fuera);
  }
}
