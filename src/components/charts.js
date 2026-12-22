import Chart from 'chart.js/auto';
import { formatINR, formatCompactINR } from '../utils/formatters.js';
import { observeReducedMotion } from '../utils/motion.js';

/** @type {Map<string, Chart>} */
const chartRegistry = new Map();

/* Solid, restrained fintech chart palette */
const FALLBACK_PALETTE = [
  '#8B7CE8', // Violet
  '#35C9A2', // Emerald
  '#60A5FA', // Blue
  '#E8BC65', // Amber
  '#F07886', // Coral
  '#A78BFA', // Lavender
  '#38BDF8', // Sky
  '#A1A9B8', // Slate
];

const FONT_FAMILY = "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const GRID_COLOR = 'rgba(255, 255, 255, 0.06)';
const TICK_COLOR = '#A1A9B8';
const LEGEND_COLOR = '#A1A9B8';

function getChartAnimation() {
  return observeReducedMotion() ? false : { duration: 480, easing: 'easeOutQuart' };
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

export function destroyAllCharts() {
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

function getBaseTooltipOptions() {
  return {
    backgroundColor: '#0D1423',
    titleColor: '#F5F5FA',
    bodyColor: '#A1A9B8',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    padding: 10,
    cornerRadius: 8,
    boxPadding: 6,
    titleFont: { family: FONT_FAMILY, size: 12, weight: '600' },
    bodyFont: { family: FONT_FAMILY, size: 12, weight: '500' },
  };
}

function renderEmptyChart(canvas, message) {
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
      ctx.fillStyle = TICK_COLOR;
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
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false },
      },
      scales: {
        x: { display: false },
        y: { display: false },
      },
    },
    plugins: [emptyStatePlugin],
  });

  return registerChart(canvas, chart);
}

/**
 * Renders a clean circular spending chart with solid colours and centered total.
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

  const colorMap = new Map(
    (Array.isArray(categories) ? categories : [])
      .filter((c) => c?.name && c?.color)
      .map((c) => [c.name.toLowerCase(), c.color])
  );

  const labels = items.map((item) => item.category);
  const values = items.map((item) => Number(item.total));
  const colors = items.map(
    (item, idx) =>
      colorMap.get(String(item.category).toLowerCase()) ||
      FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length]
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

      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.fillStyle = '#A1A9B8';
      ctx.fillText('Total Spent', centerX, centerY - 11);

      ctx.font = `700 17px ${FONT_FAMILY}`;
      ctx.fillStyle = '#F5F5FA';
      ctx.fillText(formatCompactINR(grandTotal), centerX, centerY + 10);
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
          borderColor: '#111B2C',
          borderWidth: 2,
          borderRadius: 4,
          spacing: 2,
          hoverOffset: 5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: getChartAnimation(),
      cutout: '72%',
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
            color: LEGEND_COLOR,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
        tooltip: {
          ...getBaseTooltipOptions(),
          callbacks: {
            label(ctx) {
              const value = Number(ctx.parsed) || 0;
              const pct = grandTotal > 0 ? ((value / grandTotal) * 100).toFixed(1) : '0.0';
              return ` ${ctx.label}: ${formatINR(value)} (${pct}%)`;
            },
          },
        },
      },
    },
    plugins: [centerTotalPlugin],
  });

  return registerChart(canvas, chart);
}

/**
 * Renders a grouped bar chart comparing Monthly Income (#35C9A2) vs Expenses (#8B7CE8).
 */
export function renderMonthlyBarChart(canvasOrId, monthlyTrend = []) {
  const canvas = resolveCanvas(canvasOrId);
  if (!canvas) return null;

  destroyChart(canvas);

  const items = Array.isArray(monthlyTrend) ? monthlyTrend : [];
  const hasValues = items.some((d) => Number(d?.income) > 0 || Number(d?.expense) > 0);

  if (items.length === 0 || !hasValues) {
    return renderEmptyChart(canvas, 'No monthly income or expense data yet');
  }

  const labels = items.map((d) => d.label || d.month);
  const incomeData = items.map((d) => Number(d.income) || 0);
  const expenseData = items.map((d) => Number(d.expense) || 0);

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incomeData,
          backgroundColor: '#35C9A2',
          borderRadius: 5,
          maxBarThickness: 22,
        },
        {
          label: 'Expenses',
          data: expenseData,
          backgroundColor: '#8B7CE8',
          borderRadius: 5,
          maxBarThickness: 22,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: getChartAnimation(),
      interaction: {
        mode: 'index',
        intersect: false,
      },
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
            color: LEGEND_COLOR,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
        tooltip: {
          ...getBaseTooltipOptions(),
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
            color: TICK_COLOR,
            font: { family: FONT_FAMILY, size: 11 },
          },
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: GRID_COLOR },
          ticks: {
            color: TICK_COLOR,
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
 * Zero gradients — uses solid translucent fills.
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

  const labels = items.map((d) => d.day || d.date);
  const expenseData = items.map((d) => Number(d.expense) || 0);

  const datasets = [
    {
      label: 'Expenses',
      data: expenseData,
      borderColor: '#A78BFA',
      backgroundColor: 'rgba(167, 139, 250, 0.12)',
      borderWidth: 2,
      tension: 0.35,
      fill: true,
      pointRadius: 2,
      pointHoverRadius: 5,
      pointBackgroundColor: '#A78BFA',
    },
  ];

  if (hasIncome) {
    datasets.push({
      label: 'Income',
      data: items.map((d) => Number(d.income) || 0),
      borderColor: '#35C9A2',
      backgroundColor: 'rgba(53, 201, 162, 0.10)',
      borderWidth: 2,
      tension: 0.35,
      fill: true,
      pointRadius: 2,
      pointHoverRadius: 5,
      pointBackgroundColor: '#35C9A2',
    });
  }

  const chart = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: getChartAnimation(),
      interaction: {
        mode: 'index',
        intersect: false,
      },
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
            color: LEGEND_COLOR,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
        tooltip: {
          ...getBaseTooltipOptions(),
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
            color: TICK_COLOR,
            maxTicksLimit: 10,
            font: { family: FONT_FAMILY, size: 11 },
          },
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: GRID_COLOR },
          ticks: {
            color: TICK_COLOR,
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

  const labels = items.map((b) => b.category);
  const limits = items.map((b) => Number(b.limit) || 0);
  const spent = items.map((b) => Number(b.spent) || 0);
  const spentColors = items.map((b) => {
    if (b.status === 'exceeded') return '#F07886';
    if (b.status === 'warning') return '#E8BC65';
    return '#35C9A2';
  });

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Budget Limit',
          data: limits,
          backgroundColor: 'rgba(255, 255, 255, 0.12)',
          borderColor: 'rgba(255, 255, 255, 0.28)',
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
      interaction: {
        mode: 'index',
        intersect: false,
      },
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
            color: LEGEND_COLOR,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
        tooltip: {
          ...getBaseTooltipOptions(),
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
          grid: { color: GRID_COLOR },
          ticks: {
            color: TICK_COLOR,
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
            color: LEGEND_COLOR,
            font: { family: FONT_FAMILY, size: 12, weight: '500' },
          },
        },
      },
    },
  });

  return registerChart(canvas, chart);
}
