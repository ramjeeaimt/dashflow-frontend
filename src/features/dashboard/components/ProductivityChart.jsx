import { Link } from 'react-router-dom';
import React, { useState } from "react";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart
} from "recharts";
import Icon from "../../../components/AppIcon";

const ProductivityChart = ({ data, loading }) => {
  const [chartType, setChartType] = useState("area");

  if (loading) {
    return (
      <div className="h-[240px] space-y-2">
        <div className="skeleton-shimmer h-4 w-32 rounded-md"></div>
        <div className="skeleton-shimmer h-3 w-48 rounded-md"></div>
        <div className="skeleton-shimmer h-56 w-full rounded-xl"></div>
      </div>
    );
  }

  const chartData = data || [];

  const avgProductivity =
    chartData.reduce((acc, cur) => acc + (cur.value || 0), 0) /
      chartData.length || 0;
  // Change from the first to the last day shown, in percentage points.
  const trend = chartData.length > 1
    ? Math.round((chartData[chartData.length - 1].value || 0) - (chartData[0].value || 0))
    : 0;

  return (
    <div className="bg-card h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-foreground tracking-tight">Productivity</h3>
          <p className="text-xs text-muted-foreground">Task completion over time</p>
        </div>

        <div className="flex items-center space-x-2">
          <button 
            onClick={() => setChartType(prev => prev === 'area' ? 'line' : 'area')}
            className="p-2 bg-muted/60 border border-border text-muted-foreground/70 hover:text-primary hover:bg-card rounded-lg transition-all shadow-sm"
            title="Toggle Protocol"
          >
            <Icon name={chartType === "area" ? "TrendingUp" : "AreaChart"} size={18} strokeWidth={2.5} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorProd" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2}/>
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis 
              dataKey="date" 
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
              dy={10}
            />
            <YAxis 
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
              domain={[0, 100]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#fff',
                border: '1px solid #f1f5f9',
                borderRadius: '12px',
                padding: '12px',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
              }}
              labelStyle={{ color: '#64748b', fontWeight: '700', fontSize: '11px', marginBottom: '4px' }}
              itemStyle={{ color: '#1e293b', fontSize: '13px', fontWeight: '600' }}
            />
            <Area 
              type="monotone" 
              dataKey="value" 
              stroke="#8b5cf6" 
              strokeWidth={3}
              fillOpacity={1} 
              fill="url(#colorProd)" 
              animationDuration={1500}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-end justify-between gap-3 mt-8 pt-6 border-t border-border/60">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground/70 font-bold mb-1">Avg. completion</span>
          <div className="flex items-center space-x-3">
            <span className="text-3xl font-bold text-foreground tracking-tight tabular-nums">{avgProductivity.toFixed(1)}%</span>
            {chartData.length > 1 && (
              <div className={`flex items-center text-[10px] font-bold px-2 py-1 rounded-lg ${trend >= 0 ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>
                <Icon name={trend >= 0 ? 'TrendingUp' : 'TrendingDown'} size={10} className="mr-1" strokeWidth={3} />
                {trend >= 0 ? '+' : ''}{trend}% this week
              </div>
            )}
          </div>
        </div>
        <Link to="/task-management" className="text-xs font-bold text-foreground hover:text-primary transition-colors flex items-center gap-1 group pb-1 whitespace-nowrap">
          View tasks
          <Icon name="ArrowRight" size={14} className="transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </div>
  );
};

export default ProductivityChart;