import type {
  BarControllerChartOptions,
  BarControllerDatasetOptions,
  BarHoverOptions,
  BarOptions,
  BarParsedData,
  CartesianScaleTypeRegistry,
  ChartType,
  ScriptableAndArrayOptions,
  ScriptableContext
} from 'chart.js';

/**
 * Options of a `histogram` dataset.
 *
 * Placeholder: the bar options. Milestone M2 adds the binning options.
 */
export type HistogramDatasetOptions = BarControllerDatasetOptions;

declare module 'chart.js' {
  interface ChartTypeRegistry {
    histogram: {
      chartOptions: BarControllerChartOptions;
      datasetOptions: HistogramDatasetOptions;
      defaultDataPoint: number | null;
      metaExtensions: object;
      parsedDataType: BarParsedData;
      scales: keyof CartesianScaleTypeRegistry;
    };
  }

  // `options.elements.histogram`: the bars of a histogram take their options from here,
  // not from `options.elements.bar`.
  interface ElementOptionsByType<TType extends ChartType> {
    histogram: ScriptableAndArrayOptions<BarOptions & BarHoverOptions, ScriptableContext<TType>>;
  }
}
