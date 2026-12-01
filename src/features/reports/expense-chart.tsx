import Svg, { Line, Rect } from 'react-native-svg';
import { View } from 'react-native';
import { Txt } from '../../components/ui';
import { inr } from '../../domain/money';
import { useRuntime } from '../../hooks/runtime';

export function ExpenseChart({ rows }: { rows: { day: string; amount: number }[] }) {
  const { theme } = useRuntime();
  if (!rows.length || !rows.some(row => row.amount > 0)) return <Txt tone="muted">No daily spending to chart.</Txt>;
  const peak = Math.max(...rows.map(row => row.amount));
  const slot = 300 / rows.length;
  return <View accessibilityRole="image" accessibilityLabel={'Daily spending bar chart. Peak ' + inr(peak) + '. Show daily amounts for the full breakdown.'}>
    <Svg width="100%" height={94} viewBox="0 0 300 78" aria-hidden>
      <Line x1={0} y1={76} x2={300} y2={76} stroke={theme.line} />
      {rows.map((row, index) => {
        const height = row.amount / peak * 72;
        return <Rect key={row.day} x={index * slot + 1} y={76 - height} width={slot - 2} height={height} rx={1} fill={theme.primary} />;
      })}
    </Svg>
    <Txt tone="muted">Peak day {inr(peak)}</Txt>
  </View>;
}
