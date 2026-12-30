# Entreno

App de gimnasio para iPhone. Eliges qué días entrenas, cuánto tiempo y qué tipo de entrenamiento, o dejas que te lo sugiera. Adapta los ejercicios al tiempo, registra las series, dibuja el progreso y compara tu fuerza con datos publicados. Funciona sin conexión y los datos se quedan en el móvil.

## Instalar en el iPhone

1. Abre la dirección de la app en Safari.
2. Pulsa Compartir y elige «Añadir a pantalla de inicio».
3. Ábrela siempre desde el icono. Safari y el icono guardan los datos por separado.

## Cambiar algo

| Archivo | Qué contiene |
|---|---|
| `js/datos.js` | Ejercicios, series objetivo por músculo y tipos de entrenamiento |
| `js/planificador.js` | Las sugerencias y el algoritmo que reparte el tiempo |
| `js/fuerza.js` | Tablas de referencia y comparación de fuerza, con sus fuentes |
| `js/progresion.js` | Cuándo sube o baja el peso |
| `js/entreno.js` | El entreno en marcha y los descansos |
| `js/vistas.js`, `css/app.css` | Pantallas y aspecto |

Después de cualquier cambio:

```
node --test pruebas/*.test.mjs
node herramientas/version.mjs
```

El segundo comando actualiza la versión. Sin él, el móvil seguiría usando la copia antigua.

No cambies el identificador de un ejercicio, un tipo o una sesión ya usados: el historial los busca por ese nombre. Si cambia el formato de los datos, `js/copia.js` tiene que seguir aceptando el anterior.

## Datos

Están en IndexedDB, dentro del iPhone. La app no se conecta a ningún servidor. Las copias de seguridad se hacen desde Ajustes y son un archivo JSON.

Tipografía Archivo, con licencia SIL Open Font (`fuentes/LICENCIA-Archivo.txt`).
