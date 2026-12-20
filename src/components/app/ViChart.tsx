"use client";

import Chart from "chart.js/auto";
import { useEffect, useRef } from "react";
import { useData } from "./DataProvider";

export function ViChart() {
  const { hasil } = useData();
  const sorted = hasil.peringkat;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || sorted.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const barBackgrounds = sorted.map((_, idx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, 280);
      if (idx === 0) {
        grad.addColorStop(0, "#6566EF");
        grad.addColorStop(0.45, "#261FB3");
        grad.addColorStop(1, "rgba(38, 31, 179, 0.12)");
      } else {
        grad.addColorStop(0, "rgba(255, 255, 255, 0.14)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0.02)");
      }
      return grad;
    });

    chartRef.current = new Chart(ctx, {
      type: "bar",
      data: {
        labels: sorted.map((s, i) => `${s.nama} (#${i + 1})`),
        datasets: [
          {
            label: "Nilai Preferensi (Vi)",
            data: sorted.map((s) => Number(s.vi.toFixed(4))),
            backgroundColor: barBackgrounds,
            borderColor: sorted.map((_, idx) =>
              idx === 0 ? "#8283FF" : "rgba(255,255,255,0.08)",
            ),
            borderWidth: 1,
            borderRadius: 12,
            barPercentage: 0.58,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1C1C22",
            titleColor: "#F4F4F7",
            bodyColor: "#E1DFFF",
            borderColor: "rgba(130, 131, 255, 0.35)",
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            callbacks: {
              label: (c) => ` Nilai Vi: ${(c.parsed.y ?? 0).toFixed(4)}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: {
              color: "rgba(255, 255, 255, 0.05)",
            },
            border: { display: false },
            ticks: {
              color: "#908FA0",
              font: { size: 11, family: "Geist Mono" },
            },
          },
          x: {
            grid: { display: false },
            ticks: {
              color: "#F4F4F7",
              font: { weight: 600, size: 12, family: "Geist" },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [sorted]);

  return (
    <div className="lg:col-span-7 card-obsidian rounded-2xl p-5 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-display font-bold text-white text-title-md sm:text-headline-md">
            Grafik Peringkat Nilai Preferensi (Vi)
          </h3>
          <p className="text-body-sm text-on-surface-variant mt-0.5">
            Visualisasi perbandingan skor akhir seluruh alternatif
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-surface-container-high border border-outline text-body-sm text-on-surface-variant">
          Real-time
        </span>
      </div>
      {sorted.length === 0 ? (
        <div className="relative h-72 w-full flex items-center justify-center text-body-sm text-on-surface-variant">
          Belum ada data untuk divisualisasikan
        </div>
      ) : (
        <div className="relative h-72 w-full">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Grafik peringkat nilai preferensi (Vi)"
          ></canvas>
        </div>
      )}
    </div>
  );
}
