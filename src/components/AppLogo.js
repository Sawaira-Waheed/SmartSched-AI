import React from 'react';
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from 'react-native-svg';

// SmartSched AI logo. Brand colors stay the same in light and dark mode.
// Usage: <AppLogo size={64} />
const AppLogo = ({ size = 64, style }) => (
  <Svg width={size} height={size} viewBox="0 0 512 512" style={style}>
    <Defs>
      <LinearGradient id="smartschedBg" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#2DD4BF" />
        <Stop offset="1" stopColor="#0E7C86" />
      </LinearGradient>
    </Defs>

    <Rect x="0" y="0" width="512" height="512" rx="120" fill="url(#smartschedBg)" />

    <Rect x="176" y="132" width="24" height="52" rx="12" fill="#CFFAFE" />
    <Rect x="312" y="132" width="24" height="52" rx="12" fill="#CFFAFE" />

    <Rect x="116" y="156" width="280" height="240" rx="40" fill="#FFFFFF" />
    <Rect x="116" y="156" width="280" height="72" rx="40" fill="#0E7C86" />
    <Rect x="116" y="196" width="280" height="32" fill="#0E7C86" />

    <Rect x="144" y="248" width="64" height="52" rx="14" fill="#2DD4BF" />
    <Rect x="224" y="248" width="64" height="52" rx="14" fill="#BFF5EE" />
    <Rect x="304" y="248" width="64" height="52" rx="14" fill="#2DD4BF" />
    <Rect x="144" y="316" width="64" height="52" rx="14" fill="#BFF5EE" />
    <Rect x="224" y="316" width="64" height="52" rx="14" fill="#BFF5EE" />

    <Rect x="304" y="316" width="64" height="52" rx="14" fill="#34D399" />
    <Path
      d="M320 342 L332 354 L352 330"
      stroke="#FFFFFF"
      strokeWidth="8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

export default AppLogo;