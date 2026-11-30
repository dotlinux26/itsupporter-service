import { Dna } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function GenerationBadge({ name }: { name?: string | null }) {
  const { i18n } = useTranslation();
  if (!name) return null;

  return (
    <span className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-violet-200 bg-gradient-to-r from-violet-50 to-fuchsia-50 px-2.5 text-[10px] font-bold tracking-wide text-violet-800 shadow-sm">
      <Dna className="h-3.5 w-3.5 text-fuchsia-600" aria-hidden="true" />
      {i18n.language?.startsWith('en') ? 'GEN' : 'THẾ HỆ'} · {name}
    </span>
  );
}
