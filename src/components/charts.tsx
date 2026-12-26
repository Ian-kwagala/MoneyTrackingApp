// Custom SVG chart components built with react-native-svg.
// Provides the ScoreRing, BarChart, ChartLegend, DonutChart, and AreaChart visualizations.
import React, { useId, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme';
import { formatCompactNumber } from '../lib/format';

// ---------- Score ring ----------

// Circular progress gauge showing a score from 0 to 100 with optional centered content.
export function ScoreRing({
  score,
  size = 120,
  stroke = 12,
  color,
  trackColor,
  children,
}: {
  score: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  const dash = (clamped / 100) * c;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={trackColor ?? theme.surfaceHigh}
          strokeWidth={stroke}
          fill="none"
        />
        {clamped > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color ?? theme.primary}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(dash, 0.01)} ${Math.max(c - dash, 0.01)}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {children ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

// ---------- Grouped / single bar chart ----------

export interface BarDatum {
  label: string;
  income?: number;
  expense: number;
}

// Responsive bar chart showing either single spending bars or side-by-side income/spending pairs.
export function BarChart({
  data,
  height = 150,
  showIncome = true,
  color,
  highlightLast = false,
}: {
  data: BarDatum[];
  height?: number;
  showIncome?: boolean;
  color?: string;
  highlightLast?: boolean;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const n = Math.max(1, data.length);
  const max = Math.max(
    1,
    ...data.map((d) => Math.max(d.expense ?? 0, showIncome ? (d.income ?? 0) : 0)),
  );
  const chartH = height - 6;
  const groupW = width / n;
  const hasIncome = showIncome && data.some((d) => (d.income ?? 0) > 0);
  const barW = hasIncome ? Math.min(9, Math.max(4, groupW * 0.2)) : Math.min(20, Math.max(6, groupW * 0.38));
  const gap = hasIncome ? Math.min(4, Math.max(2, groupW * 0.06)) : 0;
  const expenseColor = color ?? theme.primary;
  const incomeColor = theme.dark ? theme.accent : '#F3B450';

  return (
    <View>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {[0.25, 0.5, 0.75].map((f) => (
              <Line
                key={f}
                x1={0}
                x2={width}
                y1={chartH * f}
                y2={chartH * f}
                stroke={theme.border}
                strokeWidth={1}
                strokeDasharray="3 5"
              />
            ))}
            <Line x1={0} x2={width} y1={chartH} y2={chartH} stroke={theme.borderStrong} strokeWidth={1} />
            {data.map((d, i) => {
              const groupX = i * groupW;
              const center = groupX + groupW / 2;
              const expenseH = d.expense > 0 ? Math.max(4, (d.expense / max) * (chartH - 4)) : 0;
              const incomeH =
                hasIncome && (d.income ?? 0) > 0 ? Math.max(4, ((d.income ?? 0) / max) * (chartH - 4)) : 0;
              const isLast = i === data.length - 1;
              const expFill = highlightLast && isLast ? theme.accent : expenseColor;
              const radius = Math.min(4, barW / 2);
              if (!hasIncome) {
                return expenseH > 0 ? (
                  <Rect
                    key={d.label + i}
                    x={center - barW / 2}
                    y={chartH - expenseH}
                    width={barW}
                    height={expenseH}
                    rx={radius}
                    fill={expFill}
                    opacity={highlightLast && !isLast ? 0.55 : 1}
                  />
                ) : null;
              }
              return (
                <React.Fragment key={d.label + i}>
                  {incomeH > 0 ? (
                    <Rect
                      x={center - gap / 2 - barW}
                      y={chartH - incomeH}
                      width={barW}
                      height={incomeH}
                      rx={radius}
                      fill={incomeColor}
                    />
                  ) : null}
                  {expenseH > 0 ? (
                    <Rect
                      x={center + gap / 2}
                      y={chartH - expenseH}
                      width={barW}
                      height={expenseH}
                      rx={radius}
                      fill={expenseColor}
                    />
                  ) : null}
                </React.Fragment>
              );
            })}
          </Svg>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 7 }}>
        {data.map((d, i) => {
          const isLast = i === data.length - 1;
          return (
            <Text
              key={d.label + i}
              style={{
                flex: 1,
                textAlign: 'center',
                fontFamily: isLast ? theme.fonts.bold : theme.fonts.medium,
                fontSize: 10.5,
                color: isLast ? theme.text : theme.textFaint,
              }}
              numberOfLines={1}
            >
              {d.label}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

// Small row of colored dots and labels explaining what each chart series represents.
export function ChartLegend({
  items,
}: {
  items: { label: string; color: string }[];
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
      {items.map((it) => (
        <View key={it.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: it.color }} />
          <Text style={{ fontFamily: theme.fonts.medium, fontSize: 12, color: theme.textMuted }}>
            {it.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ---------- Donut ----------

export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

// Circular ring chart splitting a total into colored segments with optional center text.
export function DonutChart({
  data,
  size = 156,
  thickness = 22,
  centerTop,
  centerBottom,
}: {
  data: DonutDatum[];
  size?: number;
  thickness?: number;
  centerTop?: string;
  centerBottom?: string;
}) {
  const theme = useTheme();
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = data.reduce((s, d) => s + d.value, 0);
  const gap = data.length > 1 ? 3 : 0;
  let acc = 0;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={theme.surfaceHigh}
          strokeWidth={thickness}
          fill="none"
        />
        {total > 0
          ? data.map((d, i) => {
              const len = (d.value / total) * c;
              const dash = Math.max(len - gap, 0.5);
              const offset = -acc;
              acc += len;
              return (
                <Circle
                  key={`${d.label}_${i}`}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={d.color}
                  strokeWidth={thickness}
                  fill="none"
                  strokeLinecap="butt"
                  strokeDasharray={`${dash} ${Math.max(c - dash, 0.01)}`}
                  strokeDashoffset={offset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
              );
            })
          : null}
      </Svg>
      {centerTop ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={{ fontFamily: theme.fonts.extrabold, fontSize: 19, color: theme.text, letterSpacing: -0.4 }}>
            {centerTop}
          </Text>
          {centerBottom ? (
            <Text style={{ fontFamily: theme.fonts.medium, fontSize: 11.5, color: theme.textMuted, marginTop: 1 }}>
              {centerBottom}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// ---------- Area chart ----------

export interface AreaDatum {
  label: string;
  value: number;
}

// Smooth line chart with a soft gradient fill below the line (used for balance trend over time).
export function AreaChart({
  data,
  height = 130,
  color,
  labelEvery,
}: {
  data: AreaDatum[];
  height?: number;
  color?: string;
  labelEvery?: number;
}) {
  const theme = useTheme();
  const rawId = useId();
  const gid = `area_${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const [width, setWidth] = useState(0);
  const stroke = color ?? theme.primaryBright;
  const n = data.length;
  const values = data.map((d) => d.value);
  // Guard against empty arrays so Math.min/Math.max do not return Infinity/-Infinity.
  const minV = values.length > 0 ? Math.min(...values) : 0;
  const maxV = values.length > 0 ? Math.max(...values) : 0;
  const span = maxV - minV || Math.max(1, Math.abs(maxV) || 1);
  const padTop = 12;
  const padBottom = 8;
  const chartH = height - padTop - padBottom;
  const step = n > 1 ? width / (n - 1) : 0;

  const points = data.map((d, i) => {
    const x = n > 1 ? i * step : width / 2;
    const y = padTop + (1 - (d.value - minV) / span) * chartH;
    return { x, y };
  });

  let linePath = '';
  if (points.length > 0) {
    linePath = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const cur = points[i];
      const midX = (prev.x + cur.x) / 2;
      linePath += ` C ${midX} ${prev.y}, ${midX} ${cur.y}, ${cur.x} ${cur.y}`;
    }
  }
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${height - padBottom} L ${points[0].x} ${height - padBottom} Z`
      : '';

  const every = labelEvery ?? (n > 6 ? 2 : 1);

  return (
    <View>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && n > 0 ? (
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={stroke} stopOpacity={0.3} />
                <Stop offset="1" stopColor={stroke} stopOpacity={0.02} />
              </LinearGradient>
            </Defs>
            {[0.33, 0.66].map((f) => (
              <Line
                key={f}
                x1={0}
                x2={width}
                y1={padTop + chartH * f}
                y2={padTop + chartH * f}
                stroke={theme.border}
                strokeWidth={1}
                strokeDasharray="3 5"
              />
            ))}
            <Path d={areaPath} fill={`url(#${gid})`} />
            <Path d={linePath} stroke={stroke} strokeWidth={2.5} fill="none" strokeLinecap="round" />
            {points.length > 0 ? (
              <>
                <Circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r={5.5} fill={theme.surface} />
                <Circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r={3.5} fill={stroke} />
              </>
            ) : null}
          </Svg>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 6 }}>
        {data.map((d, i) => (
          <Text
            key={d.label + i}
            style={{
              flex: 1,
              textAlign: 'center',
              fontFamily: theme.fonts.medium,
              fontSize: 10.5,
              color: theme.textFaint,
            }}
            numberOfLines={1}
          >
            {i % every === 0 || i === n - 1 ? d.label : ''}
          </Text>
        ))}
      </View>
    </View>
  );
}

// Formats the highest value in a chart dataset as a compact currency label.
export function chartRangeLabel(values: number[], currency: string): string {
  if (values.length === 0) return '';
  const max = Math.max(...values);
  return `${currency} ${formatCompactNumber(max)}`;
}
