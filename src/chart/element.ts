import {BarElement} from 'chart.js';

/**
 * One bar of a histogram.
 *
 * It draws as a bar. The pointer hits it anywhere along its bin, at any height, and
 * never when the bin is empty.
 */
export class HistogramElement extends BarElement {
  static override id = 'histogram';

  /** Set by the controller: the bin is empty and has no bar to draw. */
  declare empty: boolean | undefined;

  override inRange(mouseX: number, mouseY: number, useFinalPosition?: boolean): boolean {
    if (this.empty) {
      return false;
    }
    const {horizontal} = this.getProps(['horizontal'], useFinalPosition) as {horizontal: boolean};
    return horizontal
      ? this.inYRange(mouseY, useFinalPosition)
      : this.inXRange(mouseX, useFinalPosition);
  }
}
