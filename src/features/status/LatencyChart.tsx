import {
  AreaChart,
  Area,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import type { Sample } from "./probes";
export default function LatencyChart({ samples }: { samples: Sample[] }) {
  const data = samples.slice(-100).map((s, i, visible) => ({
    ...s,
    n: samples.length - visible.length + i + 1,
  }));
  return (
    <div className="h-56" aria-label="最近 100 次请求的响应时间">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ right: 12, top: 10 }}>
          <CartesianGrid
            strokeDasharray="3 5"
            vertical={false}
            stroke="var(--chart-grid)"
          />
          <XAxis
            dataKey="n"
            tick={{ fontSize: 12, fill: "var(--chart-axis)" }}
            stroke="var(--chart-grid)"
          />
          <YAxis
            width={64}
            tick={{ fontSize: 11, fill: "var(--chart-axis)" }}
            stroke="var(--chart-grid)"
            unit="ms"
          />
          <Tooltip
            labelFormatter={(n) => `第 ${n} 次`}
            contentStyle={{
              backgroundColor: "var(--paper)",
              borderColor: "var(--line)",
              color: "var(--ink)",
              borderRadius: "10px",
            }}
          />
          <Area
            dataKey="ms"
            unit=" ms"
            name="耗时"
            stroke="var(--chart-stroke)"
            fill="var(--chart-fill)"
            isAnimationActive={false}
            dot={{ r: 2 }}
            connectNulls={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
