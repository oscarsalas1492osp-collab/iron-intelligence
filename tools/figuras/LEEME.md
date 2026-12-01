# Auditoría de las figuras 3D de ejercicios

Herramientas para revisar, en hojas de contacto, la figura de cada ejercicio de la biblioteca: postura, equipo dibujado y músculo marcado.

Todas usan el servidor de desarrollo:

```bash
npx vite --port 5173 --strictPort
```

## Hojas completas

```bash
POR=60 python3 tools/figuras/capturar.py /tmp/fig/hojas 0 448 160 1 10
```

Argumentos: carpeta de salida, desde, cuántos, píxeles por figura, instante (`0` inicio, `1` postura característica; varios separados por coma) y columnas. `POR` es cuántas figuras van en cada hoja.

## Solo algunos ejercicios

```bash
python3 tools/figuras/capturar_ids.py /tmp/fig/sel "incline_db_curl,cable_fly_bench" 24 300 "0,0.5,1" 6
```

Un séptimo argumento fuerza la cámara para comparar encuadres, por ejemplo `"&az=0.95&el=0.06"`.

## En el navegador

`/tools/figuras/hoja.html?desde=0&n=48&px=220&t=1` dibuja la grilla directamente; con `ids=` muestra solo esos ejercicios.

## Otros

- `volcar.ts` escribe `ejercicios.json` con la escena que le toca a cada ejercicio (`npx vite-node tools/figuras/volcar.ts`). El archivo no se sube al repositorio.
- `medir.html?g=back,lowerback` mide el modelo anatómico por grupo; de ahí salen los cortes de las máscaras de énfasis en `src/ui/muscleFocus.ts`.
- `zona.html?x=0,0.07&y=0.95,1.15&lado=atras` dice qué grupo queda por fuera en una zona del cuerpo (así se vio que el dorsal tapa los lumbares).

Después de cambiar escenas o el dibujo, sube la clave `STORE` de `src/ui/figure/ExerciseFigure.tsx` para que los teléfonos vuelvan a dibujar las miniaturas guardadas.
