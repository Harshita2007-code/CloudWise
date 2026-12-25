// ============================================================================
// CloudWise — Generic Chart.js wrapper (Phase 3)
// ----------------------------------------------------------------------------
// One component, three shapes, so the cost dashboard and the elasticity
// simulator share exactly one chart implementation:
//
//   type="line"  — multi-series line chart (instances, traffic vs capacity…)
//   type="bar"   — single/multi-series bar chart (cost per option)
//   stacked      — stacked bar chart (compute + storage + transfer)
//
// Props:
//   type      — "line" | "bar"
//   labels    — x-axis labels
//   datasets  — [{ label, data, color, fill?, showLine? }]
//   stacked   — stack the datasets (bar charts)
//   height    — px (default 300)
//   yTitle    — y-axis title
//   yMax      — optional fixed y-axis maximum
//   valueSuffix — appended in tooltips (e.g. " req/s")
// ============================================================================

"use client";

import { Bar, Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler
);

/** Turn hex colours into rgba() so fills can be translucent. */
function withAlpha(hex, alpha) {
  if (typeof hex !== "string" || !hex.startsWith("#") || hex.length !== 7) {
    return `rgba(0, 180, 216, ${alpha})`;
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function CwChart({
  type = "line",
  labels = [],
  datasets = [],
  stacked = false,
  height = 300,
  yTitle,
  yMax,
  valueSuffix = "",
}) {
  const isBar = type === "bar";

  const chartData = {
    labels,
    datasets: datasets.map((ds, i) => {
      const color = ds.color ?? ["#00b4d8", "#0a2540", "#f59e0b", "#ef4444", "#22c55e"][i % 5];
      return {
        label: ds.label,
        data: ds.data,
        borderColor: color,
        backgroundColor: isBar
          ? withAlpha(color, stacked ? 0.85 : 0.75)
          : withAlpha(color, 0.14),
        borderWidth: isBar ? 0 : 2.5,
        borderRadius: isBar ? 6 : 0,
        fill: !isBar && ds.fill !== false,
        tension: 0.35,
        pointRadius: isBar ? 0 : 2.5,
        pointHoverRadius: isBar ? 0 : 6,
        pointBackgroundColor: color,
        spanGaps: false,
        // dash arrays make "fixed" reference lines visually distinct
        borderDash: ds.dashed ? [6, 4] : undefined,
      };
    }),
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        labels: { color: "#0a2540", font: { weight: 600, size: 11 }, boxWidth: 14 },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const value = ctx.parsed.y;
            if (value === null || value === undefined) return ` ${ctx.dataset.label}: no value`;
            return ` ${ctx.dataset.label}: ${value}${valueSuffix}`;
          },
        },
      },
    },
    scales: {
      x: {
        stacked,
        ticks: {
          color: "#64748b",
          maxRotation: 60,
          minRotation: 0,
          autoSkip: true,
          maxTicksLimit: 12,
        },
        grid: { color: "rgba(10, 37, 64, 0.06)" },
      },
      y: {
        stacked,
        beginAtZero: true,
        max: yMax,
        ticks: { color: "#64748b", precision: 0 },
        grid: { color: "rgba(10, 37, 64, 0.08)" },
        title: yTitle ? { display: true, text: yTitle, color: "#64748b" } : undefined,
      },
    },
  };

  return (
    <div style={{ height }}>
      {isBar ? (
        <Bar data={chartData} options={options} />
      ) : (
        <Line data={chartData} options={options} />
      )}
    </div>
  );
}
