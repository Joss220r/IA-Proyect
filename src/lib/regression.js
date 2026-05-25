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
      'Se aplica el modelo y = b + mX a cada temperatura para estimar las bebidas vendidas.'
  },
  {
    id: 'errors',
    label: 'Errores',
    title: 'Calculo del error',
    description:
      'El error indica que tan lejos esta la prediccion del dato real. Se usa error = y estimada - y.'
  },
  {
    id: 'squared',
    label: 'Error cuadratico',
    title: 'Error cuadratico por dato',
    description:
      'Cada error se eleva al cuadrado para medir la magnitud del fallo sin importar si fue positivo o negativo.'
  },
  {
    id: 'total',
    label: 'Error total',
    title: 'Error total del modelo',
    description:
      'Se suman los errores cuadrados para evaluar que tan bien se ajusta la recta en esta iteracion.'
  },
  {
    id: 'matrix',
    label: 'Matrices',
    title: 'Construccion de matrices',
    description:
      'La matriz X_b agrega una columna de unos para representar el intercepto b junto con la variable X.'
  },
  {
    id: 'gradients',
    label: 'Gradientes',
    title: 'Calculo de gradientes',
    description:
      'Se usa la convencion de la hoja: gradientes = X_b transpuesta por el vector de errores.'
  },
  {
    id: 'update',
    label: 'Actualizacion',
    title: 'Actualizacion de parametros',
    description:
      'Los parametros se actualizan restando learning rate por gradiente. Asi la recta cambia en la siguiente iteracion.'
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
