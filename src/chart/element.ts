import {BarElement} from 'chart.js';

/**
 * One bar of a histogram.
 *
 * Placeholder: it draws as a bar. Milestone M2 adds hit testing over the whole bin.
 */
export class HistogramElement extends BarElement {
  static override id = 'histogram';
}
