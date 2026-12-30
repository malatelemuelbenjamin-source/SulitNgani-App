import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import type { TimeSeriesPoint } from '@/src/types/analytics';

export const ANALYTICS_PALETTE = [
  '#087F5B',
  '#F5B942',
  '#064E3B',
  '#34D399',
  '#D97706',
  '#64748B',
];

export interface ChartSeriesConfig {
  dataKey: string;
  label: string;
  color: string;
  dashed?: boolean;
}

function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="h-full min-h-[220px] flex flex-col items-center justify-center gap-2 border border-dashed border-[#E2E8E4] dark:border-[#233830] rounded-[12px] px-4 text-center">
      <BarChart3 className="w-5 h-5 text-[#64748B]/70 dark:text-[#7E968C]" aria-hidden="true" />
      <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">{message}</p>
    </div>
  );
}

export function AnalyticsLineChart({
  title,
  description,
  data,
  series,
  emptyMessage = 'No recorded activity for the selected period.',
  height = 280,
}: {
  title: string;
  description?: string;
  data: TimeSeriesPoint[];
  series: ChartSeriesConfig[];
  emptyMessage?: string;
  height?: number;
}) {
  const hasValues = data.some((d) => series.some((s) => Number(d[s.dataKey] || 0) !== 0));

  return (
    <Card className="space-y-4 print:break-inside-avoid print:shadow-none">
      <CardHeader className="mb-0">
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <div style={{ height }} className="w-full" aria-label={title}>
        {!hasValues ? (
          <ChartEmpty message={emptyMessage} />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" strokeOpacity={0.6} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                minTickGap={18}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#14251F',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#FFFFFF',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {series.map((s) => (
                <Line
                  key={s.dataKey}
                  type="monotone"
                  dataKey={s.dataKey}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2.2}
                  strokeDasharray={s.dashed ? '4 4' : undefined}
                  dot={data.length <= 16 ? { r: 3 } : false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

export function AnalyticsBarChart({
  title,
  description,
  data,
  dataKey,
  labelKey = 'label',
  barLabel = 'Count',
  color = '#087F5B',
  emptyMessage = 'No data available for the selected filters.',
  height = 260,
}: {
  title: string;
  description?: string;
  data: Array<Record<string, string | number>>;
  dataKey: string;
  labelKey?: string;
  barLabel?: string;
  color?: string;
  emptyMessage?: string;
  height?: number;
}) {
  const hasValues = data.some((d) => Number(d[dataKey] || 0) !== 0);

  return (
    <Card className="space-y-4 print:break-inside-avoid print:shadow-none">
      <CardHeader className="mb-0">
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <div style={{ height }} className="w-full" aria-label={title}>
        {!hasValues ? (
          <ChartEmpty message={emptyMessage} />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" strokeOpacity={0.5} vertical={false} />
              <XAxis
                dataKey={labelKey}
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#14251F',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#FFFFFF',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey={dataKey} name={barLabel} fill={color} radius={[8, 8, 0, 0]} maxBarSize={48} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

export function AnalyticsDonutChart({
  title,
  description,
  data,
  emptyMessage = 'No category records yet.',
  height = 240,
}: {
  title: string;
  description?: string;
  data: Array<{ name: string; value: number }>;
  emptyMessage?: string;
  height?: number;
}) {
  const valid = data.filter((d) => d.value > 0);

  return (
    <Card className="space-y-4 print:break-inside-avoid print:shadow-none">
      <CardHeader className="mb-0">
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <div style={{ height }} className="w-full" aria-label={title}>
        {valid.length === 0 ? (
          <ChartEmpty message={emptyMessage} />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={valid}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={88}
                paddingAngle={2}
                isAnimationActive={false}
              >
                {valid.map((_, idx) => (
                  <Cell key={idx} fill={ANALYTICS_PALETTE[idx % ANALYTICS_PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#14251F',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#FFFFFF',
                  fontSize: '12px',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
      {valid.length > 0 && (
        <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A]">
          {valid.map((item, idx) => (
            <div key={item.name} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 truncate text-[#64748B] dark:text-[#94ABA0]">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: ANALYTICS_PALETTE[idx % ANALYTICS_PALETTE.length] }}
                  aria-hidden="true"
                />
                <span className="truncate">{item.name}</span>
              </span>
              <span className="font-semibold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                {item.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
