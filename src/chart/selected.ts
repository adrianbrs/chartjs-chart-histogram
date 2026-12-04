// The selected bins of each chart, shared by the selection plugin (which writes them) and
// the histogram controller (which reads them into the scriptable context). Kept apart from
// the plugin, so that a chart without the plugin bundles only these few lines.

/** The bins selected in one histogram dataset. */
export interface SelectedBins {
  datasetIndex: number;
  /** Selected bin indices, in increasing order. */
  bins: number[];
  /** The dataset's edges when the bins were selected. */
  edges: readonly number[];
  /** The edges have changed since: the selection is void and clears after the update. */
  stale: boolean;
}

const selections = new WeakMap<object, SelectedBins>();

/** The selection of a chart, if any. */
export function selectedBins(chart: object): SelectedBins | undefined {
  return selections.get(chart);
}

/** Sets or clears the selection of a chart. */
export function setSelectedBins(chart: object, selection: SelectedBins | undefined): void {
  if (selection) {
    selections.set(chart, selection);
  } else {
    selections.delete(chart);
  }
}

/** Whether a bin of a dataset is selected. */
export function isSelected(chart: object, datasetIndex: number, index: number): boolean {
  const selection = selections.get(chart);
  return (
    selection !== undefined &&
    !selection.stale &&
    selection.datasetIndex === datasetIndex &&
    selection.bins.includes(index)
  );
}

/**
 * Called by the controller after each binning: when the edges of the selected dataset
 * changed, the old bin indices point at other ranges, so the selection becomes stale.
 */
export function checkSelectedEdges(
  chart: object,
  datasetIndex: number,
  edges: readonly number[]
): void {
  const selection = selections.get(chart);
  if (
    selection?.datasetIndex === datasetIndex &&
    !(
      selection.edges.length === edges.length &&
      selection.edges.every((edge, i) => Object.is(edge, edges[i]))
    )
  ) {
    selection.stale = true;
  }
}
