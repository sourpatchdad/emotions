import React from 'react';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fonts, ui, type Palette } from '../../theme';
import { BodyOn } from '../../ui/art/Body';
import { Place } from '../journal/EntryPainting';
import type { Card } from './contents';
import type { Mark, Report, ReportFont } from './report';

const FAMILY: Record<ReportFont, string> = {
  display: fonts.display,
  regular: ui.regular.fontFamily,
  medium: ui.medium.fontFamily,
  strong: ui.strong.fontFamily,
};

type Props = { report: Report; card?: Card | null; palette: Palette; /** In points of the screen. */ width: number; height: number; ref?: React.Ref<Svg> };

/** The one page of a shared picture as a drawing. The same marks a browser puts on its canvas, in the same colors. */
export function SharePicture({ report, card, palette, width, height, ref }: Props) {
  return (
    <Svg ref={ref} width={width} height={height} viewBox={`0 0 ${report.width} ${report.height}`}>
      {/* Past the edges, so rounding to whole points leaves no clear line. */}
      <Rect x={-9} y={-9} width={report.width + 18} height={report.height + 18} fill={palette.bg} />
      {report.pages[0].map((m, i) => (
        <Drawn key={i} mark={m} card={card} palette={palette} />
      ))}
    </Svg>
  );
}

function Drawn({ mark: m, card, palette }: { mark: Mark; card?: Card | null; palette: Palette }) {
  if (m.kind === 'text') {
    return (
      <SvgText x={m.x} y={m.y} fontFamily={FAMILY[m.font]} fontSize={m.size} fill={m.soft ? palette.inkSoft : palette.ink}>
        {m.text}
      </SvgText>
    );
  }
  if (m.kind === 'dot') return <Circle cx={m.x} cy={m.y} r={m.r} fill={m.color ?? palette.inkFaint} />;
  if (m.kind === 'rule') return <Rect x={m.x} y={m.y} width={m.width} height={1} fill={palette.hair} />;
  if (m.kind === 'tie') {
    return (
      <>
        <Path d={`M${m.x} ${m.y}L${m.bend.x} ${m.bend.y}H${m.end}`} fill="none" stroke={palette.ink} strokeWidth={1} strokeLinejoin="round" />
        <Circle cx={m.x} cy={m.y} r={3} fill={palette.ink} stroke={palette.bg} strokeWidth={1.5} />
      </>
    );
  }
  if (m.kind === 'body') {
    return card?.body ? (
      <G transform={`translate(${m.x} ${m.y})`}>
        <BodyOn paint={card.body.paint} palette={palette} />
      </G>
    ) : null;
  }
  return card ? (
    <G transform={`translate(${m.x} ${m.y}) scale(${m.width / 100})`}>
      <Place checkIn={card.painting} palette={palette} />
    </G>
  ) : null;
}
