/** The one look of every chart's hover tooltip (Recharts' `contentStyle`). */
export const chartTooltipStyle = {
  backgroundColor: 'var(--card)',
  border: '1px solid var(--border)',
  borderRadius: '0.5rem',
  fontSize: '0.75rem',
};

/** Caps a bar's width, so a range with one day of data draws one bar, not a slab across the chart. */
export const CHART_MAX_BAR_SIZE = 48;
