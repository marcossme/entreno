import test from 'node:test';
import assert from 'node:assert/strict';
import {
  planificar, volumenDe, recortar, minutosRestantes, nuevoRitmo, tiposDisponibles, ejerciciosDeTipo, lineaDe, repetidos,
} from '../js/planificador.js';
import {
  AJUSTES_INICIALES, POR_ID, EJERCICIOS, SESIONES, PATRONES, MUSCULOS, TIPOS, TIPO_DE_SESION, PROPUESTA,
} from '../js/datos.js';
import { valorar, percentil, pesoMedio, mejorMarca } from '../js/fuerza.js';
import { sugerencia, discosPorLado, unaRep } from '../js/progresion.js';
import { leerCopia } from '../js/copia.js';

const f = (d) => `2027-01-${String(d).padStart(2, '0')}`;
const aj = (x = {}) => ({ ...structuredClone(AJUSTES_INICIALES), ...x });
const dias = (...m) => m.map((minutos, i) => ({ fecha: f(4 + i), minutos, tipo: null }));
const con = (...x) => x.map(([d, minutos, tipo = null]) => ({ fecha: f(d), minutos, tipo }));
const completo = (x = {}) => aj({ estilo: 'completo', ...x });
const items = (s) => s.bloques.flatMap((b) => b.items);

test('catálogo coherente', () => {
  assert.equal(new Set(EJERCICIOS.map((x) => x.id)).size, EJERCICIOS.length);
  for (const x of EJERCICIOS) {
    assert.ok(PATRONES[x.patron], x.id);
    assert.ok(Object.values(x.musculos).includes(1), `${x.id} sin músculo principal`);
    for (const m of Object.keys(x.musculos)) assert.ok(MUSCULOS[m], `${x.id} ${m}`);
  }
  for (const s of Object.values(SESIONES)) for (const [p] of s.huecos) assert.ok(PATRONES[p], p);
  for (const t of Object.values(TIPOS)) {
    for (const s of t.sesiones) assert.ok(SESIONES[s], s);
    for (const m of Object.keys(t.musculos)) assert.ok(MUSCULOS[m], m);
  }
  for (const [s, t] of Object.entries(TIPO_DE_SESION)) { assert.ok(SESIONES[s], s); assert.ok(TIPOS[t], t); }
  for (const m of Object.keys(MUSCULOS)) assert.ok(PROPUESTA[m].length, m);
});

test('nunca se pasa del tiempo, no repite ejercicio y respeta el material', () => {
  let n = 0;
  for (const objetivo of ['mixto', 'musculo', 'fuerza', 'salud']) {
    for (const nivel of ['inicial', 'intermedio', 'avanzado']) {
      for (const material of [['barra', 'mancuernas', 'maquinas', 'dominadas'], ['mancuernas'], ['maquinas'], []]) {
        for (const plan of [[15], [30], [60], [120], [60, 60], [90, 30], [45, 45, 45], [75, 60, 30], [60, 60, 60, 60], [90, 30, 60, 20], [45, 45, 45, 45, 45], [60, 60, 60, 60, 60, 60]]) {
          const ajustes = aj({ objetivo, nivel, material });
          const p = planificar(dias(...plan), [], ajustes);
          assert.equal(p.sesiones.length, plan.length);
          for (const s of p.sesiones) {
            n += 1;
            const xs = items(s);
            assert.ok(s.previstos <= s.minutos, `${s.previstos} > ${s.minutos}`);
            assert.ok(xs.length >= 1, `sesión vacía ${plan} ${material} ${objetivo}`);
            assert.equal(new Set(xs.map((x) => x.id)).size, xs.length);
            for (const x of xs) {
              const m = POR_ID[x.id].material;
              assert.ok(!m || material.includes(m), x.id);
              assert.ok(x.series >= 1 && x.series <= 5);
            }
          }
        }
      }
    }
  }
  assert.ok(n > 1000);
});

test('cualquier tipo elegido cabe en el tiempo y trabaja lo suyo', () => {
  for (const tipo of Object.keys(TIPOS)) {
    for (const nivel of ['inicial', 'intermedio', 'avanzado']) {
      for (const minutos of [20, 30, 45, 60, 90, 120]) {
        const [s] = planificar(con([4, minutos, tipo]), [], aj({ nivel })).sesiones;
        assert.equal(s.tipo, tipo); assert.equal(s.sugerida, null);
        assert.ok(s.previstos <= minutos, `${tipo} ${minutos}: ${s.previstos}`);
        const vol = volumenDe(items(s).map((x) => ({ id: x.id, series: Array(x.series).fill(0) })));
        const suyos = Object.entries(TIPOS[tipo].musculos).filter(([, w]) => w >= 1).map(([m]) => m);
        for (const m of suyos.slice(0, minutos < 45 ? 1 : 9)) assert.ok(vol[m] >= 2, `${tipo} ${minutos} sin ${m}`);
        if (minutos >= 30 && ['pechoTriceps', 'espaldaBiceps'].includes(tipo)) {
          assert.ok(items(s).some((x) => POR_ID[x.id].rol === 'accesorio'), `${tipo} ${minutos} sin brazo`);
        }
      }
    }
  }
});

test('manda lo que elige el usuario; lo demás se sugiere alrededor', () => {
  const p = planificar(con([4, 60, 'pierna'], [6, 60], [8, 60, 'pierna']), [], aj());
  assert.deepEqual(p.sesiones.map((s) => s.tipo).filter((t, i) => i !== 1), ['pierna', 'pierna']);
  assert.notEqual(p.sesiones[1].tipo, 'pierna');
  assert.ok(p.sesiones[1].sugerida);
  // Repetir un tipo alterna los ejercicios.
  assert.notDeepEqual(items(p.sesiones[0]).map((x) => x.id), items(p.sesiones[2]).map((x) => x.id));
});

test('tras una semana solo de pecho sugiere espalda y dice por qué', () => {
  const pecho = (fecha) => ({ fecha, tipo: 'pechoTriceps', volumen: volumenDe([{ id: 'banca', series: Array(8).fill(0) }, { id: 'triceps-polea', series: Array(4).fill(0) }]) });
  const antes = [pecho('2026-12-28'), pecho('2026-12-30')];
  const [s] = planificar(con([4, 60]), [], aj(), antes).sesiones;
  assert.equal(s.tipo, 'espaldaBiceps');
  assert.deepEqual([s.sugerida.clase, s.sugerida.musculo], ['nunca', 'espalda']);
  const espalda = { fecha: '2026-12-26', tipo: 'espaldaBiceps', volumen: volumenDe([{ id: 'dominadas', series: Array(8).fill(0) }]) };
  const pierna = { fecha: '2027-01-02', tipo: 'pierna', volumen: volumenDe([{ id: 'sentadilla', series: Array(6).fill(0) }, { id: 'rumano', series: Array(6).fill(0) }]) };
  const [t] = planificar(con([4, 60]), [], aj(), [espalda, ...antes, pierna]).sesiones;
  assert.deepEqual([t.tipo, t.sugerida.clase, t.sugerida.dias], ['espaldaBiceps', 'dias', 9]);
});

test('avisa si se repite músculo en días seguidos', () => {
  const linea = lineaDe(con([5, 60, 'pechoTriceps']), [], [], aj());
  assert.equal(repetidos('pechoTriceps', f(4), linea, aj()).musculo, 'pecho');
  assert.equal(repetidos('espaldaBiceps', f(4), linea, aj()), null);
  assert.equal(repetidos('pechoTriceps', f(7), linea, aj()), null);
});

test('tipos propios y retocados', () => {
  const tipos = { 'mio-1': { nombre: 'Pecho y espalda', ejercicios: ['banca', 'dominadas', 'remo-polea', 'aperturas-polea'] }, pierna: { nombre: 'Pierna', ejercicios: ['hack', 'curl-femoral-sentado'] } };
  const a = aj({ tipos });
  assert.equal(tiposDisponibles(a).length, Object.keys(TIPOS).length + 1);
  const p = planificar(con([4, 60, 'mio-1'], [6, 60, 'pierna']), [], a);
  assert.equal(p.sesiones[0].nombre, 'Pecho y espalda');
  assert.ok(items(p.sesiones[0]).every((x) => tipos['mio-1'].ejercicios.includes(x.id)));
  assert.deepEqual(items(p.sesiones[1]).map((x) => x.id), ['hack', 'curl-femoral-sentado']);
  // Un tipo borrado que seguía en la agenda pasa a sugerido en vez de romper.
  assert.ok(planificar(con([4, 60, 'mio-9']), [], aj()).sesiones[0].sugerida);
  assert.ok(ejerciciosDeTipo('espaldaBiceps', aj()).includes('dominadas'));
});

test('menos tiempo nunca da más series, y los pilares aguantan', () => {
  const total = (m) => items(planificar(dias(m), [], completo()).sesiones[0]).reduce((a, x) => a + x.series, 0);
  assert.ok(total(30) < total(60) && total(60) < total(90));
  const corta = items(planificar(dias(30), [], completo()).sesiones[0]).map((x) => x.id);
  assert.deepEqual(corta.slice(0, 3), ['sentadilla', 'banca', 'remo-barra']);
});

test('si un día se acorta, los otros compensan', () => {
  const normal = planificar(dias(60, 60, 60), [], completo());
  const corto = planificar(dias(90, 60, 30), [], completo());
  assert.ok(items(corto.sesiones[0]).length > items(normal.sesiones[0]).length);
});

test('lo ya entrenado cuenta al replanificar a mitad de semana', () => {
  for (const estilo of ['grupos', 'app']) {
    const a = aj({ estilo });
    const p = planificar(dias(60, 60, 60, 60), [], a); const [primera] = p.sesiones;
    const hecha = { fecha: primera.fecha, tipo: primera.tipo, volumen: volumenDe(items(primera).map((x) => ({ id: x.id, series: Array(x.series).fill(0) }))) };
    const r = planificar(con([5, 60], [7, 60], [8, 60]), [hecha], a);
    assert.notEqual(r.sesiones[0].tipo, primera.tipo);
    for (const m of ['pecho', 'espalda', 'cuadriceps']) assert.ok(r.volumen[m] >= 4, `${estilo} ${m} ${r.volumen[m]}`);
  }
});

test('prioridad y exclusiones', () => {
  const base = planificar(dias(60, 60, 60), [], completo());
  const mas = planificar(dias(60, 60, 60), [], completo({ prioridad: { hombro: 'mas' } }));
  assert.ok(mas.volumen.hombro > base.volumen.hombro);
  const sin = planificar(dias(60, 60, 60), [], aj({ excluidos: ['sentadilla', 'banca'] }));
  assert.ok(!sin.sesiones.flatMap(items).some((x) => ['sentadilla', 'banca'].includes(x.id)));
  const cambio = planificar(dias(60), [], completo({ cambios: { 'sentadilla:0': 'hack' } }));
  assert.equal(items(cambio.sesiones[0])[0].id, 'hack');
});

test('recortar en marcha respeta lo hecho y cabe en el límite', () => {
  const a = aj();
  const s = planificar(con([4, 75, 'completo']), [], a).sesiones[0];
  const b = s.bloques.map((x) => ({ ...x, items: x.items.map((y) => ({ ...y, hechas: 0 })) }));
  b[0].items[0].hechas = 2;
  for (const limite of [40, 25, 10, 0]) {
    const r = recortar(b, limite, a, 75);
    assert.ok(minutosRestantes(r, a, 75) <= limite + 1e-9, `${limite}`);
    assert.ok(r[0].items[0].series >= 2);
  }
  const r = recortar(b, 35, a, 75).flatMap((x) => x.items);
  const basicos = r.filter((x) => POR_ID[x.id].rol === 'basico').map((x) => x.series);
  assert.ok(Math.max(...basicos) - Math.min(...basicos) <= 1, `básicos descompensados ${basicos}`);
  const quitadas = b.flatMap((x) => x.items).filter((x, i) => r[i].series === 0).map((x) => POR_ID[x.id].rol);
  assert.ok(quitadas.length && !quitadas.includes('basico'));
});

test('progresión de cargas', () => {
  const ej = POR_ID.banca; const hoy = '2027-01-20';
  const h = (fecha, peso, ...reps) => ({ fecha, series: reps.map((r) => ({ peso, reps: r })) });
  assert.equal(sugerencia(ej, [4, 6], [], hoy).peso, null);
  assert.deepEqual([sugerencia(ej, [4, 6], [h('2027-01-18', 80, 6, 6, 6)], hoy)].map((x) => [x.tipo, x.peso, x.reps])[0], ['subir', 82.5, 4]);
  assert.deepEqual([sugerencia(ej, [4, 6], [h('2027-01-18', 80, 6, 5, 5)], hoy)].map((x) => [x.tipo, x.peso, x.reps])[0], ['reps', 80, 6]);
  const baja = sugerencia(ej, [4, 6], [h('2027-01-18', 80, 3, 3), h('2027-01-15', 80, 3, 4)], hoy);
  assert.equal(baja.tipo, 'bajar'); assert.equal(baja.peso, 75);
  assert.equal(sugerencia(ej, [4, 6], [h('2026-12-01', 80, 6, 6)], hoy).peso, 72.5);
  assert.equal(sugerencia(POR_ID.dominadas, [5, 10], [h('2027-01-18', 0, 10, 10, 10)], hoy).peso, 2.5);
  assert.equal(sugerencia(POR_ID.plancha, [30, 60], [h('2027-01-18', 0, 40, 40)], hoy).reps, 45);
});

test('discos y fuerza estimada', () => {
  assert.deepEqual(discosPorLado(100, 20), { discos: [25, 15], falta: 0 });
  assert.deepEqual(discosPorLado(62.5, 20), { discos: [20, 1.25], falta: 0 });
  assert.equal(discosPorLado(61, 20).falta, 1);
  assert.equal(discosPorLado(15, 20).falta, -5);
  assert.equal(Math.round(unaRep(100, 5)), 117);
});

test('el ritmo aprende despacio y con límites', () => {
  assert.equal(nuevoRitmo(1, 60, 66), 1.03);
  assert.equal(nuevoRitmo(1.5, 60, 200), 1.5);
  assert.equal(nuevoRitmo(1, 60, 3), 1);
});

test('la copia rechaza basura y limpia datos raros', () => {
  assert.throws(() => leerCopia('hola'));
  assert.throws(() => leerCopia('{"app":"otra"}'));
  const c = leerCopia(JSON.stringify({ app: 'entreno', ajustes: { objetivo: '<img>', excluidos: ['x'] }, semanas: { '2027-01-04': { '2027-01-05': 60, malo: 3 } },
    sesiones: [{ id: '"><script>', fecha: '2027-01-05', ejercicios: [{ id: 'banca', series: [{ peso: 80, reps: 5 }, { peso: 'x', reps: 'y' }] }, { id: '<b>', series: [] }] }, { fecha: 'nunca' }] }));
  assert.equal(c.ajustes.objetivo, 'mixto');
  assert.equal(c.sesiones.length, 1);
  assert.ok(/^[\w-]+$/.test(c.sesiones[0].id));
  assert.deepEqual(c.sesiones[0].ejercicios, [{ id: 'banca', series: [{ peso: 80, reps: 5 }] }]);
  // La semana venía en el formato de la primera versión (solo minutos).
  assert.deepEqual(c.semanas, { '2027-01-04': { '2027-01-05': { min: 60, tipo: null } } });
  assert.deepEqual([c.pesos, c.marcas], [[], {}]);
});

test('la copia conserva tipos, peso, marcas y perfil, y descarta lo raro', () => {
  const c = leerCopia(JSON.stringify({ app: 'entreno',
    ajustes: { estilo: 'app', perfil: { tabla: 'h', altura: 180, nacimiento: 2003 }, tipos: { 'mio-1': { nombre: '<b>Yo</b>', ejercicios: ['banca', 'nada'] }, 'x y': { nombre: 'mal', ejercicios: ['banca'] } } },
    semanas: { '2027-01-04': { '2027-01-05': { min: 45, tipo: 'mio-1' } } },
    pesos: [{ fecha: '2027-01-04', kg: 78 }, { fecha: '2027-01-01', kg: 79 }, { fecha: 'x', kg: 1 }], marcas: { banca: { peso: 90, reps: 5, fecha: '2027-01-01' }, nada: {} },
    sesiones: [{ id: 'a', fecha: '2027-01-05', plantilla: 'tipo:mio-1', tipo: 'mio-1', nombre: 'Yo', ejercicios: [{ id: 'banca', series: [{ peso: 80, reps: 5 }] }] }] }));
  assert.deepEqual(c.ajustes.perfil, { tabla: 'h', altura: 180, nacimiento: 2003 });
  assert.deepEqual(Object.keys(c.ajustes.tipos), ['mio-1']);
  assert.deepEqual(c.ajustes.tipos['mio-1'].ejercicios, ['banca']);
  assert.deepEqual(c.semanas['2027-01-04']['2027-01-05'], { min: 45, tipo: 'mio-1' });
  assert.deepEqual(c.pesos.map((p) => p.kg), [79, 78]);
  assert.deepEqual(c.marcas, { banca: { peso: 90, reps: 5, fecha: '2027-01-01' } });
  assert.deepEqual([c.sesiones[0].tipo, c.sesiones[0].nombre, c.sesiones[0].plantilla], ['mio-1', 'Yo', 'tipo:mio-1']);
});

test('valoración de fuerza', () => {
  const yo = { tabla: 'h', altura: 180, edad: 23 };
  const cerca = (a, b, t = 0.6) => assert.ok(Math.abs(a - b) <= t, `${a} ≠ ${b}`);
  // En la mediana de cada tabla, el percentil tiene que ser 50.
  cerca(valorar('banca', 80 * 1.06, 80, yo).porPeso.p, 50);
  cerca(valorar('banca', 80 * 1.56, 80, yo).compite.p, 50);
  cerca(valorar('sentadilla', 80 * 2.29, 80, yo).compite.p, 50);
  cerca(valorar('peso-muerto', 60 * 2.10, 60, { tabla: 'm' }).compite.p, 50);
  // La altura: 23,8 de IMC medio × 1,80² = 77,1 kg.
  cerca(pesoMedio(180, 23, 'h'), 77.1, 0.05);
  cerca(valorar('banca', 77.112 * 1.06, 95, yo).porAltura.p, 50);
  assert.ok(valorar('banca', 80, 95, yo).porAltura.p > valorar('banca', 80, 95, yo).porPeso.p);
  // Categorías y extremos.
  assert.deepEqual([valorar('banca', 100, 74, yo).compite.hasta, valorar('banca', 100, 74.5, yo).compite.hasta, valorar('banca', 100, 130, yo).compite.hasta], [74, 83, null]);
  assert.equal(valorar('banca', 20, 80, yo).porPeso.fuera, 'debajo');
  assert.equal(percentil(9, [5, 50], [1, 2]).fuera, 'encima');
  // Sin edad suficiente o sin tabla no se inventa nada.
  assert.equal(valorar('banca', 80, 80, { tabla: 'h', altura: 180, edad: 18 }).porPeso, null);
  assert.equal(valorar('sentadilla', 80, 80, yo).porPeso, null);
  assert.equal(valorar('banca', 80, 80, { tabla: null }), null);
  // Marca: solo series de hasta 10 y mejor las recientes.
  const h = [{ fecha: '2027-01-10', series: [{ peso: 80, reps: 5 }, { peso: 60, reps: 20 }] }, { fecha: '2026-06-01', series: [{ peso: 100, reps: 5 }] }];
  assert.equal(mejorMarca(h, null, '2027-01-12').peso, 80);
  assert.equal(mejorMarca(h, { peso: 90, reps: 5, fecha: '2027-01-12' }, '2027-01-12').peso, 90);
  assert.equal(mejorMarca([], null, '2027-01-12'), null);
  const s = sugerencia(POR_ID.banca, [4, 6], [], '2027-01-12', { peso: 90, reps: 5 });
  assert.equal(s.peso, 85);
});
