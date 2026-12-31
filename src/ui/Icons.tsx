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

// The next three are the loose ink lines of the body in Patterns (`art/Body.tsx`), made small: a
// tilted head, soft shoulders, and lines that stay open.

/** The body: a whole figure, standing, so it is not taken for a person's face. */
export function BodyIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M9.8 1.1C11.1 1 12 1.9 12 3.1C12.1 4.4 11.4 5.4 10.2 5.4C9 5.5 8 4.6 8 3.4C7.9 2.1 8.7 1.2 9.8 1.1Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M8.4 8C6.2 8.4 4.2 9.6 2.6 11.9M11.7 7.9C13.9 8.4 15.8 9.6 17.4 11.8M6.9 11.4C7.2 13.8 6.9 16.2 6.2 18.8M13.1 11.4C12.8 13.8 13.1 16.2 13.8 18.7M10 14.8C10 16 10 17.4 9.9 18.8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** A place: a pin standing on a hill. */
export function PlaceIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10.1 16.3C7.4 13.4 5 10.5 5 7.2C5.1 4 7.3 1.7 10.2 1.6C13.1 1.6 15.1 4 15 7C14.9 10.3 12.6 13.4 10.1 16.3Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M10.1 5.1C11.2 5 12 5.9 12 7C12 8.1 11.2 9 10.1 9C9 9 8.1 8.2 8.1 7.1C8.1 6 9 5.1 10.1 5.1Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M2.2 17.5C3.5 16.4 4.8 15.9 6.3 15.8M13.8 16.2C15.2 16.5 16.6 17.1 17.8 17.9"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** A person: a face under its hair, and shoulders. */
export function PersonIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M9.8 1.3C13 1.1 15.1 3.5 15.2 6.6C15.3 9.8 13.4 12.5 10.4 12.6C7.4 12.7 5 10.3 4.8 7.2C4.7 3.9 6.7 1.5 9.8 1.3Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M4.9 6.7C8.8 7.2 12.2 5.7 13.7 2.9"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M2.2 18.7C2.6 17.1 3.7 16 5.6 15.4M14.6 15.3C16.4 15.9 17.5 17 17.9 18.6"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
