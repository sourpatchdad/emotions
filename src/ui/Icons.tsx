import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

type IconProps = { size?: number; color: string; strokeWidth?: number };

export function ChevronRight({ size = 14, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path d="M6 3.5 10.5 8 6 12.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ChevronLeft({ size = 14, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path d="M10 3.5 5.5 8 10 12.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CloseIcon({ size = 12, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path d="M4 4l8 8M12 4l-8 8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

export function PlusIcon({ size = 14, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path d="M8 3v10M3 8h10" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/** Tab icon: a half dial with three rings, the app's one mechanism. */
export function WheelIcon({ size = 24, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M2.5 18.5a9.5 9.5 0 0 1 19 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M6.5 18.5a5.5 5.5 0 0 1 11 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M12 9v3.5M5.3 11.8l2.5 2.4M18.7 11.8l-2.5 2.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx={12} cy={18.5} r={1.6} fill={color} />
    </Svg>
  );
}

/** Tab icon: a small bound book, for reading back. */
export function BookIcon({ size = 24, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7.5 3.5H19v17H7.5A2.5 2.5 0 0 1 5 18V6a2.5 2.5 0 0 1 2.5-2.5ZM5 18a2.5 2.5 0 0 1 2.5-2.5H19M9 8h6"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function CheckIcon({ size = 16, color, strokeWidth = 1.8 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path d="M3.5 8.5 6.5 11.5 12.5 4.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Outlined, or filled once something is starred. */
export function StarIcon({ size = 16, color, strokeWidth = 1.6, filled }: IconProps & { filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M8 1.9 9.9 5.8 14.2 6.4 11.1 9.4 11.8 13.7 8 11.7 4.2 13.7 4.9 9.4 1.8 6.4 6.1 5.8Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={filled ? color : 'none'}
      />
    </Svg>
  );
}

export function SearchIcon({ size = 18, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Circle cx={8} cy={8} r={5} stroke={color} strokeWidth={strokeWidth} />
      <Path d="M11.8 11.8 15.5 15.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/** Settings: an eight-tooth gear around an open hub. */
export function GearIcon({ size = 24, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M10.38 4.98L10.66 2.49L13.34 2.49L13.62 4.98A7.2 7.2 0 0 1 15.82 5.89L17.78 4.33L19.67 6.22L18.11 8.18A7.2 7.2 0 0 1 19.02 10.38L21.51 10.66L21.51 13.34L19.02 13.62A7.2 7.2 0 0 1 18.11 15.82L19.67 17.78L17.78 19.67L15.82 18.11A7.2 7.2 0 0 1 13.62 19.02L13.34 21.51L10.66 21.51L10.38 19.02A7.2 7.2 0 0 1 8.18 18.11L6.22 19.67L4.33 17.78L5.89 15.82A7.2 7.2 0 0 1 4.98 13.62L2.49 13.34L2.49 10.66L4.98 10.38A7.2 7.2 0 0 1 5.89 8.18L4.33 6.22L6.22 4.33L8.18 5.89A7.2 7.2 0 0 1 10.38 4.98Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={strokeWidth} />
    </Svg>
  );
}

export function MicIcon({ size = 16, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M8 1.5A2.5 2.5 0 0 1 10.5 4v3a2.5 2.5 0 0 1-5 0V4A2.5 2.5 0 0 1 8 1.5ZM3 7.5a5 5 0 0 0 10 0M8 12.5v2"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Tab icon: three bars of different lengths, for what comes up most. */
export function PatternsIcon({ size = 24, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 6.5h16M4 12h10.5M4 17.5h6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/** A month: a page with two rings. */
export function CalendarIcon({ size = 22, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 7.5A2 2 0 0 1 6 5.5h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM4 10h16M8.5 3.5v3.5M15.5 3.5v3.5"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

/** Narrows a list: three lines, each shorter than the last. */
export function FilterIcon({ size = 18, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Path d="M2.5 5h13M5 9h8M7.5 13h3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/** Sends something out: an arrow leaving a tray. */
export function ShareIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path d="M10 12.5V3M6.5 6 10 2.5 13.5 6M4 10.5v5a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// The next three are whole outlines. They are seen at 18 points, where a line left open looks broken.

/** The body: a whole figure standing still, arms down. */
export function BodyIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path d="M10 1.4C11.1 1.4 11.9 2.2 11.9 3.2C11.9 4.2 11.1 5 10 5C8.9 5 8.1 4.2 8.1 3.2C8.1 2.2 8.9 1.4 10 1.4Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8 7.2H12C13.9 7.2 14.9 8.2 15 10L15.2 12C15.3 13 14.2 13.3 13 12.9V17.4C13 18.2 12.6 18.6 11.9 18.6H8.1C7.4 18.6 7 18.2 7 17.4V12.9C5.8 13.3 4.7 13 4.8 12L5 10C5.1 8.2 6.1 7.2 8 7.2Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M10 13.4V18.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** A place: a map pin. */
export function PlaceIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path d="M10 18C6.8 14.8 4.3 11.6 4.3 8C4.3 4.6 6.8 2.1 10 2.1C13.2 2.1 15.7 4.6 15.7 8C15.7 11.6 13.2 14.8 10 18Z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
      <Path d="M10 5.9C11.2 5.9 12.1 6.8 12.1 8C12.1 9.2 11.2 10.1 10 10.1C8.8 10.1 7.9 9.2 7.9 8C7.9 6.8 8.8 5.9 10 5.9Z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
    </Svg>
  );
}

/** A person: head and shoulders. Nobody in particular. */
export function PersonIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path d="M10 2.2C12.1 2.2 13.6 3.8 13.6 6C13.6 8.2 12.1 9.9 10 9.9C7.9 9.9 6.4 8.2 6.4 6C6.4 3.8 7.9 2.2 10 2.2Z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
      <Path d="M10 12.3C13.9 12.3 16.3 13.9 16.7 16.5C16.8 17.3 16.4 17.8 15.6 17.8H4.4C3.6 17.8 3.2 17.3 3.3 16.5C3.7 13.9 6.1 12.3 10 12.3Z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
    </Svg>
  );
}
