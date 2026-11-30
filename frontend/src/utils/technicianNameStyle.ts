const NAME_STYLE_CLASSES: Record<string, string> = {
  classic: 'text-slate-900',
  sunset: 'bg-gradient-to-r from-orange-600 via-pink-600 to-rose-600 bg-clip-text text-transparent',
  ocean: 'bg-gradient-to-r from-cyan-600 via-sky-600 to-indigo-600 bg-clip-text text-transparent',
  neon: 'text-fuchsia-600 drop-shadow-[0_0_8px_rgba(217,70,239,0.45)]',
  royal: 'font-serif text-violet-800',
};

export function technicianNameStyleClass(style?: string | null): string {
  return NAME_STYLE_CLASSES[style || 'classic'] || NAME_STYLE_CLASSES.classic;
}
