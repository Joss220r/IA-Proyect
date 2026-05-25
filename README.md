# Simulador de Regresion Lineal Simple

Aplicacion web dinamica creada con Vue.js + Vite para visualizar el entrenamiento de
un modelo de regresion lineal simple con descenso por gradiente.

## Funcionalidades actuales

- Datos `X` y `y` editables por el usuario.
- Parametros iniciales editables: `b`, `m`, learning rate e iteraciones.
- Cantidad de iteraciones configurable, con presets de 3, 10, 25 y 50.
- Calculo paso a paso de predicciones, errores, error cuadratico, matrices,
  gradientes y actualizacion de parametros.
- Convencion matematica de la hoja de trabajo:
  `gradientes = X_b^T * error`.
- Controles para avanzar, retroceder y ejecutar una iteracion completa.
- Reproduccion automatica del entrenamiento con pausa, reinicio y velocidad.
- Diagnostico del error para explicar si el modelo mejora o empeora.
- Grafico SVG con ejes, marcas, puntos reales, lineas de regresion por iteracion
  y leyenda interactiva de modelos.
- Grafico de convergencia del error por iteracion.
- Comparador dinamico de learning rates para observar cual reduce mas el error.
- Modo educativo por paso con formula, importancia, efecto en el modelo y ejemplo
  usando los datos actuales.
- Chatbot educativo local basado en reglas, intenciones, diagnosticos y
  respuestas contextuales del modelo actual.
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
