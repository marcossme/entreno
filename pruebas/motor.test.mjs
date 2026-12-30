import test from 'node:test';
import assert from 'node:assert/strict';
import { planificar, volumenDe, recortar, minutosRestantes, nuevoRitmo } from '../js/planificador.js';
import { AJUSTES_INICIALES, POR_ID, EJERCICIOS, SESIONES, PATRONES, MUSCULOS, REPARTOS } from '../js/datos.js';
import { sugerencia, discosPorLado, unaRep } from '../js/progresion.js';
import { leerCopia } from '../js/copia.js';

const f = (d) => `2027-01-${String(d).padStart(2, '0')}`;
const aj = (x = {}) => ({ ...structuredClone(AJUSTES_INICIALES), ...x });
const dias = (...m) => m.map((minutos, i) => ({ fecha: f(4 + i), minutos }));
const items = (s) => s.bloques.flatMap((b) => b.items);

test('catálogo coherente', () => {
  assert.equal(new Set(EJERCICIOS.map((x) => x.id)).size, EJERCICIOS.length);
  for (const x of EJERCICIOS) {
    assert.ok(PATRONES[x.patron], x.id);
    assert.ok(Object.values(x.musculos).includes(1), `${x.id} sin músculo principal`);
    for (const m of Object.keys(x.musculos)) assert.ok(MUSCULOS[m], `${x.id} ${m}`);
  }
  for (const s of Object.values(SESIONES)) for (const [p] of s.huecos) assert.ok(PATRONES[p], p);
  for (const r of Object.values(REPARTOS)) for (const s of r) assert.ok(SESIONES[s], s);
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

test('menos tiempo nunca da más series, y los pilares aguantan', () => {
  const total = (m) => items(planificar(dias(m), [], aj()).sesiones[0]).reduce((a, x) => a + x.series, 0);
  assert.ok(total(30) < total(60) && total(60) < total(90));
  const corta = items(planificar(dias(30), [], aj()).sesiones[0]).map((x) => x.id);
  assert.deepEqual(corta.slice(0, 3), ['sentadilla', 'banca', 'remo-barra']);
});

test('si un día se acorta, los otros compensan', () => {
  const normal = planificar(dias(60, 60, 60), [], aj());
  const corto = planificar(dias(90, 60, 30), [], aj());
  assert.ok(items(corto.sesiones[0]).length > items(normal.sesiones[0]).length);
});

test('lo ya entrenado cuenta al replanificar a mitad de semana', () => {
  const p = planificar(dias(60, 60, 60, 60), [], aj());
  const primera = p.sesiones[0];
  const hecha = {
    fecha: primera.fecha, plantilla: primera.plantilla,
    volumen: volumenDe(items(primera).map((x) => ({ id: x.id, series: Array(x.series).fill({ peso: 1, reps: 5 }) }))),
  };
  assert.equal(primera.plantilla, 'torsoA');
  // Solo queda un día más: después de un torso, la pierna tiene que quedar cubierta.
  const r = planificar([{ fecha: f(7), minutos: 60 }], [hecha], aj());
  for (const m of ['cuadriceps', 'isquios', 'gluteo']) assert.ok(r.volumen[m] >= 4, m);
  // Y si es al día siguiente, solo pierna.
  const al = planificar([{ fecha: f(5), minutos: 60 }], [hecha], aj());
  assert.equal(SESIONES[al.sesiones[0].plantilla].zonas, 'pierna');
  // Siguen quedando tres: sigue el mismo reparto.
  const s = planificar([5, 7, 8].map((d) => ({ fecha: f(d), minutos: 60 })), [hecha], aj());
  assert.deepEqual(s.sesiones.map((x) => x.plantilla), ['piernaA', 'torsoB', 'piernaB']);
});

test('prioridad y exclusiones', () => {
  const base = planificar(dias(60, 60, 60), [], aj());
  const mas = planificar(dias(60, 60, 60), [], aj({ prioridad: { hombro: 'mas' } }));
  assert.ok(mas.volumen.hombro > base.volumen.hombro);
  const sin = planificar(dias(60, 60, 60), [], aj({ excluidos: ['sentadilla', 'banca'] }));
  assert.ok(!sin.sesiones.flatMap(items).some((x) => ['sentadilla', 'banca'].includes(x.id)));
  const cambio = planificar(dias(60), [], aj({ cambios: { 'sentadilla:0': 'hack' } }));
  assert.equal(items(cambio.sesiones[0])[0].id, 'hack');
});

test('recortar en marcha respeta lo hecho y cabe en el límite', () => {
  const a = aj();
  const s = planificar(dias(75), [], a).sesiones[0];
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
  assert.deepEqual(c.semanas, { '2027-01-04': { '2027-01-05': 60 } });
});
