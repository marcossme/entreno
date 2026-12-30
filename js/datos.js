// Catálogo de ejercicios, músculos y repartos semanales.
// Todo lo que la app "sabe" de entrenamiento y no depende del usuario está aquí.

export const MUSCULOS = {
  pecho: 'Pecho',
  espalda: 'Espalda',
  hombro: 'Hombro',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  cuadriceps: 'Cuádriceps',
  isquios: 'Isquios',
  gluteo: 'Glúteo',
  gemelo: 'Gemelo',
  abdomen: 'Abdomen',
};

// Series semanales objetivo para nivel intermedio. Las series en las que el
// músculo ayuda pero no es el protagonista cuentan la mitad.
export const OBJETIVO_SERIES = {
  pecho: 11, espalda: 14, hombro: 12, biceps: 9, triceps: 9,
  cuadriceps: 11, isquios: 9, gluteo: 9, gemelo: 6, abdomen: 6,
};

export const MATERIAL = {
  barra: 'Barra, discos y rack',
  mancuernas: 'Mancuernas y banco',
  maquinas: 'Máquinas y poleas',
  dominadas: 'Barra de dominadas y paralelas',
};

export const OBJETIVOS = {
  mixto: 'Músculo y fuerza',
  musculo: 'Ganar músculo',
  fuerza: 'Ganar fuerza',
  salud: 'Salud y forma',
};

export const NIVELES = {
  inicial: 'Menos de 6 meses',
  intermedio: 'De 6 meses a 2 años',
  avanzado: 'Más de 2 años',
};

export const ROLES = {
  basico: 'Básico',
  secundario: 'Secundario',
  accesorio: 'Accesorio',
};

export const PATRONES = {
  sentadilla: 'Sentadilla', bisagra: 'Peso muerto y bisagra', cadera: 'Empuje de cadera',
  unilateral: 'Pierna a una', cuadriceps: 'Cuádriceps aislado', isquios: 'Isquios aislado',
  gemelo: 'Gemelo', pressH: 'Press horizontal', pressI: 'Press inclinado',
  pressV: 'Press vertical', aperturas: 'Aperturas', tironV: 'Tirón vertical',
  tironH: 'Remo', lateral: 'Hombro lateral', posterior: 'Hombro posterior',
  biceps: 'Bíceps', triceps: 'Tríceps', abdomen: 'Abdomen',
};

const e = (id, nombre, patron, rol, material, musculos, paso, extra = {}) =>
  ({ id, nombre, patron, rol, material, musculos, paso, ...extra });

const B = { barra: true };          // se carga con discos en barra olímpica
const C = { corporal: true };       // peso corporal: el peso anotado es lastre
const T = { tiempo: true, corporal: true }; // se anota en segundos

// Dentro de cada patrón, el orden es el orden de preferencia.
export const EJERCICIOS = [
  // Pierna
  e('sentadilla', 'Sentadilla con barra', 'sentadilla', 'basico', 'barra', { cuadriceps: 1, gluteo: 0.5 }, 2.5, B),
  e('prensa', 'Prensa de piernas', 'sentadilla', 'basico', 'maquinas', { cuadriceps: 1, gluteo: 0.5 }, 5),
  e('sentadilla-frontal', 'Sentadilla frontal', 'sentadilla', 'basico', 'barra', { cuadriceps: 1, gluteo: 0.5 }, 2.5, B),
  e('hack', 'Sentadilla hack en máquina', 'sentadilla', 'basico', 'maquinas', { cuadriceps: 1, gluteo: 0.5 }, 5),
  e('goblet', 'Sentadilla goblet', 'sentadilla', 'secundario', 'mancuernas', { cuadriceps: 1, gluteo: 0.5 }, 2),
  e('sentadilla-libre', 'Sentadilla sin peso', 'sentadilla', 'secundario', null, { cuadriceps: 1, gluteo: 0.5 }, 2.5, C),

  e('rumano', 'Peso muerto rumano', 'bisagra', 'basico', 'barra', { isquios: 1, gluteo: 1 }, 2.5, B),
  e('peso-muerto', 'Peso muerto', 'bisagra', 'basico', 'barra', { isquios: 1, gluteo: 1, espalda: 0.5 }, 5, { ...B, maxSeries: 3 }),
  e('rumano-mancuernas', 'Peso muerto rumano con mancuernas', 'bisagra', 'secundario', 'mancuernas', { isquios: 1, gluteo: 1 }, 2),
  e('hiperextension', 'Extensión de cadera en banco', 'bisagra', 'secundario', 'maquinas', { isquios: 1, gluteo: 1 }, 2.5, C),
  e('puente-una', 'Puente de glúteo a una pierna', 'bisagra', 'secundario', null, { isquios: 0.5, gluteo: 1 }, 2.5, C),

  e('hip-thrust', 'Hip thrust con barra', 'cadera', 'secundario', 'barra', { gluteo: 1, isquios: 0.5 }, 5, B),
  e('hip-thrust-maquina', 'Hip thrust en máquina', 'cadera', 'secundario', 'maquinas', { gluteo: 1, isquios: 0.5 }, 5),
  e('puente-mancuerna', 'Puente de glúteo con mancuerna', 'cadera', 'secundario', 'mancuernas', { gluteo: 1, isquios: 0.5 }, 2),

  e('bulgara', 'Sentadilla búlgara', 'unilateral', 'secundario', 'mancuernas', { cuadriceps: 1, gluteo: 1 }, 2, { unilateral: true }),
  e('zancadas', 'Zancadas con mancuernas', 'unilateral', 'secundario', 'mancuernas', { cuadriceps: 1, gluteo: 1 }, 2, { unilateral: true }),
  e('prensa-una', 'Prensa a una pierna', 'unilateral', 'secundario', 'maquinas', { cuadriceps: 1, gluteo: 0.5 }, 5, { unilateral: true }),
  e('zancadas-libre', 'Zancadas sin peso', 'unilateral', 'secundario', null, { cuadriceps: 1, gluteo: 1 }, 2.5, { ...C, unilateral: true }),

  e('extension-cuadriceps', 'Extensión de cuádriceps', 'cuadriceps', 'accesorio', 'maquinas', { cuadriceps: 1 }, 2.5),
  e('goblet-talones', 'Goblet con talones elevados', 'cuadriceps', 'accesorio', 'mancuernas', { cuadriceps: 1 }, 2),

  e('curl-femoral-sentado', 'Curl femoral sentado', 'isquios', 'accesorio', 'maquinas', { isquios: 1 }, 2.5),
  e('curl-femoral-tumbado', 'Curl femoral tumbado', 'isquios', 'accesorio', 'maquinas', { isquios: 1 }, 2.5),
  e('curl-femoral-mancuerna', 'Curl femoral con mancuerna', 'isquios', 'accesorio', 'mancuernas', { isquios: 1 }, 1),

  e('gemelo-pie', 'Gemelo de pie en máquina', 'gemelo', 'accesorio', 'maquinas', { gemelo: 1 }, 5),
  e('gemelo-sentado', 'Gemelo sentado', 'gemelo', 'accesorio', 'maquinas', { gemelo: 1 }, 2.5),
  e('gemelo-mancuerna', 'Gemelo a una pierna con mancuerna', 'gemelo', 'accesorio', 'mancuernas', { gemelo: 1 }, 2, { unilateral: true }),
  e('gemelo-libre', 'Gemelo a una pierna', 'gemelo', 'accesorio', null, { gemelo: 1 }, 2.5, { ...C, unilateral: true }),

  // Empuje
  e('banca', 'Press de banca', 'pressH', 'basico', 'barra', { pecho: 1, triceps: 0.5, hombro: 0.25 }, 2.5, B),
  e('banca-mancuernas', 'Press de banca con mancuernas', 'pressH', 'basico', 'mancuernas', { pecho: 1, triceps: 0.5, hombro: 0.25 }, 2),
  e('press-maquina', 'Press de pecho en máquina', 'pressH', 'secundario', 'maquinas', { pecho: 1, triceps: 0.5, hombro: 0.25 }, 2.5),
  e('fondos', 'Fondos en paralelas', 'pressH', 'secundario', 'dominadas', { pecho: 1, triceps: 1 }, 2.5, C),
  e('flexiones', 'Flexiones', 'pressH', 'secundario', null, { pecho: 1, triceps: 0.5, hombro: 0.25 }, 2.5, C),

  e('inclinado-mancuernas', 'Press inclinado con mancuernas', 'pressI', 'secundario', 'mancuernas', { pecho: 1, hombro: 0.25, triceps: 0.5 }, 2),
  e('inclinado-barra', 'Press inclinado con barra', 'pressI', 'secundario', 'barra', { pecho: 1, hombro: 0.25, triceps: 0.5 }, 2.5, B),
  e('inclinado-maquina', 'Press inclinado en máquina', 'pressI', 'secundario', 'maquinas', { pecho: 1, hombro: 0.25, triceps: 0.5 }, 2.5),
  e('flexiones-pies', 'Flexiones con pies elevados', 'pressI', 'secundario', null, { pecho: 1, hombro: 0.25, triceps: 0.5 }, 2.5, C),

  e('militar', 'Press militar con barra', 'pressV', 'basico', 'barra', { hombro: 1, triceps: 0.5 }, 2.5, B),
  e('hombro-mancuernas', 'Press de hombro con mancuernas', 'pressV', 'secundario', 'mancuernas', { hombro: 1, triceps: 0.5 }, 2),
  e('hombro-maquina', 'Press de hombro en máquina', 'pressV', 'secundario', 'maquinas', { hombro: 1, triceps: 0.5 }, 2.5),
  e('flexiones-pica', 'Flexiones en pica', 'pressV', 'secundario', null, { hombro: 1, triceps: 0.5 }, 2.5, C),

  e('aperturas-polea', 'Aperturas en polea', 'aperturas', 'accesorio', 'maquinas', { pecho: 1 }, 1.25),
  e('contractora', 'Contractora de pecho', 'aperturas', 'accesorio', 'maquinas', { pecho: 1 }, 2.5),
  e('aperturas-mancuernas', 'Aperturas con mancuernas', 'aperturas', 'accesorio', 'mancuernas', { pecho: 1 }, 1),

  // Tirón
  e('dominadas', 'Dominadas', 'tironV', 'basico', 'dominadas', { espalda: 1, biceps: 0.5 }, 2.5, C),
  e('jalon', 'Jalón al pecho', 'tironV', 'secundario', 'maquinas', { espalda: 1, biceps: 0.5 }, 2.5),
  e('jalon-neutro', 'Jalón con agarre neutro', 'tironV', 'secundario', 'maquinas', { espalda: 1, biceps: 0.5 }, 2.5),
  e('pullover', 'Pullover con mancuerna', 'tironV', 'accesorio', 'mancuernas', { espalda: 1 }, 2),

  e('remo-barra', 'Remo con barra', 'tironH', 'basico', 'barra', { espalda: 1, biceps: 0.5 }, 2.5, B),
  e('remo-polea', 'Remo sentado en polea', 'tironH', 'secundario', 'maquinas', { espalda: 1, biceps: 0.5 }, 2.5),
  e('remo-apoyado', 'Remo en máquina con pecho apoyado', 'tironH', 'secundario', 'maquinas', { espalda: 1, biceps: 0.5 }, 2.5),
  e('remo-mancuerna', 'Remo con mancuerna', 'tironH', 'secundario', 'mancuernas', { espalda: 1, biceps: 0.5 }, 2, { unilateral: true }),
  e('remo-invertido', 'Remo invertido', 'tironH', 'secundario', 'dominadas', { espalda: 1, biceps: 0.5 }, 2.5, C),

  // Aislamiento de torso
  e('laterales', 'Elevaciones laterales', 'lateral', 'accesorio', 'mancuernas', { hombro: 1 }, 1),
  e('laterales-polea', 'Elevaciones laterales en polea', 'lateral', 'accesorio', 'maquinas', { hombro: 1 }, 1.25, { unilateral: true }),
  e('laterales-maquina', 'Elevaciones laterales en máquina', 'lateral', 'accesorio', 'maquinas', { hombro: 1 }, 2.5),

  e('face-pull', 'Face pull', 'posterior', 'accesorio', 'maquinas', { hombro: 1, espalda: 0.5 }, 1.25),
  e('contractora-inversa', 'Contractora inversa', 'posterior', 'accesorio', 'maquinas', { hombro: 1, espalda: 0.5 }, 2.5),
  e('pajaros', 'Pájaros con mancuernas', 'posterior', 'accesorio', 'mancuernas', { hombro: 1, espalda: 0.5 }, 1),

  e('curl-inclinado', 'Curl inclinado con mancuernas', 'biceps', 'accesorio', 'mancuernas', { biceps: 1 }, 1),
  e('curl-polea', 'Curl en polea', 'biceps', 'accesorio', 'maquinas', { biceps: 1 }, 1.25),
  e('curl-barra', 'Curl con barra', 'biceps', 'accesorio', 'barra', { biceps: 1 }, 2.5, B),
  e('curl-martillo', 'Curl martillo', 'biceps', 'accesorio', 'mancuernas', { biceps: 1 }, 1),

  e('triceps-polea', 'Extensión de tríceps en polea', 'triceps', 'accesorio', 'maquinas', { triceps: 1 }, 1.25),
  e('triceps-cabeza', 'Extensión sobre la cabeza en polea', 'triceps', 'accesorio', 'maquinas', { triceps: 1 }, 1.25),
  e('triceps-mancuerna', 'Extensión sobre la cabeza con mancuerna', 'triceps', 'accesorio', 'mancuernas', { triceps: 1 }, 1),
  e('press-frances', 'Press francés', 'triceps', 'accesorio', 'barra', { triceps: 1 }, 2.5, B),
  e('flexiones-cerradas', 'Flexiones con manos juntas', 'triceps', 'accesorio', null, { triceps: 1, pecho: 0.5 }, 2.5, C),

  e('crunch-polea', 'Crunch en polea', 'abdomen', 'accesorio', 'maquinas', { abdomen: 1 }, 2.5),
  e('piernas-colgado', 'Elevación de piernas colgado', 'abdomen', 'accesorio', 'dominadas', { abdomen: 1 }, 2.5, C),
  e('plancha', 'Plancha', 'abdomen', 'accesorio', null, { abdomen: 1 }, 5, T),
];

export const POR_ID = Object.fromEntries(EJERCICIOS.map((x) => [x.id, x]));

// Sesiones tipo. Cada hueco es [patrón, variante]; la variante elige el
// segundo o tercer ejercicio disponible para no repetir siempre el mismo.
// Los primeros `pilares` huecos son los que no se tocan salvo falta extrema.
export const SESIONES = {
  completoUnico: { nombre: 'Cuerpo completo', pilares: 3, zonas: 'completo', huecos: [
    ['sentadilla', 0], ['pressH', 0], ['tironH', 0], ['bisagra', 0], ['pressV', 1], ['tironV', 0],
    ['lateral', 0], ['isquios', 0], ['triceps', 0], ['biceps', 0], ['gemelo', 0], ['abdomen', 0]] },
  completoA: { nombre: 'Cuerpo completo A', pilares: 3, zonas: 'completo', huecos: [
    ['sentadilla', 0], ['pressH', 0], ['tironV', 0], ['tironH', 2], ['isquios', 0],
    ['lateral', 0], ['triceps', 0], ['biceps', 0], ['gemelo', 0], ['abdomen', 0]] },
  completoB: { nombre: 'Cuerpo completo B', pilares: 3, zonas: 'completo', huecos: [
    ['bisagra', 0], ['pressV', 0], ['tironH', 0], ['unilateral', 0], ['pressI', 0],
    ['posterior', 0], ['biceps', 1], ['triceps', 1], ['cuadriceps', 0], ['abdomen', 1], ['gemelo', 1]] },
  completoC: { nombre: 'Cuerpo completo C', pilares: 3, zonas: 'completo', huecos: [
    ['sentadilla', 1], ['pressI', 0], ['tironH', 1], ['cadera', 0], ['tironV', 1],
    ['lateral', 1], ['aperturas', 0], ['isquios', 1], ['triceps', 0], ['biceps', 0], ['gemelo', 0], ['abdomen', 0]] },
  torsoA: { nombre: 'Torso A', pilares: 2, zonas: 'torso', huecos: [
    ['pressH', 0], ['tironH', 0], ['pressV', 1], ['tironV', 0],
    ['lateral', 0], ['aperturas', 0], ['biceps', 0], ['triceps', 0], ['posterior', 0]] },
  torsoB: { nombre: 'Torso B', pilares: 2, zonas: 'torso', huecos: [
    ['pressV', 0], ['tironV', 0], ['pressI', 0], ['tironH', 1],
    ['posterior', 0], ['biceps', 1], ['triceps', 1], ['lateral', 1], ['aperturas', 0]] },
  piernaA: { nombre: 'Pierna A', pilares: 2, zonas: 'pierna', huecos: [
    ['sentadilla', 0], ['bisagra', 0], ['unilateral', 0], ['isquios', 0],
    ['cuadriceps', 0], ['gemelo', 0], ['abdomen', 0]] },
  piernaB: { nombre: 'Pierna B', pilares: 2, zonas: 'pierna', huecos: [
    ['bisagra', 1], ['sentadilla', 1], ['cadera', 0], ['isquios', 1],
    ['cuadriceps', 0], ['gemelo', 1], ['abdomen', 1]] },
  empujeA: { nombre: 'Empuje A', pilares: 2, zonas: 'empuje', huecos: [
    ['pressH', 0], ['pressV', 1], ['pressI', 0], ['lateral', 0], ['triceps', 0], ['aperturas', 0], ['abdomen', 0]] },
  empujeB: { nombre: 'Empuje B', pilares: 2, zonas: 'empuje', huecos: [
    ['pressV', 0], ['pressI', 0], ['pressH', 2], ['lateral', 1], ['triceps', 1], ['aperturas', 1], ['abdomen', 1]] },
  tironA: { nombre: 'Tirón A', pilares: 2, zonas: 'tiron', huecos: [
    ['tironV', 0], ['tironH', 1], ['posterior', 0], ['biceps', 0], ['tironV', 2], ['biceps', 1]] },
  tironB: { nombre: 'Tirón B', pilares: 2, zonas: 'tiron', huecos: [
    ['tironH', 0], ['tironV', 1], ['posterior', 1], ['biceps', 1], ['tironH', 2], ['biceps', 0]] },
};

// Qué sesiones tocan según los días que se entrena en la semana.
export const REPARTOS = {
  1: ['completoUnico'],
  2: ['completoA', 'completoB'],
  3: ['completoA', 'completoB', 'completoC'],
  4: ['torsoA', 'piernaA', 'torsoB', 'piernaB'],
  5: ['torsoA', 'piernaA', 'empujeB', 'tironB', 'piernaB'],
  6: ['empujeA', 'tironA', 'piernaA', 'empujeB', 'tironB', 'piernaB'],
};

export const DISCOS = [25, 20, 15, 10, 5, 2.5, 1.25];

export const AJUSTES_INICIALES = {
  objetivo: 'mixto',
  nivel: 'intermedio',
  material: ['barra', 'mancuernas', 'maquinas', 'dominadas'],
  prioridad: {},            // músculo -> 'menos' | 'mas' (sin entrada = normal)
  excluidos: [],            // ids de ejercicios que no se usan nunca
  cambios: {},              // "patrón:variante" -> id elegido por el usuario
  descansos: { basico: 150, secundario: 105, accesorio: 75 },
  superseries: true,
  sonido: true,
  pesoBarra: 20,
  ritmo: 1,                 // minutos reales / minutos previstos, se aprende solo
  configurado: false,
};
