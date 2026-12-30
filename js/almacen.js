// Datos en el propio móvil (IndexedDB). Nada sale de aquí.
const NOMBRE = 'entreno';
const VERSION = 1;
export const FORMATO_COPIA = 2;
let abierta;

function abrir() {
  abierta ||= new Promise((ok, mal) => {
    const r = indexedDB.open(NOMBRE, VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('claves')) db.createObjectStore('claves');
      if (!db.objectStoreNames.contains('sesiones')) db.createObjectStore('sesiones', { keyPath: 'id' });
    };
    r.onsuccess = () => {
      // iOS puede cerrar la conexión con la app en segundo plano: se reabre sola.
      r.result.onclose = () => { abierta = null; };
      ok(r.result);
    };
    r.onerror = () => { abierta = null; mal(r.error); };
  });
  return abierta;
}

async function operar(almacen, modo, fn, reintento = true) {
  try {
    const db = await abrir();
    return await new Promise((ok, mal) => {
      const t = db.transaction(almacen, modo);
      const r = fn(t.objectStore(almacen));
      t.oncomplete = () => ok(r?.result);
      t.onerror = () => mal(t.error);
      t.onabort = () => mal(t.error);
    });
  } catch (error) {
    if (!reintento) throw error;
    abierta = null;
    return operar(almacen, modo, fn, false);
  }
}

export const leer = (clave) => operar('claves', 'readonly', (s) => s.get(clave));
export const guardar = (clave, valor) => operar('claves', 'readwrite', (s) => s.put(valor, clave));
export const borrar = (clave) => operar('claves', 'readwrite', (s) => s.delete(clave));
export const leerSesiones = () => operar('sesiones', 'readonly', (s) => s.getAll());
export const guardarSesion = (x) => operar('sesiones', 'readwrite', (s) => s.put(x));
export const borrarSesion = (id) => operar('sesiones', 'readwrite', (s) => s.delete(id));
export async function reemplazarTodo({ ajustes, semanas, sesiones, pesos, marcas }) {
  const db = await abrir();
  await new Promise((ok, mal) => {
    const t = db.transaction(['claves', 'sesiones'], 'readwrite');
    t.objectStore('claves').clear();
    t.objectStore('sesiones').clear();
    if (ajustes) t.objectStore('claves').put(ajustes, 'ajustes');
    if (semanas) t.objectStore('claves').put(semanas, 'semanas');
    if (pesos) t.objectStore('claves').put(pesos, 'pesos');
    if (marcas) t.objectStore('claves').put(marcas, 'marcas');
    for (const s of sesiones || []) t.objectStore('sesiones').put(s);
    t.oncomplete = ok;
    t.onerror = () => mal(t.error);
    t.onabort = () => mal(t.error);
  });
}
