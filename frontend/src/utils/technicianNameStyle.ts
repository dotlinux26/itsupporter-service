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

export const NAME_STYLE_DEFAULT_COLORS: Record<string, string> = {
  classic: '#0f172a',
  sunset: '#ea580c',
  ocean: '#0284c7',
  neon: '#c026d3',
  royal: '#6d28d9',
};

export const TECHNICIAN_TEXT_ANIMATIONS: Array<{ value: TechnicianTextAnimation; label: string; english: string }> = [
  { value: 'none', label: 'Không hiệu ứng', english: 'None' },
  { value: 'pulse', label: 'Nhịp nhẹ', english: 'Soft pulse' },
  { value: 'glow', label: 'Tỏa sáng', english: 'Glow' },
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

export function technicianTextAnimationClass(animation?: string | null): string {
  return ANIMATION_CLASSES[animation || 'none'] || '';
}

export function technicianNameStyleClass(
  style?: string | null,
  customColor?: string | null,
  animation?: string | null,
): string {
  const normalizedStyle = style || 'classic';
  const styleClass = customColor || animation === 'glow'
    ? CUSTOM_COLOR_STYLE_CLASSES[normalizedStyle] || CUSTOM_COLOR_STYLE_CLASSES.classic
    : NAME_STYLE_CLASSES[normalizedStyle] || NAME_STYLE_CLASSES.classic;
  return [styleClass, technicianTextAnimationClass(animation)].filter(Boolean).join(' ');
}
