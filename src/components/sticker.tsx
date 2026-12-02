import { memo } from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

export type Motif = 'bloom' | 'pig' | 'coin' | 'wallet' | 'journal' | 'water' | 'drop' | 'moon' |
  'calendar' | 'pill' | 'clock' | 'shield' | 'contact' | 'swatches' | 'box' | 'chart' | 'check' | 'receipt' | 'pin' |
  'note' | 'flag' | 'spark' | 'trash' | 'pencil';

const gold = '#FFD777';
const paper = '#FFF6EF';
const pink = '#F5A6D2';

export const Sticker = memo(function Sticker({ motif, ink, accent, size = 96, simple = false }: {
  motif: Motif; ink: string; accent: string; size?: number; simple?: boolean;
}) {
  return <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}
    importantForAccessibility="no-hide-descendants" aria-hidden>
    {!simple && <G strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="51" cy="51" r="36" fill={accent} opacity={0.30} />
      <Path d="M82 18c0 6 3 8 9 9-6 1-9 3-9 9-1-6-4-8-10-9 6-1 9-3 10-9Z" fill={gold} />
      <Path d="M16 27v9m-4-4h8m62 43v10m-5-5h10" stroke={ink} strokeWidth="1.55" opacity={0.64} />
    </G>}
    <G stroke={ink} strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" fill="none">
      {motif === 'bloom' && <>
        <Path d="M47 68c-1 9 0 15 5 19m-3-10c-6 3-13 1-17-6 7-1 11 1 17 6Zm1 4c3-6 9-8 15-7-2 7-9 9-15 7Z" fill={accent} />
        <Path d="M42 34c-11-9-25-1-24 8 0 6 4 10 10 13-7 12 5 23 15 18 4-2 7-6 8-8 7 10 21 8 24-1 2-6-1-9-5-14 9-6 8-17 0-21-6-3-12-1-17 3-2-8-6-11-11-11-8 0-10 9 0 13Z" fill={pink} />
        <Circle cx="48" cy="49" r="10" fill={gold} />
        <Path d="M45 50q3 4 6 0m-6-4h.1m6 0h.1" strokeWidth="1.8" />
      </>}
      {motif === 'pig' && <>
        <Path d="M25 55c-12 5-16-7-8-9" />
        <Path d="M23 55c0-15 14-23 28-23h4l9-8 4 13c6 4 9 9 10 14h7v14h-9c-4 6-8 8-14 10v8h-9v-7H39v7h-9V72a24 24 0 0 1-7-17Z" fill={pink} />
        <Path d="M39 39h15m24 17h1m0 5h1" />
        <Circle cx="68" cy="48" r="2.15" fill={ink} stroke="none" />
        <Path d="M34 62c3 3 6 4 11 4" stroke={paper} />
      </>}
      {motif === 'coin' && <><Circle cx="50" cy="50" r="35" fill={gold} strokeWidth="5" /><Circle cx="50" cy="50" r="27" strokeWidth="2" /><Path d="M38 34h25M38 42h25m-24-8c16 0 17 22 0 22l17 13" strokeWidth="4.5" /></>}
      {motif === 'note' && <>
        <Rect x="9" y="24" width="82" height="52" rx="10" fill={accent} strokeWidth="5" />
        <Circle cx="50" cy="50" r="14" fill={paper} strokeWidth="4" />
        <Path d="M21 38h9m40 24h9" strokeWidth="5" />
      </>}
      {motif === 'flag' && <><Path d="M31 81h40m-20 0H35V22" strokeWidth="5" /><Path d="M35 23c14-11 25 10 43 0v36c-18 10-29-10-43 0Z" fill={accent} strokeWidth="4" /><Path d="m48 40 6 6 12-12" strokeWidth="4" /></>}
      {motif === 'spark' && <Path d="M50 12q7 31 38 38-31 7-38 38-7-31-38-38 31-7 38-38Z" fill={gold} strokeWidth="4" />}
      {motif === 'trash' && <><Path d="M29 42h42l-4 38H33Z" fill={accent} /><Path d="M23 39h54m-37-5v-8h20v8M44 51v18m12-18v18" strokeWidth="4" /></>}
      {motif === 'pencil' && <><Path d="m24 77 7-21 32-33 14 14-32 33Z" fill={gold} strokeWidth="4" /><Path d="m57 29 14 14M31 56l14 14" strokeWidth="4" /></>}
      {motif === 'wallet' && <>
        <Path d="m25 39 35-12 8 14" fill={gold} />
        <Rect x="21" y="36" width="58" height="41" rx="10" fill={accent} />
        <Path d="M79 49H64a8 8 0 0 0 0 16h15Z" fill={paper} />
        <Circle cx="65" cy="57" r="2" fill={ink} stroke="none" />
      </>}
      {motif === 'journal' && <>
        <Rect x="26" y="23" width="47" height="57" rx="8" fill={accent} />
        <Path d="M34 24v54m-12-44h9m-9 15h9m-9 15h9" />
        <Path d="M48 47c-9-6-1-14 5-8 5-6 13 2 5 8l-5 5Z" fill={paper} />
        <Path d="M43 62h18" />
      </>}
      {motif === 'water' && <>
        <Path d="m31 32 6 46h26l7-46Z" fill={paper} />
        <Path d="M34 52c12-8 21 8 33 1l-4 25H37Z" fill={accent} />
        <Path d="M42 65v5m12-6v1" stroke={ink} opacity=".62" />
      </>}
      {motif === 'drop' && <><Path d="M50 15c3 10 27 31 27 48a27 27 0 1 1-54 0c0-17 24-38 27-48Z" fill={accent} strokeWidth="5" /><Path d="M35 63q1 12 11 15" stroke={paper} strokeWidth="6" /></>}
      {motif === 'moon' && <>
        <Path d="M59 20c-13 5-19 19-14 31 5 15 20 21 35 15-6 13-20 20-35 17C27 80 17 66 20 50c2-15 18-31 39-30Z" fill={gold} />
        <Path d="m62 34 3 7 7 3-7 2-3 7-2-7-7-2 7-3Z" fill={accent} strokeWidth="1.7" />
      </>}
      {motif === 'calendar' && <>
        <Rect x="23" y="28" width="54" height="50" rx="12" fill={accent} />
        <Path d="M24 44h52M37 23v11m25-11v11" />
        <Path d="m38 59 8 8 16-15" stroke={paper} strokeWidth="5" />
      </>}
      {motif === 'pill' && <>
        <Path d="M27 70a17 17 0 0 1 0-24l22-22a17 17 0 0 1 24 24L51 70a17 17 0 0 1-24 0Z" fill={paper} />
        <Path d="m38 35 24 24-11 11a17 17 0 0 1-24-24Z" fill={accent} />
        <Path d="m52 31 4-4c5-4 11-3 13 1" stroke={ink} opacity=".45" />
      </>}
      {motif === 'clock' && <>
        <Circle cx="50" cy="53" r="25" fill={accent} />
        <Circle cx="50" cy="53" r="19" fill={paper} />
        <Path d="M50 40v14l11 5M28 30l-7 9m51-9 7 9M36 74l-6 8m34-8 6 8" />
      </>}
      {motif === 'shield' && <>
        <Path d="M50 21c-8 7-18 11-27 13 0 24 10 40 27 48 17-8 27-24 27-48-9-2-19-6-27-13Z" fill={accent} />
        <Path d="M50 30c-6 4-12 7-18 9 1 14 6 25 18 33 12-8 17-19 18-33-6-2-12-5-18-9Z" fill={paper} />
        <Path d="m41 50 6 6 12-12" strokeWidth="3.6" />
      </>}
      {motif === 'contact' && <>
        <Rect x="24" y="22" width="52" height="59" rx="12" fill={accent} />
        <Circle cx="50" cy="42" r="10" fill={paper} />
        <Path d="M34 67c0-18 32-18 32 0Z" fill={paper} />
      </>}
      {motif === 'swatches' && <>
        <Rect x="29" y="27" width="18" height="49" rx="6" transform="rotate(-25 38 53)" fill={pink} />
        <Rect x="57" y="27" width="18" height="49" rx="6" transform="rotate(25 65 53)" fill={accent} />
        <Rect x="41" y="28" width="19" height="49" rx="6" fill={gold} />
        <Circle cx="50" cy="67" r="3" fill={paper} />
      </>}
      {motif === 'box' && <>
        <Path d="m23 44 8-14h38l10 14v31H23Z" fill={accent} />
        <Path d="M37 44V26h26v18" fill={paper} />
        <Path d="M23 44h17l5 7h12l5-7h17m-33-9h8" />
      </>}
      {motif === 'chart' && <>
        <Path d="M23 26v51h56" />
        <Rect x="31" y="54" width="9" height="16" rx="3" fill={gold} />
        <Rect x="46" y="42" width="9" height="28" rx="3" fill={accent} />
        <Rect x="61" y="29" width="9" height="41" rx="3" fill={pink} />
      </>}
      {motif === 'check' && <><Circle cx="50" cy="50" r="25" fill={accent} /><Path d="m37 51 9 10 18-20" strokeWidth="5" /></>}
      {motif === 'receipt' && <><Path d="M28 24h43v54l-7-4-7 4-7-4-7 4-7-4-8 4Z" fill={paper} /><Path d="M38 41h24m-24 10h24m-24 10h15" /></>}
      {motif === 'pin' && <>
        <Path d="M50 80c-9-11-24-23-24-38a24 24 0 1 1 48 0c0 15-15 27-24 38Z" fill={accent} />
        <Circle cx="50" cy="42" r="8" fill={paper} />
      </>}
    </G>
  </Svg>;
});
