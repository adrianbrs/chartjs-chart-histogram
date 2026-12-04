<script setup lang="ts">
// Renders one file of docs/examples: its default export is a Chart.js configuration.
// The page shows the same file as code, so the code a reader sees is the code that runs.
import {Chart, registerables} from 'chart.js';
import type {ChartConfiguration} from 'chart.js';
import {
  HistogramDensityController,
  HistogramController,
  HistogramElement
} from 'chartjs-chart-histogram';
import annotationPlugin from 'chartjs-plugin-annotation';
import zoomPlugin from 'chartjs-plugin-zoom';
import {useData} from 'vitepress';
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';

const props = withDefaults(defineProps<{name: string; height?: number}>(), {height: 320});

// The annotation and zoom examples register their plugin too. Registered here, before any
// chart exists: the annotation plugin fails on charts created before it was registered.
Chart.register(
  ...registerables,
  HistogramController,
  HistogramElement,
  HistogramDensityController,
  annotationPlugin,
  zoomPlugin
);

const modules = import.meta.glob<{default: ChartConfiguration}>('../../examples/*.ts');

const canvas = ref<HTMLCanvasElement>();
const error = ref('');
const {isDark} = useData();
let chart: Chart | undefined;

/**
 * Text and grid colors that read on the page's light or dark background. The grid colors
 * are set on the scales, not as `Chart.defaults.borderColor`: changing that default turns
 * off Chart.js's Colors plugin, which colors the examples that set no colors.
 */
function themeDefaults(dark: boolean): void {
  const grid = dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.1)';
  Chart.defaults.color = dark ? '#c9cbd1' : '#3c3c43';
  Chart.defaults.scale.grid.color = grid;
  Chart.defaults.scale.border.color = grid;
}

async function render(): Promise<void> {
  const load = modules[`../../examples/${props.name}.ts`];
  if (!load) {
    error.value = `No example named ${props.name}`;
    return;
  }
  const {default: config} = await load();
  chart?.destroy();
  themeDefaults(isDark.value);
  if (canvas.value) {
    chart = new Chart(canvas.value, {
      ...config,
      options: {maintainAspectRatio: false, ...config.options}
    });
  }
}

onMounted(render);
watch(isDark, render);
onBeforeUnmount(() => chart?.destroy());
</script>

<template>
  <div class="histogram-example" :style="{height: `${props.height}px`}">
    <p v-if="error" class="histogram-example-error">{{ error }}</p>
    <canvas v-else ref="canvas" role="img" :aria-label="`Chart: ${props.name}`" />
  </div>
</template>
