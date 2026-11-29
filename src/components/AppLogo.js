import React from 'react';
import Svg, { Defs, LinearGradient, Stop, Rect, Path, Circle, Line, G } from 'react-native-svg';

// A floating tile with a soft shadow. Icon content is drawn in a 96 x 96 local space.
const Tile = ({ x, y, children }) => (
  <G transform={`translate(${x} ${y})`}>
    <Rect x="4" y="8" width="96" height="96" rx="26" fill="#0E7C86" opacity="0.14" />
    <Rect x="0" y="0" width="96" height="96" rx="26" fill="#FFFFFF" stroke="#D9E6EE" strokeWidth="2" />
    {children}
  </G>
);

// SmartSched AI logo: graduation cap, books, and timetable tiles.
// Usage: <AppLogo size={64} />
const AppLogo = ({ size = 64, style }) => (
  <Svg width={size} height={size} viewBox="0 0 512 512" style={style}>
    <Defs>
      <LinearGradient id="ssBg" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#F4FFFD" />
        <Stop offset="1" stopColor="#CFF3EE" />
      </LinearGradient>
    </Defs>

    {/* Background and orbit */}
    <Rect x="0" y="0" width="512" height="512" rx="120" fill="url(#ssBg)" />
    <Circle cx="256" cy="256" r="196" stroke="#BFEAE4" strokeWidth="3" fill="none" strokeDasharray="10 10" />
    <Circle cx="256" cy="282" r="142" fill="#FFFFFF" opacity="0.75" />

    {/* Stacked books */}
    <Rect x="150" y="340" width="212" height="44" rx="10" fill="#3B8FF0" />
    <Rect x="162" y="300" width="188" height="40" rx="10" fill="#F5A524" />
    <Rect x="148" y="262" width="216" height="38" rx="10" fill="#22B07D" />

    {/* Graduation cap */}
    <Path d="M256 178 L366 222 L256 266 L146 222 Z" fill="#16324F" />
    <Path d="M202 244 L202 274 Q256 298 310 274 L310 244 L256 266 Z" fill="#1E4560" />
    <Line x1="340" y1="232" x2="340" y2="284" stroke="#F5A524" strokeWidth="6" strokeLinecap="round" />
    <Rect x="333" y="280" width="14" height="24" rx="5" fill="#F5A524" />
    <Circle cx="256" cy="222" r="6" fill="#F5A524" />

    {/* Floating timetable tiles */}
    <Tile x={56} y={84}>
      <Rect x="30" y="16" width="7" height="16" rx="3.5" fill="#16324F" />
      <Rect x="59" y="16" width="7" height="16" rx="3.5" fill="#16324F" />
      <Rect x="20" y="26" width="56" height="54" rx="10" fill="#FFFFFF" stroke="#D9E6EE" strokeWidth="2" />
      <Rect x="20" y="26" width="56" height="18" rx="10" fill="#1AA59A" />
      <Rect x="20" y="36" width="56" height="8" fill="#1AA59A" />
      <Rect x="28" y="52" width="8" height="6" rx="2" fill="#BFF5EE" />
      <Rect x="40" y="52" width="8" height="6" rx="2" fill="#BFF5EE" />
      <Rect x="52" y="52" width="8" height="6" rx="2" fill="#BFF5EE" />
      <Rect x="28" y="64" width="8" height="6" rx="2" fill="#BFF5EE" />
      <Rect x="40" y="64" width="8" height="6" rx="2" fill="#BFF5EE" />
      <Rect x="52" y="64" width="8" height="6" rx="2" fill="#34D399" />
    </Tile>

    <Tile x={360} y={62}>
      <Circle cx="48" cy="48" r="28" fill="#E6FAF7" stroke="#1AA59A" strokeWidth="5" />
      <Line x1="48" y1="48" x2="48" y2="31" stroke="#16324F" strokeWidth="4" strokeLinecap="round" />
      <Line x1="48" y1="48" x2="61" y2="55" stroke="#16324F" strokeWidth="4" strokeLinecap="round" />
      <Circle cx="48" cy="48" r="3" fill="#F5A524" />
    </Tile>

    <Tile x={26} y={228}>
      <Rect x="26" y="20" width="44" height="56" rx="7" fill="#FF6F91" />
      <Rect x="33" y="28" width="30" height="42" rx="4" fill="#FFE6EE" />
      <Circle cx="56" cy="50" r="3" fill="#16324F" />
    </Tile>

    <Tile x={390} y={228}>
      <Circle cx="48" cy="36" r="13" fill="#3B8FF0" />
      <Path d="M22 80 Q22 54 48 54 Q74 54 74 80 Z" fill="#3B8FF0" />
    </Tile>

    <Tile x={64} y={372}>
      <Circle cx="30" cy="28" r="7" fill="#34D399" />
      <Rect x="44" y="25" width="30" height="6" rx="3" fill="#BFF5EE" />
      <Circle cx="30" cy="48" r="7" fill="#34D399" />
      <Rect x="44" y="45" width="30" height="6" rx="3" fill="#BFF5EE" />
      <Circle cx="30" cy="68" r="7" fill="#F5A524" />
      <Rect x="44" y="65" width="30" height="6" rx="3" fill="#FDF1DC" />
    </Tile>

    <Tile x={352} y={372}>
      <Rect x="20" y="20" width="14" height="14" rx="4" fill="#F5A524" />
      <Rect x="38" y="20" width="14" height="14" rx="4" fill="#3B8FF0" />
      <Rect x="56" y="20" width="14" height="14" rx="4" fill="#22B07D" />
      <Rect x="20" y="38" width="14" height="14" rx="4" fill="#3B8FF0" />
      <Rect x="38" y="38" width="14" height="14" rx="4" fill="#22B07D" />
      <Rect x="56" y="38" width="14" height="14" rx="4" fill="#F5A524" />
      <Rect x="20" y="56" width="14" height="14" rx="4" fill="#22B07D" />
      <Rect x="38" y="56" width="14" height="14" rx="4" fill="#F5A524" />
      <Rect x="56" y="56" width="14" height="14" rx="4" fill="#3B8FF0" />
    </Tile>
  </Svg>
);

export default AppLogo;