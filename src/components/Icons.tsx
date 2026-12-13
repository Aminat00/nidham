/**
 * Line icons drawn with react-native-svg, paths taken verbatim from Nidham.dc.html.
 * All accept size + color so they inherit palette tokens.
 */

import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Path, Circle, Rect, Line } from 'react-native-svg';
import { colors } from '../theme/tokens';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
}

/** Today nav — sun (centered, 8 even rays). */
export const SunIcon = ({ size = 22, color = colors.muted2, strokeWidth = 1.7 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx={11} cy={11} r={3.4} />
    <Line x1={11} y1={2.6} x2={11} y2={4.8} />
    <Line x1={11} y1={17.2} x2={11} y2={19.4} />
    <Line x1={2.6} y1={11} x2={4.8} y2={11} />
    <Line x1={17.2} y1={11} x2={19.4} y2={11} />
    <Line x1={5.05} y1={5.05} x2={6.6} y2={6.6} />
    <Line x1={16.95} y1={5.05} x2={15.4} y2={6.6} />
    <Line x1={5.05} y1={16.95} x2={6.6} y2={15.4} />
    <Line x1={16.95} y1={16.95} x2={15.4} y2={15.4} />
  </Svg>
);

/** Capture nav — mic (22 units). */
export const MicNavIcon = ({ size = 22, color = colors.muted2, strokeWidth = 1.7 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Rect x={8} y={3} width={5} height={11} rx={2.5} />
    <Path d="M4.5 10a6 6 0 0 0 12 0" />
    <Line x1={10.5} y1={16} x2={10.5} y2={19} />
  </Svg>
);

/** Dump-box mic (19 units). */
export const MicIcon = ({ size = 19, color = colors.green, strokeWidth = 1.7 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 19 19" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Rect x={7} y={2.5} width={5} height={10} rx={2.5} />
    <Path d="M3.8 9a5.5 5.5 0 0 0 11.4 0" />
    <Line x1={9.5} y1={14.5} x2={9.5} y2={17} />
  </Svg>
);

/** Capture nav — plus (new capture; the real mic lives in the input box). */
export const PlusIcon = ({ size = 22, color = colors.white, strokeWidth = 2 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Line x1={11} y1={5} x2={11} y2={17} />
    <Line x1={5} y1={11} x2={17} y2={11} />
  </Svg>
);

/** Repeat — the mark on a rhythm (24 units). */
export const RepeatIcon = ({ size = 13, color = colors.green, strokeWidth = 2 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M17 2l4 4-4 4" />
    <Path d="M3 11V10a4 4 0 0 1 4-4h14" />
    <Path d="M7 22l-4-4 4-4" />
    <Path d="M21 13v1a4 4 0 0 1-4 4H3" />
  </Svg>
);

/** Send arrow (18 units). */
export const ArrowRightIcon = ({ size = 18, color = colors.white, strokeWidth = 2 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Line x1={3.5} y1={9} x2={14.5} y2={9} />
    <Path d="M9.5 4 14.5 9 9.5 14" />
  </Svg>
);

/** Schedule-chip calendar (13 units). */
export const CalendarIcon = ({ size = 13, color = colors.green, strokeWidth = 1.8 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 13 13" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Rect x={2} y={3.2} width={9} height={7.8} rx={1.5} />
    <Line x1={2} y1={5.6} x2={11} y2={5.6} />
    <Line x1={4.5} y1={1.6} x2={4.5} y2={3.6} />
    <Line x1={8.5} y1={1.6} x2={8.5} y2={3.6} />
  </Svg>
);

/** Chevron down (dropdown). */
export const ChevronDownIcon = ({ size = 16, color = colors.muted, strokeWidth = 1.8 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4 6l4 4 4-4" />
  </Svg>
);

/** Chevron left — the standard back glyph. Flip horizontally for RTL. */
export const ChevronLeftIcon = ({ size = 20, color = colors.ink, strokeWidth = 2, style }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
    <Path d="M13.5 5 7.5 11l6 6" />
  </Svg>
);

/** Person (logged-out avatar). */
export const PersonIcon = ({ size = 20, color = colors.white, strokeWidth = 1.7 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx={11} cy={8} r={3.4} />
    <Path d="M4.8 18a6.4 6.4 0 0 1 12.4 0" />
  </Svg>
);

/** Tasks nav — checklist. */
export const ListIcon = ({ size = 22, color = colors.muted2, strokeWidth = 1.7 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4 6.5 5.4 8 8 5" />
    <Line x1={11} y1={6.5} x2={18} y2={6.5} />
    <Path d="M4 13.5 5.4 15 8 12" />
    <Line x1={11} y1={13.5} x2={18} y2={13.5} />
  </Svg>
);

/** Checkmark (12 units). */
export const CheckIcon = ({ size = 11, color = colors.white, strokeWidth = 2.3 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 12 12" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M2.5 6.2 5 8.6 9.5 3.8" />
  </Svg>
);

/** Start a timer — a rounded play triangle (12 units). */
export const PlayIcon = ({ size = 12, color = colors.green, strokeWidth = 1.8 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 12 12" fill={color} stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round">
    <Path d="M3.5 2.2v7.6L9.6 6z" />
  </Svg>
);

/** Ibadah nav — an open book (path from Nidham.dc.html bottom bar). */
export const BookIcon = ({ size = 22, color = colors.muted2, strokeWidth = 1.7 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M3 5.2h5.2A2.8 2.8 0 0 1 11 8v10a2.4 2.4 0 0 0-2.4-1.7H3z" />
    <Path d="M19 5.2h-5.2A2.8 2.8 0 0 0 11 8v10a2.4 2.4 0 0 1 2.4-1.7H19z" />
  </Svg>
);

/** Folder — the project card's ring glyph (path from Nidham Project Card.dc.html). */
export const FolderIcon = ({ size = 20, color = colors.green, strokeWidth = 1.7 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 21 21" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h3.5l1.6 2.2h6.9A1.5 1.5 0 0 1 18 7.7v7.8A1.5 1.5 0 0 1 16.5 17h-12A1.5 1.5 0 0 1 3 15.5Z" />
  </Svg>
);
