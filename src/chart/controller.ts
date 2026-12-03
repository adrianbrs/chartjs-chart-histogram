import {BarController} from 'chart.js';

/**
 * The `histogram` chart type.
 *
 * Placeholder: it behaves as a bar chart whose bars are `HistogramElement`s.
 * Milestone M2 adds the binning and the geometry on true bin edges.
 */
export class HistogramController extends BarController {
  static override id = 'histogram';

  static override defaults = {
    dataElementType: 'histogram'
  };
}
