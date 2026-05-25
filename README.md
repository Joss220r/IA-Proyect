# Simulador de Regresion Lineal Simple

Aplicacion web dinamica creada con Vue.js + Vite para visualizar el entrenamiento de
un modelo de regresion lineal simple con descenso por gradiente.

## Funcionalidades actuales

- Datos `X` y `y` editables por el usuario.
- Parametros iniciales editables: `b`, `m`, learning rate e iteraciones.
- Calculo paso a paso de predicciones, errores, error cuadratico, matrices,
  gradientes y actualizacion de parametros.
- Convencion matematica de la hoja de trabajo:
  `gradientes = X_b^T * error`.
- Controles para avanzar, retroceder y ejecutar una iteracion completa.
- Grafico SVG de puntos reales y lineas de regresion por iteracion.
- Prediccion dinamica para cualquier valor de `X`, cargada por defecto con `42`.

## Comandos

```bash
npm install
npm run dev
npm run build
```

La app local queda disponible normalmente en:

```txt
http://localhost:5173
```
