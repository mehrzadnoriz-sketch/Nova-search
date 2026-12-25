import { useEffect } from 'react';
import { Mic, X } from 'lucide-react';
import type { CopyDict } from '../i18n';

interface VoiceOverlayProps {
  open: boolean;
  transcript: string;
  error: string | null;
  copy: CopyDict;
  onCancel: () => void;
}

export function VoiceOverlay({ open, transcript, error, copy, onCancel }: VoiceOverlayProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-6 animate-nova-in"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-label={copy.voiceSearch}
    >
      <div
        className="nova-glass-panel relative w-full max-w-md rounded-3xl p-8 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label={copy.close}
          className="absolute top-4 end-4 inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:text-ink bg-surface-hover transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto mb-6 relative flex h-24 w-24 items-center justify-center">
          {!error && (
            <>
              <span
                aria-hidden="true"
                className="animate-voice-ring absolute inset-0 rounded-full bg-purple-500/30"
              />
              <span
                aria-hidden="true"
                className="animate-voice-ring absolute inset-2 rounded-full bg-violet-500/30"
                style={{ animationDelay: '0.35s' }}
              />
            </>
          )}
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-purple-500 text-white shadow-[0_0_32px_rgba(168,85,247,0.65)]">
            <Mic className="h-7 w-7" />
          </div>
        </div>

        <h2 className="text-xl font-semibold text-ink mb-2">
          {error ? copy.voiceSearch : copy.voiceListening}
        </h2>

        {error ? (
          <p className="text-sm text-rose-500 dark:text-rose-400 mb-6 leading-relaxed">{error}</p>
        ) : (
          <>
            <div className="flex items-center justify-center gap-1.5 h-8 mb-4" aria-hidden="true">
              {[0, 0.15, 0.3, 0.45, 0.25, 0.1].map((delay, i) => (
                <span
                  key={i}
                  className="animate-wave w-1 h-7 rounded-full bg-gradient-to-t from-violet-600 to-purple-400"
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </div>
            <p className="min-h-[28px] text-base font-medium text-ink mb-2">
              {transcript || copy.voiceHint}
            </p>
          </>
        )}

        <button
          type="button"
          onClick={onCancel}
          className="mt-4 inline-flex items-center justify-center rounded-full border border-hairline px-6 py-2.5 text-sm font-medium text-ink-secondary hover:text-ink bg-surface-hover transition-colors cursor-pointer"
        >
          {copy.voiceCancel}
        </button>
      </div>
    </div>
  );
}
