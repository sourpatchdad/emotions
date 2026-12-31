import React from 'react';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { fonts, light, ui } from '../../theme';
import { Place } from '../journal/EntryPainting';
import type { Card } from './contents';
import type { Mark, Report, ReportFont } from './report';

const FAMILY: Record<ReportFont, string> = {
  display: fonts.display,
  regular: ui.regular.fontFamily,
  medium: ui.medium.fontFamily,
  strong: ui.strong.fontFamily,
};

type Props = { report: Report; painting?: Card['painting']; /** In points of the screen. */ width: number; height: number; ref?: React.Ref<Svg> };

/** The one page of a shared picture as a drawing. The same marks a browser puts on its canvas, in the same light colors. */
export function SharePicture({ report, painting, width, height, ref }: Props) {
  return (
    <Svg ref={ref} width={width} height={height} viewBox={`0 0 ${report.width} ${report.height}`}>
      {/* Past the edges, so rounding to whole points leaves no clear line. */}
      <Rect x={-9} y={-9} width={report.width + 18} height={report.height + 18} fill={light.bg} />
      {report.pages[0].map((m, i) => (
        <Drawn key={i} mark={m} painting={painting} />
      ))}
    </Svg>
  );
}

function Drawn({ mark: m, painting }: { mark: Mark; painting?: Card['painting'] }) {
  if (m.kind === 'text') {
    return (
      <SvgText x={m.x} y={m.y} fontFamily={FAMILY[m.font]} fontSize={m.size} fill={m.soft ? light.inkSoft : light.ink}>
        {m.text}
      </SvgText>
    );
  }
  if (m.kind === 'dot') return <Circle cx={m.x} cy={m.y} r={m.r} fill={m.color ?? light.inkFaint} />;
  if (m.kind === 'rule') return <Rect x={m.x} y={m.y} width={m.width} height={1} fill={light.hair} />;
  return painting ? (
    <G transform={`translate(${m.x} ${m.y}) scale(${m.width / 100})`}>
      <Place checkIn={painting} palette={light} />
    </G>
  ) : null;
}
