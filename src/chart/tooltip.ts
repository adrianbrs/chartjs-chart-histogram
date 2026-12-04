import {defaults} from 'chart.js';
import type {TooltipCallbacks, TooltipItem, TooltipModel} from 'chart.js';

type Item = TooltipItem<'histogram'>;
type Model = TooltipModel<'histogram'>;
type Callbacks = TooltipCallbacks<'histogram'>;

/** Whether the tooltip's items cover different ranges, such as bins of unshared edges. */
function mixed(items: readonly Item[] | undefined): boolean {
  if (!items || items.length < 2) {
    return false;
  }
  const first = items[0].label;
  return items.some((item) => item.label !== first);
}

/**
 * The tooltip title: the default one (the range of the first item), or none when the
 * items' ranges differ, since each line then carries its own range.
 */
export const rangeTitle: Callbacks['title'] = function (this: Model, items: Item[]) {
  if (mixed(items)) {
    return [];
  }
  return defaults.plugins.tooltip.callbacks.title.call(this, items);
};

/**
 * A tooltip line: the default text, prefixed with the item's own range when the items'
 * ranges differ. `dataPoints` holds every item of the tooltip: Chart.js sets it before
 * it builds the body.
 */
export const rangeLabel: Callbacks['label'] = function (this: Model, item: Item) {
  const text = defaults.plugins.tooltip.callbacks.label.call(this, item);
  if (!mixed(this.dataPoints)) {
    return text;
  }
  const lines = Array.isArray(text) ? text : [text ?? ''];
  const [first = '', ...rest] = lines;
  const prefixed = first ? `${item.label} ${first}` : item.label;
  return rest.length > 0 ? [prefixed, ...rest] : prefixed;
};
