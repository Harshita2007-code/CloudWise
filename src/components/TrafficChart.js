// ============================================================================
// CloudWise — 24-hour traffic chart (shared component)
// ----------------------------------------------------------------------------
// A thin, reusable wrapper around Chart.js (react-chartjs-2).
//
// Props:
//   labels — hour labels (usually HOUR_LABELS from trafficTemplates.js)
//   values — 24 numbers; use null for missing hours (gaps, not fake zeros)
//   height — chart height in px (default 300)
//   label  — dataset legend text (default "Requests per second")
// ============================================================================

"use client";

import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";

// Register only what this chart needs (keeps the bundle small).
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

export default function TrafficChart({
  labels = [],
  values = [],
  height = 300,
  label = "Requests per second",
}) {
  const data = {
    labels,
    datasets: [
      {
        label,
        data: values,
        borderColor: "#00b4d8",
        backgroundColor: "rgba(0, 180, 216, 0.15)",
        borderWidth: 2.5,
        fill: true,
        tension: 0.35,
        pointRadius: 2.5,
        pointHoverRadius: 6,
        pointBackgroundColor: "#0a2540",
        spanGaps: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: "#0a2540", font: { weight: 600, size: 12 } },
      },
      tooltip: {
        callbacks: {
          label: (ctx) =>
            ctx.parsed.y === null || ctx.parsed.y === undefined
              ? " no value"
              : ` ${ctx.parsed.y} req/s`,
        },
      },
    },
    scales: {
      x: {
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
        beginAtZero: true,
        ticks: { color: "#64748b", precision: 0 },
        grid: { color: "rgba(10, 37, 64, 0.08)" },
        title: { display: true, text: "req/s", color: "#64748b" },
      },
    },
  };

  return (
    <div style={{ height }}>
      <Line data={data} options={options} role="img" aria-label={label} />
    </div>
  );
}
