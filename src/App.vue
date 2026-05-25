<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  calculateTraining,
  defaultRows,
  defaultSettings,
  formatNumber,
  predict,
  stepDefinitions
} from './lib/regression'

const rows = ref(defaultRows.map((row) => ({ ...row })))
const settings = ref({ ...defaultSettings })
const currentIterationIndex = ref(0)
const currentStepIndex = ref(0)
const predictionX = ref(42)
const isPlaying = ref(false)
const playbackDelay = ref(1200)
let playbackTimer = null
const modelColors = ['#c24b36', '#236c7a', '#6f5aa7', '#b7791f', '#2f855a', '#805ad5']
const learningRateOptions = ref([0.0001, 0.0003, 0.0007, 0.001])
const chatQuestion = ref('')
const chatMessages = ref([
  {
    role: 'assistant',
    text:
      'Hola. Puedo ayudarte con regresion lineal, pendiente m, intercepto b, learning rate, errores, gradientes, matrices y predicciones del modelo actual.'
  }
])
const suggestedQuestions = [
  'Que es m?',
  'Que es b?',
  'Explica este paso',
  'Por que sube el error?',
  'Que learning rate conviene?',
  'Que son los gradientes?',
  'Cual es el modelo actual?',
  'Prediccion para X = 42',
  'Cuantas iteraciones hay?'
]

const training = computed(() => calculateTraining(rows.value, settings.value))
const currentIteration = computed(() => training.value.iterations[currentIterationIndex.value])
const currentStep = computed(() => stepDefinitions[currentStepIndex.value])
const finalPrediction = computed(() => predict(training.value.finalTheta, Number(predictionX.value)))
const previousIteration = computed(() =>
  currentIterationIndex.value > 0 ? training.value.iterations[currentIterationIndex.value - 1] : null
)
const errorDelta = computed(() => {
  if (!previousIteration.value || !currentIteration.value) return null
  return currentIteration.value.totalError - previousIteration.value.totalError
})
const playbackProgress = computed(() => {
  const totalSteps = training.value.iterations.length * stepDefinitions.length
  const currentStepNumber = currentIterationIndex.value * stepDefinitions.length + currentStepIndex.value + 1
  return totalSteps > 0 ? (currentStepNumber / totalSteps) * 100 : 0
})
const learningRateComparison = computed(() =>
  learningRateOptions.value.map((learningRate, index) => {
    const result = calculateTraining(rows.value, {
      ...settings.value,
      learningRate
    })
    const errors = result.iterations.map((iteration) => iteration.totalError)
    const finalError = errors.at(-1) ?? 0
    const initialError = errors[0] ?? 0

    return {
      id: `${learningRate}-${index}`,
      learningRate,
      result,
      errors,
      finalError,
      initialError,
      finalTheta: result.finalTheta,
      color: modelColors[index % modelColors.length],
      improved: finalError < initialError
    }
  })
)
const bestLearningRate = computed(() =>
  learningRateComparison.value.reduce(
    (best, item) => (!best || item.finalError < best.finalError ? item : best),
    null
  )
)
const maxComparisonError = computed(() =>
  Math.max(...learningRateComparison.value.map((item) => item.finalError), 1)
)
const errorDiagnosis = computed(() => {
  const iteration = currentIteration.value
  if (!iteration) {
    return {
      level: 'neutral',
      title: 'Sin datos suficientes',
      summary: 'Agrega datos X, y para calcular el entrenamiento.',
      points: []
    }
  }

  const gradientMagnitude = Math.abs(iteration.gradients.b) + Math.abs(iteration.gradients.m)
  const rate = Number(settings.value.learningRate)

  if (errorDelta.value === null) {
    return {
      level: 'neutral',
      title: 'Primera iteracion observada',
      summary:
        'Todavia no hay una iteracion anterior para comparar, pero ya se puede revisar la escala de los gradientes.',
      points: [
        `Error total actual: ${formatNumber(iteration.totalError, 2)}.`,
        `Gradiente b: ${formatNumber(iteration.gradients.b, 2)} y gradiente m: ${formatNumber(
          iteration.gradients.m,
          2
        )}.`,
        `Learning rate usado: ${formatNumber(rate, 6)}.`
      ]
    }
  }

  if (errorDelta.value > 0) {
    return {
      level: 'worse',
      title: 'El error aumento',
      summary:
        'La recta se alejo de los datos en esta iteracion. Esto suele pasar cuando el learning rate es grande para la escala de los gradientes.',
      points: [
        `El error subio ${formatNumber(errorDelta.value, 2)} respecto a la iteracion anterior.`,
        `La magnitud combinada de gradientes es ${formatNumber(gradientMagnitude, 2)}.`,
        bestLearningRate.value
          ? `En el comparador, ${formatNumber(
              bestLearningRate.value.learningRate,
              6
            )} termina con menor error para esta configuracion.`
          : 'Prueba un learning rate menor en el comparador.'
      ]
    }
  }

  if (errorDelta.value < 0) {
    return {
      level: 'better',
      title: 'El error disminuyo',
      summary:
        'La actualizacion acerco la recta a los datos reales. El paso aplicado ayudo al modelo en esta iteracion.',
      points: [
        `El error bajo ${formatNumber(Math.abs(errorDelta.value), 2)} respecto a la iteracion anterior.`,
        `El learning rate ${formatNumber(rate, 6)} produjo una mejora en este paso.`,
        'Puedes ejecutar mas iteraciones para observar si la tendencia se mantiene.'
      ]
    }
  }

  return {
    level: 'neutral',
    title: 'El error no cambio',
    summary: 'La actualizacion no produjo diferencia visible en el error total.',
    points: [
      'Puede ocurrir si los gradientes son cero o si el learning rate es demasiado pequeno.',
      `Gradiente b: ${formatNumber(iteration.gradients.b, 2)}.`,
      `Gradiente m: ${formatNumber(iteration.gradients.m, 2)}.`
    ]
  }
})

const chart = computed(() => {
  const allX = [
    ...training.value.rows.map((row) => row.x),
    Number(predictionX.value)
  ].filter(Number.isFinite)
  const allY = training.value.rows.map((row) => row.y)
  const xMin = Math.min(...allX, 0)
  const xMax = Math.max(...allX, 45)
  const lineX1 = xMin
  const lineX2 = xMax
  const modelYValues = training.value.iterations.flatMap((iteration) => [
    predict(iteration.theta, lineX1),
    predict(iteration.theta, lineX2)
  ])
  const yMin = Math.min(...allY, finalPrediction.value, ...modelYValues, 0)
  const yMax = Math.max(...allY, finalPrediction.value, ...modelYValues, 150)
  const width = 720
  const height = 360
  const padding = 44
  const innerWidth = width - padding * 2
  const innerHeight = height - padding * 2
  const xRange = Math.max(1, xMax - xMin)
  const yRange = Math.max(1, yMax - yMin)
  const scaleX = (x) => padding + ((x - xMin) / xRange) * innerWidth
  const scaleY = (y) => height - padding - ((y - yMin) / yRange) * innerHeight
  const lines = training.value.iterations.map((iteration) => ({
    index: iteration.index,
    x1: scaleX(lineX1),
    y1: scaleY(predict(iteration.theta, lineX1)),
    x2: scaleX(lineX2),
    y2: scaleY(predict(iteration.theta, lineX2)),
    color: getModelColor(iteration.index),
    active: iteration.index === currentIteration.value?.index
  }))
  const xTicks = buildTicks(xMin, xMax, 5).map((value) => ({
    value,
    x: scaleX(value),
    y: height - padding
  }))
  const yTicks = buildTicks(yMin, yMax, 5).map((value) => ({
    value,
    x: padding,
    y: scaleY(value)
  }))

  return {
    width,
    height,
    padding,
    xMin,
    xMax,
    yMin,
    yMax,
    scaleX,
    scaleY,
    lines,
    xTicks,
    yTicks
  }
})

const errorChart = computed(() => {
  const width = 720
  const height = 220
  const padding = 36
  const errors = training.value.iterations.map((iteration) => iteration.totalError)
  const maxError = Math.max(...errors, 1)
  const minIndex = 1
  const maxIndex = Math.max(training.value.iterations.length, 1)
  const scaleX = (index) =>
    padding + ((index - minIndex) / Math.max(1, maxIndex - minIndex)) * (width - padding * 2)
  const scaleY = (error) =>
    height - padding - (error / maxError) * (height - padding * 2)
  const points = training.value.iterations.map((iteration) => ({
    index: iteration.index,
    error: iteration.totalError,
    x: scaleX(iteration.index),
    y: scaleY(iteration.totalError),
    active: iteration.index === currentIteration.value?.index
  }))
  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ')

  return {
    width,
    height,
    padding,
    points,
    path,
    maxError
  }
})

const canGoBack = computed(() => currentIterationIndex.value > 0 || currentStepIndex.value > 0)
const canGoForward = computed(
  () =>
    currentIterationIndex.value < training.value.iterations.length - 1 ||
    currentStepIndex.value < stepDefinitions.length - 1
)

function clampNavigation() {
  currentIterationIndex.value = Math.min(
    currentIterationIndex.value,
    Math.max(0, training.value.iterations.length - 1)
  )
  currentStepIndex.value = Math.min(currentStepIndex.value, stepDefinitions.length - 1)
}

function updateIterations(value) {
  const nextValue = Math.max(1, Math.min(200, Math.floor(Number(value) || 1)))
  settings.value.iterations = nextValue
  clampNavigation()
}

function setIterationPreset(value) {
  settings.value.iterations = value
  clampNavigation()
}

function addRow() {
  const last = rows.value.at(-1)
  rows.value.push({
    x: last ? Number(last.x) + 1 : 0,
    y: last ? Number(last.y) : 0
  })
}

function removeRow(index) {
  if (rows.value.length <= 2) return
  rows.value.splice(index, 1)
  clampNavigation()
}

function resetDefaults() {
  stopPlayback()
  rows.value = defaultRows.map((row) => ({ ...row }))
  settings.value = { ...defaultSettings }
  currentIterationIndex.value = 0
  currentStepIndex.value = 0
  predictionX.value = 42
}

function previousStep() {
  if (currentStepIndex.value > 0) {
    currentStepIndex.value -= 1
    return
  }

  if (currentIterationIndex.value > 0) {
    currentIterationIndex.value -= 1
    currentStepIndex.value = stepDefinitions.length - 1
  }
}

function nextStep() {
  if (currentStepIndex.value < stepDefinitions.length - 1) {
    currentStepIndex.value += 1
    return
  }

  if (currentIterationIndex.value < training.value.iterations.length - 1) {
    currentIterationIndex.value += 1
    currentStepIndex.value = 0
  }
}

function advancePlayback() {
  if (canGoForward.value) {
    nextStep()
    return
  }

  stopPlayback()
}

function startPlayback() {
  if (isPlaying.value) return
  if (!canGoForward.value) {
    currentIterationIndex.value = 0
    currentStepIndex.value = 0
  }

  isPlaying.value = true
  playbackTimer = window.setInterval(advancePlayback, Number(playbackDelay.value))
}

function stopPlayback() {
  isPlaying.value = false
  if (playbackTimer) {
    window.clearInterval(playbackTimer)
    playbackTimer = null
  }
}

function togglePlayback() {
  if (isPlaying.value) {
    stopPlayback()
    return
  }

  startPlayback()
}

function resetPlayback() {
  stopPlayback()
  currentIterationIndex.value = 0
  currentStepIndex.value = 0
}

function runIteration() {
  currentStepIndex.value = stepDefinitions.length - 1
}

function goToIteration(index) {
  stopPlayback()
  currentIterationIndex.value = index
  currentStepIndex.value = 0
}

function isStepActive(stepId) {
  return currentStep.value?.id === stepId
}

function getModelColor(index) {
  return modelColors[(index - 1) % modelColors.length]
}

function buildTicks(min, max, count) {
  if (count <= 1) return [min]
  const step = (max - min) / (count - 1)
  return Array.from({ length: count }, (_, index) => min + step * index)
}

function stepExample(iteration, stepId) {
  const first = iteration?.table[0]
  if (!first) return ''

  const examples = {
    predictions: `Primer dato: y^ = ${formatNumber(iteration.theta.b, 4)} + ${formatNumber(
      iteration.theta.m,
      4
    )}(${formatNumber(first.x, 2)}) = ${formatNumber(first.prediction, 4)}`,
    errors: `Primer dato: error = ${formatNumber(first.prediction, 4)} - ${formatNumber(
      first.y,
      2
    )} = ${formatNumber(first.error, 4)}`,
    squared: `Primer dato: error^2 = ${formatNumber(first.error, 4)}^2 = ${formatNumber(
      first.squaredError,
      4
    )}`,
    total: `Error total = suma de todos los error^2 = ${formatNumber(iteration.totalError, 4)}`,
    matrix: `Para X = ${formatNumber(first.x, 2)}, la fila de X_b es [1, ${formatNumber(
      first.x,
      2
    )}]`,
    gradients: `Gradientes: b = ${formatNumber(iteration.gradients.b, 4)}, m = ${formatNumber(
      iteration.gradients.m,
      4
    )}`,
    update: `Nuevo theta: b = ${formatNumber(iteration.nextTheta.b, 4)}, m = ${formatNumber(
      iteration.nextTheta.m,
      4
    )}`
  }

  return examples[stepId] ?? ''
}

function updateLearningRateOption(index, value) {
  const nextValue = Number(value)
  learningRateOptions.value[index] = Number.isFinite(nextValue) && nextValue >= 0 ? nextValue : 0
}

function normalizeText(value) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function hasAny(words, options) {
  return options.some((option) => words.includes(option))
}

function askChat(question = chatQuestion.value) {
  const text = String(question).trim()
  if (!text) return

  chatMessages.value.push({ role: 'user', text })
  chatMessages.value.push({ role: 'assistant', text: answerQuestion(text) })
  chatQuestion.value = ''
}

function explainCurrentStep() {
  askChat('Explica este paso')
}

function answerQuestion(question) {
  const normalized = normalizeText(question)
  const words = normalized.split(' ').filter(Boolean)
  const theta = currentIteration.value?.theta ?? training.value.finalTheta
  const finalTheta = training.value.finalTheta
  const prediction = predict(finalTheta, Number(predictionX.value))
  const gradientB = currentIteration.value?.gradients.b ?? 0
  const gradientM = currentIteration.value?.gradients.m ?? 0
  const bestRate = bestLearningRate.value

  if (normalized.includes('explica este paso') || normalized.includes('paso actual')) {
    return `${currentStep.value.title}: ${currentStep.value.description} Formula: ${
      currentStep.value.formula
    }. Con los datos actuales: ${stepExample(currentIteration.value, currentStep.value.id)}.`
  }

  if (hasAny(words, ['diagnostico', 'diagnosticar', 'recomendacion', 'recomienda'])) {
    return `${errorDiagnosis.value.title}. ${errorDiagnosis.value.summary} ${errorDiagnosis.value.points.join(
      ' '
    )}`
  }

  if (
    normalized.includes('mejor learning') ||
    normalized.includes('learning conviene') ||
    normalized.includes('learning recomendado') ||
    normalized.includes('rate conviene')
  ) {
    return bestRate
      ? `Con los valores actuales del comparador, el learning rate con menor error final es ${formatNumber(
          bestRate.learningRate,
          6
        )}, con error final ${formatNumber(bestRate.finalError, 2)}.`
      : 'Todavia no hay suficientes datos para recomendar un learning rate.'
  }

  if (hasAny(words, ['iteraciones', 'iteracion']) && hasAny(words, ['cuantas', 'cantidad', 'numero'])) {
    return `La simulacion esta configurada para ${settings.value.iterations} iteraciones. Puedes cambiar esa cantidad en el panel de datos de entrada, hasta 200 para mantener la app fluida.`
  }

  if (normalized.includes('y sombrero') || normalized.includes('y estimada') || words.includes('yhat')) {
    return `y estimada, o y^, es la prediccion del modelo. Se calcula con y^ = b + mX. En este paso se compara esa prediccion contra y real.`
  }

  if (normalized.includes('error cuadratico') || normalized.includes('error al cuadrado')) {
    return 'El error cuadratico es error^2. Sirve para que errores negativos y positivos no se cancelen, y hace que errores grandes pesen mas.'
  }

  if (hasAny(words, ['cafeteria', 'bebidas', 'fria', 'frias'])) {
    return 'El caso representa una cafeteria que quiere estimar ventas de bebidas frias segun la temperatura. X es temperatura y y es cantidad de bebidas vendidas.'
  }

  if (normalized.includes('opcion 3') || normalized.includes('x b transpuesta') || normalized.includes('xt')) {
    return 'Se esta usando la opcion 3 confirmada para la hoja: gradientes = X_b^T * error. Por eso no se divide entre n ni se multiplica por 2/n.'
  }

  if (hasAny(words, ['reproducir', 'automatico', 'play', 'pausar'])) {
    return 'La reproduccion automatica avanza sola por pasos e iteraciones. Usa Reproducir para iniciar, Pausar para detener y Reiniciar recorrido para volver al primer paso.'
  }

  if (hasAny(words, ['m', 'pendiente', 'slope', 'inclinacion'])) {
    return `m es la pendiente. Indica cuanto cambia la prediccion cuando X aumenta una unidad. En la iteracion actual m = ${formatNumber(
      theta.m,
      6
    )}.`
  }

  if (hasAny(words, ['b', 'intercepto', 'sesgo', 'bias'])) {
    return `b es el intercepto o sesgo. Representa el valor base de la recta cuando X = 0. En la iteracion actual b = ${formatNumber(
      theta.b,
      6
    )}.`
  }

  if (
    normalized.includes('learning rate') ||
    hasAny(words, ['aprendizaje', 'tasa', 'rate'])
  ) {
    return `El learning rate controla el tamano del cambio aplicado a b y m. Ahora vale ${formatNumber(
      settings.value.learningRate,
      6
    )}. Si es muy grande, el error puede crecer; si es muy pequeno, el entrenamiento avanza lento.`
  }

  if (hasAny(words, ['gradiente', 'gradientes', 'gradient'])) {
    return `Los gradientes indican como actualizar los parametros. En esta hoja se usan como X_b^T * error. Actualmente gradiente_b = ${formatNumber(
      gradientB,
      4
    )} y gradiente_m = ${formatNumber(gradientM, 4)}.`
  }

  if (hasAny(words, ['error', 'errores', 'cuadratico', 'convergencia'])) {
    return `El error mide que tan lejos estan las predicciones de los datos reales. En la iteracion actual el error total es ${formatNumber(
      currentIteration.value?.totalError ?? 0,
      4
    )}. La grafica de convergencia permite ver si baja o sube entre iteraciones.`
  }

  if (hasAny(words, ['modelo', 'ecuacion', 'recta', 'actual'])) {
    return `El modelo actual es y = ${formatNumber(theta.m, 6)}X ${
      theta.b >= 0 ? '+' : '-'
    } ${formatNumber(Math.abs(theta.b), 6)}. El modelo final calculado es y = ${formatNumber(
      finalTheta.m,
      6
    )}X ${finalTheta.b >= 0 ? '+' : '-'} ${formatNumber(Math.abs(finalTheta.b), 6)}.`
  }

  if (hasAny(words, ['prediccion', 'predecir', '42', 'temperatura'])) {
    return `Con el modelo final, para X = ${formatNumber(Number(predictionX.value), 2)} la prediccion es ${formatNumber(
      prediction,
      2
    )} bebidas. Puedes cambiar el valor en el campo "Predecir X".`
  }

  if (hasAny(words, ['regresion', 'lineal'])) {
    return 'La regresion lineal simple busca una recta que relacione una variable X con una variable y. En este caso X es temperatura y y es bebidas frias vendidas.'
  }

  if (hasAny(words, ['descenso', 'iteracion', 'entrenamiento'])) {
    return 'El descenso por gradiente repite estos pasos: predecir, calcular errores, calcular gradientes y actualizar b y m. Cada iteracion produce una recta nueva.'
  }

  if (hasAny(words, ['matriz', 'matrices', 'xb', 'theta'])) {
    return 'X_b es la matriz con una columna de unos y una columna X. theta contiene [b, m]. Con X_b^T * error se calculan los dos gradientes de la hoja.'
  }

  if (hasAny(words, ['empeora', 'sube', 'aumenta', 'grande'])) {
    return `Si el error sube, normalmente el learning rate es grande para la escala de los gradientes. Diagnostico actual: ${
      errorDiagnosis.value.summary
    }`
  }

  return 'Puedo responder sobre regresion lineal, m, b, learning rate, error, gradientes, matrices, iteraciones, modelo actual o predicciones. Prueba preguntar: "que es m" o "por que sube el error".'
}

onBeforeUnmount(() => {
  stopPlayback()
})
</script>

<template>
  <main class="app-shell">
    <section class="hero-section">
      <div>
        <p class="eyebrow">Inteligencia Artificial</p>
        <h1>Simulador interactivo de regresion lineal simple</h1>
        <p class="hero-copy">
          Entrena una recta con descenso por gradiente usando la convencion de la hoja:
          gradientes = X_b transpuesta por error.
        </p>
      </div>
      <div class="hero-stats">
        <div>
          <span>Iteracion</span>
          <strong>{{ currentIteration?.index ?? 1 }}</strong>
        </div>
        <div>
          <span>Paso</span>
          <strong>{{ currentStepIndex + 1 }}/{{ stepDefinitions.length }}</strong>
        </div>
        <div>
          <span>Error total</span>
          <strong>{{ formatNumber(currentIteration?.totalError ?? 0, 2) }}</strong>
        </div>
      </div>
    </section>

    <section class="workspace-grid">
      <aside class="control-panel">
        <div class="panel-heading">
          <h2>Datos de entrada</h2>
          <button type="button" class="secondary-button" @click="resetDefaults">Restaurar</button>
        </div>

        <div class="input-grid">
          <label>
            <span>b inicial</span>
            <input v-model.number="settings.b" type="number" step="0.0001" @input="clampNavigation" />
          </label>
          <label>
            <span>m inicial</span>
            <input v-model.number="settings.m" type="number" step="0.0001" @input="clampNavigation" />
          </label>
          <label>
            <span>Learning rate</span>
            <input
              v-model.number="settings.learningRate"
              type="number"
              min="0"
              step="0.0001"
              @input="clampNavigation"
            />
          </label>
          <label>
            <span>Iteraciones</span>
            <input
              :value="settings.iterations"
              type="number"
              min="1"
              max="200"
              step="1"
              @input="updateIterations($event.target.value)"
            />
          </label>
        </div>

        <div class="preset-row">
          <button type="button" class="secondary-button" @click="setIterationPreset(3)">3 iter.</button>
          <button type="button" class="secondary-button" @click="setIterationPreset(10)">10 iter.</button>
          <button type="button" class="secondary-button" @click="setIterationPreset(25)">25 iter.</button>
          <button type="button" class="secondary-button" @click="setIterationPreset(50)">50 iter.</button>
        </div>

        <div class="editable-table">
          <div class="table-toolbar">
            <h3>Tabla X, y</h3>
            <button type="button" class="icon-button" title="Agregar fila" @click="addRow">+</button>
          </div>
          <table>
            <thead>
              <tr>
                <th>X</th>
                <th>y</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in rows" :key="index">
                <td>
                  <input v-model.number="row.x" type="number" step="0.01" />
                </td>
                <td>
                  <input v-model.number="row.y" type="number" step="0.01" />
                </td>
                <td>
                  <button
                    type="button"
                    class="icon-button danger"
                    title="Eliminar fila"
                    :disabled="rows.length <= 2"
                    @click="removeRow(index)"
                  >
                    x
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </aside>

      <section class="simulation-panel">
        <div class="panel-heading">
          <div>
            <h2>{{ currentStep.title }}</h2>
            <p>{{ currentStep.description }}</p>
          </div>
          <div class="nav-buttons">
            <button type="button" class="secondary-button" :disabled="!canGoBack" @click="previousStep">
              Anterior
            </button>
            <button type="button" class="secondary-button" @click="togglePlayback">
              {{ isPlaying ? 'Pausar' : 'Reproducir' }}
            </button>
            <button type="button" class="secondary-button" @click="resetPlayback">
              Reiniciar recorrido
            </button>
            <button type="button" class="secondary-button" @click="runIteration">
              Iteracion completa
            </button>
            <button type="button" class="primary-button" :disabled="!canGoForward" @click="nextStep">
              Siguiente
            </button>
          </div>
        </div>

        <div class="step-strip">
          <button
            v-for="(step, index) in stepDefinitions"
            :key="step.id"
            type="button"
            :class="{ active: index === currentStepIndex }"
            @click="currentStepIndex = index"
          >
            {{ step.label }}
          </button>
        </div>

        <div class="iteration-tabs">
          <button
            v-for="(iteration, index) in training.iterations"
            :key="iteration.index"
            type="button"
            :class="{ active: index === currentIterationIndex }"
            @click="goToIteration(index)"
          >
            Iteracion {{ iteration.index }}
          </button>
        </div>

        <div class="playback-panel">
          <div>
            <span>Reproduccion automatica</span>
            <strong>
              Iteracion {{ currentIteration?.index ?? 1 }}, paso {{ currentStepIndex + 1 }}
            </strong>
          </div>
          <label>
            <span>Velocidad</span>
            <select v-model.number="playbackDelay">
              <option :value="1800">Lenta</option>
              <option :value="1200">Normal</option>
              <option :value="650">Rapida</option>
            </select>
          </label>
          <div class="progress-track" aria-label="Progreso de reproduccion">
            <span :style="{ width: `${playbackProgress}%` }"></span>
          </div>
        </div>

        <article class="education-panel">
          <div>
            <span>Formula activa</span>
            <code>{{ currentStep.formula }}</code>
          </div>
          <div>
            <span>Por que importa</span>
            <p>{{ currentStep.why }}</p>
          </div>
          <div>
            <span>Efecto en el modelo</span>
            <p>{{ currentStep.effect }}</p>
          </div>
          <div>
            <span>Ejemplo con los datos actuales</span>
            <p>{{ stepExample(currentIteration, currentStep.id) }}</p>
            <button type="button" class="link-button" @click="explainCurrentStep">
              Explicar este paso en el chat
            </button>
          </div>
        </article>

        <article class="diagnosis-panel" :class="errorDiagnosis.level">
          <div>
            <span>Diagnostico del error</span>
            <h3>{{ errorDiagnosis.title }}</h3>
            <p>{{ errorDiagnosis.summary }}</p>
          </div>
          <ul>
            <li v-for="point in errorDiagnosis.points" :key="point">{{ point }}</li>
          </ul>
        </article>

        <div class="math-grid">
          <article class="table-card large">
            <h3>Tabla de calculos</h3>
            <table>
              <thead>
                <tr>
                  <th>X</th>
                  <th>y</th>
                  <th :class="{ highlight: isStepActive('predictions') }">y estimada</th>
                  <th :class="{ highlight: isStepActive('errors') }">error</th>
                  <th :class="{ highlight: isStepActive('squared') }">error^2</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in currentIteration.table" :key="`calc-${index}`">
                  <td>{{ formatNumber(row.x, 2) }}</td>
                  <td>{{ formatNumber(row.y, 2) }}</td>
                  <td :class="{ highlight: isStepActive('predictions') }">
                    {{ formatNumber(row.prediction, 4) }}
                  </td>
                  <td :class="{ highlight: isStepActive('errors') }">
                    {{ formatNumber(row.error, 4) }}
                  </td>
                  <td :class="{ highlight: isStepActive('squared') }">
                    {{ formatNumber(row.squaredError, 4) }}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="4">Error total del modelo</td>
                  <td :class="{ highlight: isStepActive('total') }">
                    {{ formatNumber(currentIteration.totalError, 4) }}
                  </td>
                </tr>
              </tfoot>
            </table>
          </article>

          <article class="table-card" :class="{ activeBlock: isStepActive('matrix') }">
            <h3>X_b y theta</h3>
            <div class="matrix-layout">
              <table>
                <thead>
                  <tr>
                    <th>unos</th>
                    <th>X</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, index) in currentIteration.table" :key="`xb-${index}`">
                    <td>1</td>
                    <td>{{ formatNumber(row.x, 2) }}</td>
                  </tr>
                </tbody>
              </table>
              <table>
                <thead>
                  <tr>
                    <th>theta</th>
                    <th>valor</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>b</td>
                    <td>{{ formatNumber(currentIteration.theta.b, 6) }}</td>
                  </tr>
                  <tr>
                    <td>m</td>
                    <td>{{ formatNumber(currentIteration.theta.m, 6) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>

          <article class="table-card" :class="{ activeBlock: isStepActive('gradients') }">
            <h3>X_b transpuesta x error</h3>
            <table>
              <tbody>
                <tr>
                  <th>Gradiente b</th>
                  <td>sum(error)</td>
                  <td>{{ formatNumber(currentIteration.gradients.b, 6) }}</td>
                </tr>
                <tr>
                  <th>Gradiente m</th>
                  <td>sum(X * error)</td>
                  <td>{{ formatNumber(currentIteration.gradients.m, 6) }}</td>
                </tr>
              </tbody>
            </table>
          </article>

          <article class="table-card" :class="{ activeBlock: isStepActive('update') }">
            <h3>Nuevo theta</h3>
            <table>
              <tbody>
                <tr>
                  <th>b nuevo</th>
                  <td>
                    {{ formatNumber(currentIteration.theta.b, 6) }} -
                    {{ formatNumber(currentIteration.learningRate, 6) }}({{
                      formatNumber(currentIteration.gradients.b, 6)
                    }})
                  </td>
                  <td>{{ formatNumber(currentIteration.nextTheta.b, 6) }}</td>
                </tr>
                <tr>
                  <th>m nuevo</th>
                  <td>
                    {{ formatNumber(currentIteration.theta.m, 6) }} -
                    {{ formatNumber(currentIteration.learningRate, 6) }}({{
                      formatNumber(currentIteration.gradients.m, 6)
                    }})
                  </td>
                  <td>{{ formatNumber(currentIteration.nextTheta.m, 6) }}</td>
                </tr>
              </tbody>
            </table>
          </article>
        </div>
      </section>
    </section>

    <section class="visual-section">
      <div class="panel-heading">
        <div>
          <h2>Grafico de los modelos</h2>
          <p>Los puntos son los datos reales. Las lineas comparan todos los modelos calculados.</p>
        </div>
        <label class="prediction-input">
          <span>Predecir X</span>
          <input v-model.number="predictionX" type="number" step="0.01" />
        </label>
      </div>

      <div class="chart-wrap">
        <svg
          class="chart"
          :viewBox="`0 0 ${chart.width} ${chart.height}`"
          role="img"
          aria-label="Grafico de puntos reales y lineas de regresion"
        >
          <line
            :x1="chart.padding"
            :y1="chart.height - chart.padding"
            :x2="chart.width - chart.padding"
            :y2="chart.height - chart.padding"
            class="axis"
          />
          <line
            :x1="chart.padding"
            :y1="chart.padding"
            :x2="chart.padding"
            :y2="chart.height - chart.padding"
            class="axis"
          />
          <g class="grid-lines">
            <line
              v-for="tick in chart.yTicks"
              :key="`grid-y-${tick.value}`"
              :x1="chart.padding"
              :x2="chart.width - chart.padding"
              :y1="tick.y"
              :y2="tick.y"
            />
            <line
              v-for="tick in chart.xTicks"
              :key="`grid-x-${tick.value}`"
              :x1="tick.x"
              :x2="tick.x"
              :y1="chart.padding"
              :y2="chart.height - chart.padding"
            />
          </g>
          <line
            v-for="line in chart.lines"
            :key="`line-${line.index}`"
            :x1="line.x1"
            :y1="line.y1"
            :x2="line.x2"
            :y2="line.y2"
            :style="{ stroke: line.color }"
            :class="['model-line', { active: line.active }]"
          />
          <circle
            v-for="(row, index) in training.rows"
            :key="`point-${index}`"
            :cx="chart.scaleX(row.x)"
            :cy="chart.scaleY(row.y)"
            r="5"
            class="data-point"
          />
          <circle
            :cx="chart.scaleX(Number(predictionX))"
            :cy="chart.scaleY(finalPrediction)"
            r="6"
            class="prediction-point"
          />
          <text :x="chart.padding" :y="chart.padding - 14" class="axis-label">
            y
          </text>
          <text :x="chart.width - chart.padding + 14" :y="chart.height - chart.padding + 4" class="axis-label">
            X
          </text>
          <text
            v-for="tick in chart.yTicks"
            :key="`label-y-${tick.value}`"
            :x="chart.padding - 8"
            :y="tick.y + 4"
            class="tick-label"
            text-anchor="end"
          >
            {{ formatNumber(tick.value, 0) }}
          </text>
          <text
            v-for="tick in chart.xTicks"
            :key="`label-x-${tick.value}`"
            :x="tick.x"
            :y="chart.height - chart.padding + 22"
            class="tick-label"
            text-anchor="middle"
          >
            {{ formatNumber(tick.value, 0) }}
          </text>
        </svg>
      </div>

      <div class="model-legend">
        <button
          v-for="(iteration, index) in training.iterations"
          :key="`legend-${iteration.index}`"
          type="button"
          :class="{ active: index === currentIterationIndex }"
          @click="goToIteration(index)"
        >
          <span class="legend-dot" :style="{ background: getModelColor(iteration.index) }"></span>
          <span>Iteracion {{ iteration.index }}</span>
          <strong>
            y = {{ formatNumber(iteration.theta.m, 3) }}X
            {{ iteration.theta.b >= 0 ? '+' : '-' }}
            {{ formatNumber(Math.abs(iteration.theta.b), 3) }}
          </strong>
        </button>
      </div>

      <div class="summary-grid">
        <div>
          <span>Modelo final</span>
          <strong>
            y = {{ formatNumber(training.finalTheta.m, 6) }}X
            {{ training.finalTheta.b >= 0 ? '+' : '-' }}
            {{ formatNumber(Math.abs(training.finalTheta.b), 6) }}
          </strong>
        </div>
        <div>
          <span>Prediccion para X = {{ formatNumber(Number(predictionX), 2) }}</span>
          <strong>{{ formatNumber(finalPrediction, 2) }} bebidas</strong>
        </div>
        <div>
          <span>Convencion de gradiente</span>
          <strong>X_b^T * error</strong>
        </div>
      </div>
    </section>

    <section class="visual-section">
      <div class="panel-heading">
        <div>
          <h2>Convergencia del error</h2>
          <p>Esta vista compara el error total del modelo en cada iteracion calculada.</p>
        </div>
        <div class="error-delta" :class="{ worse: errorDelta > 0, better: errorDelta < 0 }">
          <span>Cambio vs anterior</span>
          <strong>{{ errorDelta === null ? 'Sin comparacion' : formatNumber(errorDelta, 2) }}</strong>
        </div>
      </div>

      <div class="chart-wrap">
        <svg
          class="chart compact"
          :viewBox="`0 0 ${errorChart.width} ${errorChart.height}`"
          role="img"
          aria-label="Grafico de convergencia del error"
        >
          <line
            :x1="errorChart.padding"
            :y1="errorChart.height - errorChart.padding"
            :x2="errorChart.width - errorChart.padding"
            :y2="errorChart.height - errorChart.padding"
            class="axis"
          />
          <line
            :x1="errorChart.padding"
            :y1="errorChart.padding"
            :x2="errorChart.padding"
            :y2="errorChart.height - errorChart.padding"
            class="axis"
          />
          <path :d="errorChart.path" class="error-path" />
          <g v-for="point in errorChart.points" :key="`error-point-${point.index}`">
            <circle
              :cx="point.x"
              :cy="point.y"
              r="6"
              :class="['error-point', { active: point.active }]"
            />
            <text :x="point.x" :y="errorChart.height - 10" class="tick-label" text-anchor="middle">
              {{ point.index }}
            </text>
          </g>
          <text :x="errorChart.padding" :y="errorChart.padding - 12" class="axis-label">
            Error
          </text>
          <text
            :x="errorChart.width - errorChart.padding"
            :y="errorChart.padding - 12"
            class="axis-label"
            text-anchor="end"
          >
            Iteracion
          </text>
        </svg>
      </div>
    </section>

    <section class="visual-section">
      <div class="panel-heading">
        <div>
          <h2>Comparacion de learning rates</h2>
          <p>Compara como cambia el error final usando los mismos datos y distintos tamanos de paso.</p>
        </div>
        <div class="best-rate">
          <span>Menor error final</span>
          <strong>{{ formatNumber(bestLearningRate?.learningRate ?? 0, 6) }}</strong>
        </div>
      </div>

      <div class="rate-inputs">
        <label v-for="(rate, index) in learningRateOptions" :key="`rate-input-${index}`">
          <span>Learning rate {{ index + 1 }}</span>
          <input
            :value="rate"
            type="number"
            min="0"
            step="0.0001"
            @input="updateLearningRateOption(index, $event.target.value)"
          />
        </label>
      </div>

      <div class="rate-grid">
        <article
          v-for="item in learningRateComparison"
          :key="item.id"
          class="rate-card"
          :class="{ best: bestLearningRate?.id === item.id }"
        >
          <div class="rate-card-heading">
            <span class="legend-dot" :style="{ background: item.color }"></span>
            <div>
              <span>Learning rate</span>
              <strong>{{ formatNumber(item.learningRate, 6) }}</strong>
            </div>
          </div>
          <div class="rate-bar">
            <span
              :style="{
                width: `${Math.max(4, (item.finalError / maxComparisonError) * 100)}%`,
                background: item.color
              }"
            ></span>
          </div>
          <dl>
            <div>
              <dt>Error inicial</dt>
              <dd>{{ formatNumber(item.initialError, 2) }}</dd>
            </div>
            <div>
              <dt>Error final</dt>
              <dd>{{ formatNumber(item.finalError, 2) }}</dd>
            </div>
            <div>
              <dt>Resultado</dt>
              <dd>{{ item.improved ? 'Bajo el error' : 'Subio el error' }}</dd>
            </div>
          </dl>
        </article>
      </div>
    </section>

    <section class="chat-section">
      <div class="panel-heading">
        <div>
          <h2>Asistente educativo local</h2>
          <p>Responde con reglas e intenciones sobre el tema y usa el estado actual de la simulacion.</p>
        </div>
      </div>

      <div class="chat-layout">
        <div class="chat-window" aria-live="polite">
          <div
            v-for="(message, index) in chatMessages"
            :key="`chat-${index}`"
            :class="['chat-message', message.role]"
          >
            <span>{{ message.role === 'user' ? 'Tu' : 'Asistente' }}</span>
            <p>{{ message.text }}</p>
          </div>
        </div>

        <form class="chat-form" @submit.prevent="askChat()">
          <label>
            <span>Pregunta</span>
            <input
              v-model="chatQuestion"
              type="text"
              placeholder="Ejemplo: que es m?"
              autocomplete="off"
            />
          </label>
          <button type="submit" class="primary-button">Enviar</button>
        </form>

        <div class="suggestion-row">
          <button
            v-for="question in suggestedQuestions"
            :key="question"
            type="button"
            class="secondary-button"
            @click="askChat(question)"
          >
            {{ question }}
          </button>
        </div>
      </div>
    </section>
  </main>
</template>
