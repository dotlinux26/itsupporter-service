import { Dna } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function GenerationBadge({ name }: { name?: string | null }) {
  const { i18n } = useTranslation();
  if (!name) return null;

  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-violet-200 bg-gradient-to-r from-violet-50 to-fuchsia-50 px-2 text-[9px] font-semibold text-violet-800">
      <Dna className="h-3 w-3 text-fuchsia-600" aria-hidden="true" />
      {i18n.language?.startsWith('en') ? 'GEN' : 'THẾ HỆ'} · {name}
    </span>
  );
}
