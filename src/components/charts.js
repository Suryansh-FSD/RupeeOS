import Chart from 'chart.js/auto';
import { formatINR, formatCompactINR } from '../utils/formatters.js';
import { observeReducedMotion } from '../utils/motion.js';

/** @type {Map<string, Chart>} */
const chartRegistry = new Map();

/* Monochrome Liquid Glass grayscale chart palette */
const FALLBACK_PALETTE = [
  '#FAFAFA', // Pure White
  '#D4D4D8', // Silver
  '#A1A1AA', // Neutral Grey
  '#71717A', // Slate Grey
  '#E4E4E7', // Off-White
  '#52525B', // Charcoal Grey
  '#B4B4BC', // Ash Silver
  '#3F3F46'  // Deep Charcoal
];

const FONT_FAMILY = "'Google Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

function getThemeChartColors() {
  const isLight =
    typeof document !== 'undefined' &&
    document.documentElement?.getAttribute('data-theme') === 'light';

  if (isLight) {
    return {
      isLight: true,
      textPrimary: '#09090B',
      textSecondary: '#52525B',
      gridColor: 'rgba(9, 9, 11, 0.08)',
      surfaceBg: '#FFFFFF',
      tooltipBg: '#09090B',
      tooltipBorder: 'rgba(9, 9, 11, 0.16)',
      barIncome: '#09090B',
      barExpense: '#A1A1AA',
      linePrimary: '#09090B',
      lineFill: 'rgba(9, 9, 11, 0.08)',
      lineIncome: '#18181B',
      lineIncomeFill: 'rgba(9, 9, 11, 0.08)'
    };
  }

  return {
    isLight: false,
    textPrimary: '#FAFAFA',
    textSecondary: '#A1A1AA',
    gridColor: 'rgba(255, 255, 255, 0.07)',
    surfaceBg: '#101014',
    tooltipBg: '#09090B',
    tooltipBorder: 'rgba(255, 255, 255, 0.18)',
    barIncome: '#FAFAFA',
    barExpense: '#52525B',
    linePrimary: '#FAFAFA',
    lineFill: 'rgba(255, 255, 255, 0.1)',
    lineIncome: '#E4E4E7',
    lineIncomeFill: 'rgba(255, 255, 255, 0.08)'
  };
}

function getChartAnimation() {
  return observeReducedMotion() ? false : { duration: 420, easing: 'easeOutQuart' };
}

function resolveCanvas(canvasOrId) {
  if (!canvasOrId) return null;
  if (typeof canvasOrId === 'string') {
    return typeof document !== 'undefined' ? document.getElementById(canvasOrId) : null;
  }
  return canvasOrId;
}

export function destroyChart(canvasIdOrEl) {
  if (!canvasIdOrEl) return;

  if (typeof canvasIdOrEl === 'string') {
    const existing = chartRegistry.get(canvasIdOrEl);
    if (existing) {
      existing.destroy();
      chartRegistry.delete(canvasIdOrEl);
    }
    const el = resolveCanvas(canvasIdOrEl);
    if (el) {
      const chartOnEl = Chart.getChart(el);
      if (chartOnEl) chartOnEl.destroy();
    }
    return;
  }

  if (canvasIdOrEl.id && chartRegistry.has(canvasIdOrEl.id)) {
    chartRegistry.get(canvasIdOrEl.id).destroy();
    chartRegistry.delete(canvasIdOrEl.id);
  }

  const chartOnEl = Chart.getChart(canvasIdOrEl);
  if (chartOnEl) {
    chartOnEl.destroy();
  }
}

function hideExternalTooltip() {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('rupee-chart-tooltip');
  if (el) {
    el.style.opacity = '0';
  }
}

export function destroyAllCharts() {
  hideExternalTooltip();
  for (const chart of chartRegistry.values()) {
    try {
      chart.destroy();
    } catch {
      // Ignore already-destroyed instances
    }
  }
  chartRegistry.clear();
}

function registerChart(canvas, chart) {
  if (canvas.id) {
    chartRegistry.set(canvas.id, chart);
  }
  return chart;
}

function getBaseTooltipOptions(theme) {
  return {
    backgroundColor: theme.tooltipBg,
    titleColor: '#F9FAFB',
    bodyColor: '#D1D5DB',
    borderColor: theme.tooltipBorder,
    borderWidth: 1,
    padding: 10,
    cornerRadius: 8,
    boxPadding: 6,
    titleFont: { family: FONT_FAMILY, size: 12, weight: '600' },
    bodyFont: { family: FONT_FAMILY, size: 12, weight: '500' },
  };
}

function renderEmptyChart(canvas, message) {
  const theme = getThemeChartColors();
  const emptyStatePlugin = {
    id: 'rupeeosEmptyState',
    afterDraw(chart) {
      const { ctx, chartArea } = chart;
      if (!chartArea) return;

      const centerX = (chartArea.left + chartArea.right) / 2;
      const centerY = (chartArea.top + chartArea.bottom) / 2;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 13px ${FONT_FAMILY}`;
      ctx.fillStyle = theme.textSecondary;
      ctx.fillText(message, centerX, centerY);
      ctx.restore();
    },
  };

  const chart = new Chart(canvas, {
    type: 'bar',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: { x: { display: false }, y: { display: false } },
    },
    plugins: [emptyStatePlugin],
  });

  return registerChart(canvas, chart);
}

/**
 * Renders the reference circular spending doughnut chart.
 */
export function renderCategoryDoughnut(canvasOrId, categoryData = [], categories = [], options = {}) {
  const canvas = resolveCanvas(canvasOrId);
  if (!canvas) return null;

  destroyChart(canvas);

  const items = Array.isArray(categoryData)
    ? categoryData.filter((item) => Number(item?.total) > 0)
    : [];

  if (items.length === 0) {
    return renderEmptyChart(canvas, 'No expense data for this period');
  }

  const theme = getThemeChartColors();
  const colorMap = new Map(
    (Array.isArray(categories) ? categories : [])
      .filter((c) => c?.name && c?.color)
      .map((c) => [c.name.toLowerCase(), c.color])
  );

  const labels = items.map((item) => item.category);
  const values = items.map((item) => Number(item.total));
  const colors = items.map(
    (item, idx) =>
      FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length] ||
      colorMap.get(String(item.category).toLowerCase())
  );

  const grandTotal = values.reduce((sum, val) => sum + val, 0);
  const showLegend = options?.showLegend !== false;

  const centerTotalPlugin = {
    id: 'rupeeosDoughnutCenter',
    afterDraw(chart) {
      const { ctx, chartArea } = chart;
      if (!chartArea) return;

      const centerX = (chartArea.left + chartArea.right) / 2;
      const centerY = (chartArea.top + chartArea.bottom) / 2;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = `700 18px ${FONT_FAMILY}`;
      ctx.fillStyle = theme.textPrimary;
      ctx.fillText(formatCompactINR(grandTotal), centerX, centerY - 6);

      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.fillStyle = theme.textSecondary;
      ctx.fillText('Total Spent', centerX, centerY + 13);
      ctx.restore();
    },
  };

  const chart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: colors,
          borderColor: theme.surfaceBg,
          borderWidth: 2,
          hoverOffset: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: getChartAnimation(),
      cutout: '70%',
      plugins: {
        legend: {
          display: showLegend,
          position: 'bottom',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 8,
            boxHeight: 8,
            padding: 14,
            color: theme.textSecondary,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
        tooltip: {
          enabled: false,
          external(context) {
            if (typeof document === 'undefined') return;
            const { chart: c, tooltip } = context;
            let el = document.getElementById('rupee-chart-tooltip');
            if (!el) {
              el = document.createElement('div');
              el.id = 'rupee-chart-tooltip';
              el.className = 'chart-html-tooltip';
              el.style.opacity = '0';
              document.body.appendChild(el);
            }

            if (tooltip.opacity === 0 || !tooltip.dataPoints?.length) {
              el.style.opacity = '0';
              return;
            }

            const dp = tooltip.dataPoints[0];
            const value = Number(dp.parsed) || 0;
            const pct = grandTotal > 0 ? ((value / grandTotal) * 100).toFixed(1) : '0.0';
            const color = colors[dp.dataIndex] || '#D4D4D8';

            el.innerHTML = '';
            const dot = document.createElement('span');
            dot.style.cssText = `display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};flex-shrink:0;`;
            const text = document.createElement('span');
            text.textContent = `${dp.label}: ${formatINR(value)} (${pct}%)`;
            el.appendChild(dot);
            el.appendChild(text);

            const rect = c.canvas.getBoundingClientRect();
            const left = rect.left + tooltip.caretX;
            const top = rect.top + tooltip.caretY;
            el.style.left = `${left}px`;
            el.style.top = `${top}px`;
            el.style.opacity = '1';
          },
        },
      },
    },
    plugins: [centerTotalPlugin],
  });

  return registerChart(canvas, chart);
}

/**
 * Renders the reference Cash Flow Overview grouped bar chart.
 */
export function renderMonthlyBarChart(canvasOrId, monthlyTrend = [], options = {}) {
  const canvas = resolveCanvas(canvasOrId);
  if (!canvas) return null;

  destroyChart(canvas);

  const items = Array.isArray(monthlyTrend) ? monthlyTrend : [];
  const hasValues = items.some((d) => Number(d?.income) > 0 || Number(d?.expense) > 0);

  if (items.length === 0 || !hasValues) {
    return renderEmptyChart(canvas, 'No monthly income or expense data yet');
  }

  const theme = getThemeChartColors();
  const fullLabels = items.map((d) => d.label || d.month);
  const labels = fullLabels.map((lbl) => {
    const m = String(lbl).match(/^([A-Za-z]{3})[a-z]*\s+(\d{4})$/);
    return m ? `${m[1]} '${m[2].slice(2)}` : lbl;
  });
  const incomeData = items.map((d) => Number(d.income) || 0);
  const expenseData = items.map((d) => Number(d.expense) || 0);
  const legendPosition = options?.legendPosition || 'right';

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incomeData,
          backgroundColor: theme.barIncome,
          borderRadius: 4,
          maxBarThickness: 28,
        },
        {
          label: 'Expenses',
          data: expenseData,
          backgroundColor: theme.barExpense,
          borderRadius: 4,
          maxBarThickness: 28,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: getChartAnimation(),
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: legendPosition,
          align: 'center',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 8,
            boxHeight: 8,
            padding: 14,
            color: theme.textSecondary,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
        tooltip: {
          ...getBaseTooltipOptions(theme),
          callbacks: {
            label(ctx) {
              return ` ${ctx.dataset.label}: ${formatINR(ctx.parsed.y)}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: theme.textSecondary,
            maxRotation: 0,
            minRotation: 0,
            autoSkip: true,
            padding: 8,
            font: { family: FONT_FAMILY, size: 11, weight: '500' },
          },
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: theme.gridColor },
          ticks: {
            color: theme.textSecondary,
            font: { family: FONT_FAMILY, size: 11 },
            callback(value) {
              return formatCompactINR(value);
            },
          },
        },
      },
    },
  });

  return registerChart(canvas, chart);
}

/**
 * Renders a solid-colour line/area chart of daily spending and income.
 */
export function renderDailyLineChart(canvasOrId, dailyTrend = []) {
  const canvas = resolveCanvas(canvasOrId);
  if (!canvas) return null;

  destroyChart(canvas);

  const items = Array.isArray(dailyTrend) ? dailyTrend : [];
  const hasExpenses = items.some((d) => Number(d?.expense) > 0);
  const hasIncome = items.some((d) => Number(d?.income) > 0);

  if (items.length === 0 || (!hasExpenses && !hasIncome)) {
    return renderEmptyChart(canvas, 'No daily activity for this month');
  }

  const theme = getThemeChartColors();
  const labels = items.map((d) => d.day || d.date);
  const expenseData = items.map((d) => Number(d.expense) || 0);

  const datasets = [
    {
      label: 'Expenses',
      data: expenseData,
      borderColor: theme.linePrimary,
      backgroundColor: theme.lineFill,
      borderWidth: 2,
      tension: 0.35,
      fill: true,
      pointRadius: 2,
      pointHoverRadius: 5,
      pointBackgroundColor: theme.linePrimary,
    },
  ];

  if (hasIncome) {
    datasets.push({
      label: 'Income',
      data: items.map((d) => Number(d.income) || 0),
      borderColor: theme.lineIncome,
      backgroundColor: theme.lineIncomeFill,
      borderWidth: 2,
      tension: 0.35,
      fill: true,
      pointRadius: 2,
      pointHoverRadius: 5,
      pointBackgroundColor: theme.lineIncome,
    });
  }

  const chart = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: getChartAnimation(),
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: hasIncome,
          position: 'top',
          align: 'end',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 8,
            boxHeight: 8,
            padding: 12,
            color: theme.textSecondary,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
        tooltip: {
          ...getBaseTooltipOptions(theme),
          callbacks: {
            title(tooltipItems) {
              const idx = tooltipItems[0]?.dataIndex;
              return idx != null && items[idx]?.date ? items[idx].date : tooltipItems[0]?.label || '';
            },
            label(ctx) {
              return ` ${ctx.dataset.label}: ${formatINR(ctx.parsed.y)}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: theme.textSecondary,
            maxTicksLimit: 10,
            maxRotation: 0,
            minRotation: 0,
            padding: 8,
            font: { family: FONT_FAMILY, size: 11, weight: '500' },
          },
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: theme.gridColor },
          ticks: {
            color: theme.textSecondary,
            font: { family: FONT_FAMILY, size: 11 },
            callback(value) {
              return formatCompactINR(value);
            },
          },
        },
      },
    },
  });

  return registerChart(canvas, chart);
}

/**
 * Renders a horizontal bar chart comparing Budget Limit vs Actual Spent.
 */
export function renderBudgetBarChart(canvasOrId, evaluatedBudgets = []) {
  const canvas = resolveCanvas(canvasOrId);
  if (!canvas) return null;

  destroyChart(canvas);

  const items = Array.isArray(evaluatedBudgets)
    ? evaluatedBudgets.filter((b) => Number(b?.limit) > 0 || Number(b?.spent) > 0)
    : [];

  if (items.length === 0) {
    return renderEmptyChart(canvas, 'No budgets configured for this month');
  }

  const theme = getThemeChartColors();
  const labels = items.map((b) => b.category);
  const limits = items.map((b) => Number(b.limit) || 0);
  const spent = items.map((b) => Number(b.spent) || 0);
  const spentColors = items.map((b) => {
    if (b.status === 'exceeded') return '#EF4444';
    if (b.status === 'warning') return '#F59E0B';
    return theme.isLight ? '#18181B' : '#E4E4E7';
  });

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Budget Limit',
          data: limits,
          backgroundColor: theme.isLight ? 'rgba(15, 23, 42, 0.1)' : 'rgba(255, 255, 255, 0.12)',
          borderColor: theme.isLight ? 'rgba(15, 23, 42, 0.2)' : 'rgba(255, 255, 255, 0.24)',
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.72,
        },
        {
          label: 'Actual Spent',
          data: spent,
          backgroundColor: spentColors,
          borderRadius: 4,
          barPercentage: 0.72,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      animation: getChartAnimation(),
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 8,
            boxHeight: 8,
            padding: 14,
            color: theme.textSecondary,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
        tooltip: {
          ...getBaseTooltipOptions(theme),
          callbacks: {
            label(ctx) {
              const item = items[ctx.dataIndex];
              const base = ` ${ctx.dataset.label}: ${formatINR(ctx.parsed.x)}`;
              if (ctx.datasetIndex === 1 && item && Number(item.limit) > 0) {
                const pct =
                  item.percentage != null
                    ? Number(item.percentage).toFixed(1)
                    : ((Number(item.spent) / Number(item.limit)) * 100).toFixed(1);
                return `${base} (${pct}%)`;
              }
              return base;
            },
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: theme.gridColor },
          ticks: {
            color: theme.textSecondary,
            font: { family: FONT_FAMILY, size: 11 },
            callback(value) {
              return formatCompactINR(value);
            },
          },
        },
        y: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: theme.textSecondary,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
      },
    },
  });

  return registerChart(canvas, chart);
}
