export const defaultRows = [
  { x: 23, y: 10 },
  { x: 26, y: 25 },
  { x: 30, y: 50 },
  { x: 34, y: 70 },
  { x: 38, y: 100 },
  { x: 40, y: 125 }
]

export const defaultSettings = {
  b: -175,
  m: 5,
  learningRate: 0.0007,
  iterations: 3
}

export const stepDefinitions = [
  {
    id: 'predictions',
    label: 'Predicciones',
    title: 'Calculo de y estimada',
    description:
      'Se aplica el modelo y = b + mX a cada temperatura para estimar las bebidas vendidas.',
    formula: 'y^ = b + mX',
    why:
      'La prediccion es el punto de partida del entrenamiento: permite comparar lo que el modelo cree contra el dato real.',
    effect:
      'Si la recta esta lejos de los puntos, las predicciones quedan lejos y los errores creceran.'
  },
  {
    id: 'errors',
    label: 'Errores',
    title: 'Calculo del error',
    description:
      'El error indica que tan lejos esta la prediccion del dato real. Se usa error = y estimada - y.',
    formula: 'error = y^ - y',
    why:
      'El signo del error indica si el modelo esta prediciendo por encima o por debajo del valor real.',
    effect:
      'Estos errores dirigen el sentido en que deben moverse b y m durante la actualizacion.'
  },
  {
    id: 'squared',
    label: 'Error cuadratico',
    title: 'Error cuadratico por dato',
    description:
      'Cada error se eleva al cuadrado para medir la magnitud del fallo sin importar si fue positivo o negativo.',
    formula: 'error^2 = error * error',
    why:
      'Elevar al cuadrado evita que errores positivos y negativos se cancelen entre si.',
    effect:
      'Los errores grandes pesan mas, por eso el modelo intenta corregirlos con mayor fuerza.'
  },
  {
    id: 'total',
    label: 'Error total',
    title: 'Error total del modelo',
    description:
      'Se suman los errores cuadrados para evaluar que tan bien se ajusta la recta en esta iteracion.',
    formula: 'E = sum(error^2)',
    why:
      'Un solo numero resume el desempeno completo de la recta para todos los datos.',
    effect:
      'Al comparar este valor entre iteraciones se observa si el entrenamiento mejora o empeora.'
  },
  {
    id: 'matrix',
    label: 'Matrices',
    title: 'Construccion de matrices',
    description:
      'La matriz X_b agrega una columna de unos para representar el intercepto b junto con la variable X.',
    formula: 'X_b = [1, X] y theta = [b, m]',
    why:
      'La columna de unos permite calcular el intercepto b con la misma multiplicacion matricial que la pendiente.',
    effect:
      'Esta forma compacta permite obtener ambos gradientes con X_b transpuesta por error.'
  },
  {
    id: 'gradients',
    label: 'Gradientes',
    title: 'Calculo de gradientes',
    description:
      'Se usa la convencion de la hoja: gradientes = X_b transpuesta por el vector de errores.',
    formula: 'gradientes = X_b^T * error',
    why:
      'El gradiente mide cuanto contribuye cada parametro al error actual del modelo.',
    effect:
      'Un gradiente grande produce una actualizacion grande cuando se multiplica por el learning rate.'
  },
  {
    id: 'update',
    label: 'Actualizacion',
    title: 'Actualizacion de parametros',
    description:
      'Los parametros se actualizan restando learning rate por gradiente. Asi la recta cambia en la siguiente iteracion.',
    formula: 'theta nuevo = theta - learning rate * gradientes',
    why:
      'La actualizacion mueve la recta usando la informacion calculada en los errores y gradientes.',
    effect:
      'Al cambiar b y m, la siguiente iteracion produce una nueva recta y un nuevo error total.'
  }
]

export function toNumber(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function sanitizeRows(rows) {
  return rows
    .map((row) => ({
      x: toNumber(row.x, 0),
      y: toNumber(row.y, 0)
    }))
    .filter((row) => Number.isFinite(row.x) && Number.isFinite(row.y))
}

export function calculateIteration(rows, theta, learningRate, index) {
  const table = rows.map((row) => {
    const prediction = theta.b + theta.m * row.x
    const error = prediction - row.y
    const squaredError = error ** 2

    return {
      ...row,
      prediction,
      error,
      squaredError
    }
  })

  const totalError = table.reduce((sum, row) => sum + row.squaredError, 0)
  const gradientB = table.reduce((sum, row) => sum + row.error, 0)
  const gradientM = table.reduce((sum, row) => sum + row.x * row.error, 0)
  const nextTheta = {
    b: theta.b - learningRate * gradientB,
    m: theta.m - learningRate * gradientM
  }

  return {
    index,
    theta,
    table,
    totalError,
    gradients: {
      b: gradientB,
      m: gradientM
    },
    nextTheta,
    learningRate
  }
}

export function calculateTraining(rows, settings) {
  const cleanRows = sanitizeRows(rows)
  const learningRate = toNumber(settings.learningRate, defaultSettings.learningRate)
  const iterations = Math.max(1, Math.floor(toNumber(settings.iterations, defaultSettings.iterations)))
  const training = []
  let theta = {
    b: toNumber(settings.b, defaultSettings.b),
    m: toNumber(settings.m, defaultSettings.m)
  }

  for (let index = 1; index <= iterations; index += 1) {
    const iteration = calculateIteration(cleanRows, theta, learningRate, index)
    training.push(iteration)
    theta = iteration.nextTheta
  }

  return {
    rows: cleanRows,
    iterations: training,
    finalTheta: theta
  }
}

export function predict(theta, x) {
  return theta.b + theta.m * x
}

export function formatNumber(value, digits = 4) {
  if (!Number.isFinite(value)) return '0'
  const rounded = Number(value.toFixed(digits))
  return rounded.toLocaleString('es-GT', {
    maximumFractionDigits: digits
  })
}
