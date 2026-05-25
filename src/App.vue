<script setup>
import { computed, ref } from 'vue'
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
const modelColors = ['#c24b36', '#236c7a', '#6f5aa7', '#b7791f', '#2f855a', '#805ad5']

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

function runIteration() {
  currentStepIndex.value = stepDefinitions.length - 1
}

function goToIteration(index) {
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
              v-model.number="settings.iterations"
              type="number"
              min="1"
              max="50"
              step="1"
              @input="clampNavigation"
            />
          </label>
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
          </div>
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
  </main>
</template>
