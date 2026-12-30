# Entreno

App personal de gimnasio para iPhone. Adapta el plan de la semana a los días y minutos disponibles, registra las series y dibuja el progreso. Funciona sin conexión y los datos se quedan en el móvil.

## Instalar en el iPhone

1. Abre la dirección de la app en Safari.
2. Pulsa Compartir y elige «Añadir a pantalla de inicio».
3. Ábrela siempre desde el icono. Safari y el icono guardan los datos por separado.

## Cambiar algo

| Archivo | Qué contiene |
|---|---|
| `js/datos.js` | Ejercicios, series objetivo por músculo y repartos por días |
| `js/planificador.js` | El algoritmo que reparte el tiempo |
| `js/progresion.js` | Cuándo sube o baja el peso |
| `js/entreno.js` | El entreno en marcha y los descansos |
| `js/vistas.js`, `css/app.css` | Pantallas y aspecto |

Después de cualquier cambio:

```
node --test pruebas/*.test.mjs
node herramientas/version.mjs
```

El segundo comando actualiza la versión. Sin él, el móvil seguiría usando la copia antigua.

No cambies el identificador de un ejercicio ya usado: el historial lo busca por ese nombre.

## Datos

Están en IndexedDB, dentro del iPhone. La app no se conecta a ningún servidor. Las copias de seguridad se hacen desde Ajustes y son un archivo JSON.

Tipografía Archivo, con licencia SIL Open Font (`fuentes/LICENCIA-Archivo.txt`).
