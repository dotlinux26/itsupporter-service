import type { CSSProperties } from 'react';

const NAME_STYLE_CLASSES: Record<string, string> = {
  classic: 'text-slate-900',
  sunset: 'bg-gradient-to-r from-orange-600 via-pink-600 to-rose-600 bg-clip-text text-transparent',
  ocean: 'bg-gradient-to-r from-cyan-600 via-sky-600 to-indigo-600 bg-clip-text text-transparent',
  neon: 'text-fuchsia-600 drop-shadow-[0_0_8px_rgba(217,70,239,0.45)]',
  royal: 'font-serif text-violet-800',
};

const CUSTOM_COLOR_STYLE_CLASSES: Record<string, string> = {
  classic: 'font-sans',
  sunset: 'font-extrabold tracking-tight',
  ocean: 'font-semibold tracking-wide',
  neon: 'font-black drop-shadow-sm',
  royal: 'font-serif font-bold',
};

const ANIMATION_CLASSES: Record<string, string> = {
  none: '',
  pulse: 'motion-safe:animate-pulse',
  glow: 'technician-text-glow',
};

export type TechnicianTextAnimation = 'none' | 'pulse' | 'glow';
export type TechnicianTextEffect = TechnicianTextAnimation | 'typing';
export type TechnicianTextFontFamily = 'default' | 'sans' | 'serif' | 'mono';

export interface TechnicianTextCustomization {
  fontFamily?: TechnicianTextFontFamily | null;
  outlineColor?: string | null;
  outlineWidth?: number | null;
  brightness?: number | null;
  glowBlur?: number | null;
  softShadow?: boolean | number | null;
}

type TechnicianCSSProperties = CSSProperties & {
  '--technician-text-glow-blur'?: string;
  '--technician-text-typing-steps'?: number;
  '--technician-text-typing-duration'?: string;
};

const FONT_FAMILIES: Record<Exclude<TechnicianTextFontFamily, 'default'>, string> = {
  sans: 'ui-sans-serif, system-ui, sans-serif',
  serif: 'Georgia, Cambria, "Times New Roman", serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

export const NAME_STYLE_DEFAULT_COLORS: Record<string, string> = {
  classic: '#0f172a',
  sunset: '#ea580c',
  ocean: '#0284c7',
  neon: '#c026d3',
  royal: '#6d28d9',
};

export const TECHNICIAN_TEXT_ANIMATIONS: Array<{ value: TechnicianTextEffect; label: string; english: string }> = [
  { value: 'none', label: 'Không hiệu ứng', english: 'None' },
  { value: 'pulse', label: 'Nhịp nhẹ', english: 'Soft pulse' },
  { value: 'glow', label: 'Tỏa sáng', english: 'Glow' },
  { value: 'typing', label: 'Gõ chữ', english: 'Typewriter' },
];

export function defaultTechnicianNameColor(style?: string | null): string {
  return NAME_STYLE_DEFAULT_COLORS[style || 'classic'] || NAME_STYLE_DEFAULT_COLORS.classic;
}

export function technicianNameInlineColor(
  style?: string | null,
  customColor?: string | null,
  animation?: string | null,
): string | undefined {
  return customColor || (animation === 'glow' ? defaultTechnicianNameColor(style) : undefined);
}

export function technicianTextAnimationClass(
  animation?: string | null,
  softShadow?: boolean | number | null,
  typing?: boolean | number | null,
): string {
  if (typing) return 'technician-text-typewriter';
  if (animation === 'glow' && softShadow) return 'technician-text-glow-soft-shadow';
  return ANIMATION_CLASSES[animation || 'none'] || '';
}

export function technicianTextTypingStyle(text: string): CSSProperties {
  const steps = Math.max(1, Array.from(text).length);
  const typingDuration = Math.min(8, Math.max(4.5, steps * 0.12));
  const duration = typingDuration / 0.55;
  const style: TechnicianCSSProperties = {
    '--technician-text-typing-steps': steps,
    '--technician-text-typing-duration': `${duration}s`,
  };
  return style;
}

export function technicianTextCustomizationClass(
  softShadow?: boolean | number | null,
  animation?: string | null,
): string {
  return softShadow && animation !== 'glow' ? 'technician-text-soft-shadow' : '';
}

export function technicianTextCustomizationStyle(
  customization: TechnicianTextCustomization = {},
): CSSProperties {
  const style: TechnicianCSSProperties = {};
  const fontFamily = customization.fontFamily || 'default';
  const outlineWidth = Number(customization.outlineWidth || 0);
  const brightness = Number(customization.brightness ?? 100);

  if (fontFamily !== 'default') {
    style.fontFamily = FONT_FAMILIES[fontFamily];
  }
  if (outlineWidth > 0) {
    style.WebkitTextStroke = `${outlineWidth}px ${customization.outlineColor || '#ffffff'}`;
    style.paintOrder = 'stroke fill';
    style.lineHeight = 1.35;
  }
  if (brightness !== 100) {
    style.filter = `brightness(${brightness}%)`;
  }
  if (customization.glowBlur !== undefined && customization.glowBlur !== null) {
    style['--technician-text-glow-blur'] = `${customization.glowBlur}px`;
  }
  return style;
}

export function technicianNameStyleClass(
  style?: string | null,
  customColor?: string | null,
  animation?: string | null,
  softShadow?: boolean | number | null,
  typing?: boolean | number | null,
): string {
  const normalizedStyle = style || 'classic';
  const styleClass = customColor || animation === 'glow'
    ? CUSTOM_COLOR_STYLE_CLASSES[normalizedStyle] || CUSTOM_COLOR_STYLE_CLASSES.classic
    : NAME_STYLE_CLASSES[normalizedStyle] || NAME_STYLE_CLASSES.classic;
  return [styleClass, technicianTextAnimationClass(animation, softShadow, typing)].filter(Boolean).join(' ');
}
