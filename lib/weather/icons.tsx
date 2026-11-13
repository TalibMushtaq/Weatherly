/**
 * lib/weather/icons.tsx
 *
 * Inline SVG icons for each Mūsim condition code.
 * Exact paths from weather-app.html's ICONS object.
 * Icons use `currentColor` so they inherit from the condition palette's --_icon variable.
 */

import React from "react";

export type ConditionCode =
  | "clear"
  | "partly_cloudy"
  | "cloudy"
  | "fog"
  | "rain"
  | "heavy_rain"
  | "snow"
  | "heavy_snow"
  | "thunderstorm"
  | "windy";

/** Map condition code → palette key (used for CSS variable lookup) */
export const CONDITION_PALETTE: Record<ConditionCode, string> = {
  clear: "sunny",
  partly_cloudy: "partlycloudy",
  cloudy: "cloudy",
  fog: "fog",
  rain: "rain",
  heavy_rain: "rain",
  snow: "snowy",
  heavy_snow: "snowy",
  thunderstorm: "thunderstorm",
  windy: "windy",
};

/** Map condition code → icon color (used directly on row icons outside a card) */
export const CONDITION_ICON_COLOR: Record<ConditionCode, string> = {
  clear: "#C6432A",
  partly_cloudy: "#B08D5B",
  cloudy: "#8B929B",
  fog: "#8F887A",
  rain: "#9DC7DA",
  heavy_rain: "#9DC7DA",
  snow: "#FBF8EE",
  heavy_snow: "#FBF8EE",
  thunderstorm: "#E3B23C",
  windy: "#F1EBDA",
};

interface IconProps {
  color?: string;
  className?: string;
  style?: React.CSSProperties;
}

export function SunnyIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" className={className} style={style}>
      <circle cx="100" cy="110" r="62" fill={color} />
    </svg>
  );
}

export function RainIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" className={className} style={style}>
      <path d="M70 40 C40 90 40 110 70 120 C100 110 100 90 70 40Z" fill={color} />
      <path d="M135 20 C110 65 110 82 135 90 C160 82 160 65 135 20Z" fill={color} />
      <path d="M110 110 C85 150 85 165 110 172 C135 165 135 150 110 110Z" fill={color} />
    </svg>
  );
}

export function CloudyIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" className={className} style={style}>
      <circle cx="78" cy="118" r="46" fill={color} />
      <circle cx="128" cy="100" r="58" fill={color} />
      <circle cx="128" cy="150" r="40" fill={color} />
    </svg>
  );
}

export function StormyIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" className={className} style={style}>
      <polyline
        points="120,20 55,105 105,105 75,180 150,85 100,85"
        fill="none"
        stroke={color}
        strokeWidth="9"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WindyIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" className={className} style={style}>
      <path d="M20 70 H120 a20 20 0 1 0 -20 -20" />
      <path d="M20 105 H150 a22 22 0 1 1 -22 22" />
      <path d="M20 140 H95 a16 16 0 1 0 -16 -16" />
    </svg>
  );
}

export function SnowyIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" stroke={color} strokeWidth="6" strokeLinecap="round" className={className} style={style}>
      <g transform="translate(140,55)">
        <line x1="-26" y1="0" x2="26" y2="0" />
        <line x1="0" y1="-26" x2="0" y2="26" />
        <line x1="-18" y1="-18" x2="18" y2="18" />
        <line x1="-18" y1="18" x2="18" y2="-18" />
      </g>
      <g transform="translate(60,110)">
        <line x1="-22" y1="0" x2="22" y2="0" />
        <line x1="0" y1="-22" x2="0" y2="22" />
        <line x1="-15" y1="-15" x2="15" y2="15" />
        <line x1="-15" y1="15" x2="15" y2="-15" />
      </g>
      <g transform="translate(135,155)">
        <line x1="-16" y1="0" x2="16" y2="0" />
        <line x1="0" y1="-16" x2="0" y2="16" />
        <line x1="-11" y1="-11" x2="11" y2="11" />
        <line x1="-11" y1="11" x2="11" y2="-11" />
      </g>
    </svg>
  );
}

export function PartlyCloudyIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" className={className} style={style}>
      <circle cx="130" cy="66" r="40" fill={color} />
      <line x1="130" y1="6" x2="130" y2="18" stroke={color} strokeWidth="6" strokeLinecap="round" />
      <line x1="176" y1="20" x2="167" y2="29" stroke={color} strokeWidth="6" strokeLinecap="round" />
      <line x1="188" y1="66" x2="176" y2="66" stroke={color} strokeWidth="6" strokeLinecap="round" />
      <circle cx="78" cy="132" r="38" fill={color} />
      <circle cx="118" cy="118" r="48" fill={color} />
      <circle cx="120" cy="152" r="32" fill={color} />
    </svg>
  );
}

export function ThunderstormIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" className={className} style={style}>
      <circle cx="76" cy="78" r="38" fill={color} />
      <circle cx="120" cy="64" r="48" fill={color} />
      <circle cx="120" cy="98" r="34" fill={color} />
      <polyline
        points="116,108 84,162 113,162 91,194"
        fill="none"
        stroke={color}
        strokeWidth="9"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FogIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" className={className} style={style}>
      <path d="M32 62 Q58 50 84 62 T136 62 T166 62" />
      <path d="M24 96 Q54 82 84 96 T144 96 T176 96" />
      <path d="M38 130 Q64 118 90 130 T140 130 T162 130" />
      <path d="M28 164 Q56 152 84 164 T144 164 T168 164" />
    </svg>
  );
}

export function MoonIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" className={className} style={style}>
      <path
        d="M132 30a78 78 0 1 0 44 105 62 62 0 0 1-44-105Z"
        fill={color}
      />
      <circle cx="62" cy="52" r="4" fill={color} opacity="0.75" />
      <circle cx="42" cy="92" r="2.5" fill={color} opacity="0.55" />
      <circle cx="150" cy="44" r="2" fill={color} opacity="0.6" />
    </svg>
  );
}

export function PartlyCloudyNightIcon({ color = "currentColor", className, style }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" className={className} style={style}>
      {/* Crescent sits clear of the cloud so the silhouette reads at a glance */}
      <path d="M148 16a34 34 0 1 0 20 58 28 28 0 0 1-20-58Z" fill={color} opacity="0.95" />
      <circle cx="58" cy="148" r="26" fill={color} opacity="0.82" />
      <circle cx="98" cy="136" r="34" fill={color} opacity="0.9" />
      <circle cx="102" cy="162" r="22" fill={color} opacity="0.86" />
    </svg>
  );
}

export type ConditionIconComponent = React.FC<IconProps>;

const ICON_MAP: Record<ConditionCode, ConditionIconComponent> = {
  clear: SunnyIcon,
  partly_cloudy: PartlyCloudyIcon,
  cloudy: CloudyIcon,
  fog: FogIcon,
  rain: RainIcon,
  heavy_rain: RainIcon,
  snow: SnowyIcon,
  heavy_snow: SnowyIcon,
  thunderstorm: ThunderstormIcon,
  windy: WindyIcon,
};

interface ConditionIconProps extends IconProps {
  code: string;
  size?: number;
  /** Clear/partly-cloudy conditions use moon variants at night. */
  isNight?: boolean;
}

const NIGHT_ICON_MAP: Partial<Record<ConditionCode, ConditionIconComponent>> = {
  clear: MoonIcon,
  partly_cloudy: PartlyCloudyNightIcon,
};

/** Renders the correct SVG icon for a Mūsim condition code. */
export function ConditionIcon({ code, color, size = 200, className, style, isNight = false }: ConditionIconProps) {
  const nightIcon = isNight ? NIGHT_ICON_MAP[code as ConditionCode] : undefined;
  const Icon = nightIcon ?? ICON_MAP[code as ConditionCode] ?? SunnyIcon;
  return (
    <Icon
      color={color}
      className={className}
      style={{ width: size, height: size, maxWidth: "60%", ...style }}
    />
  );
}
