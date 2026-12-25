import type { SearchType } from '../types';

interface ResultSkeletonsProps {
  type: SearchType;
  label: string;
}

export function ResultSkeletons({ type, label }: ResultSkeletonsProps) {
  return (
    <div className="space-y-6 animate-nova-in" aria-live="polite" aria-busy="true">
      <p className="text-sm text-ink-muted font-medium">{label}</p>

      {type === 'images' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-hairline bg-surface">
              <div className="aspect-[4/3] w-full nova-skeleton" />
              <div className="p-3 space-y-2">
                <div className="h-3 w-3/4 rounded nova-skeleton" />
                <div className="h-2.5 w-1/2 rounded nova-skeleton" />
              </div>
            </div>
          ))}
        </div>
      )}

      {type === 'videos' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-hairline bg-surface">
              <div className="aspect-video w-full nova-skeleton" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-5/6 rounded nova-skeleton" />
                <div className="h-3 w-full rounded nova-skeleton" />
                <div className="h-2.5 w-1/3 rounded nova-skeleton" />
              </div>
            </div>
          ))}
        </div>
      )}

      {(type === 'web' || type === 'news') && (
        <div className="max-w-3xl space-y-7">
          <div className="rounded-2xl border border-hairline bg-surface p-6 space-y-3">
            <div className="h-3.5 w-28 rounded nova-skeleton" />
            <div className="h-4 w-full rounded nova-skeleton" />
            <div className="h-4 w-11/12 rounded nova-skeleton" />
            <div className="h-4 w-2/3 rounded nova-skeleton" />
          </div>

          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="h-7 w-7 rounded-lg nova-skeleton" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3 w-32 rounded nova-skeleton" />
                  <div className="h-2.5 w-48 rounded nova-skeleton" />
                </div>
              </div>
              <div className="h-5 w-3/4 rounded nova-skeleton" />
              <div className="h-3.5 w-full rounded nova-skeleton" />
              <div className="h-3.5 w-4/5 rounded nova-skeleton" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
