'use client';

export function ErrorNotice({
  message,
  error,
  onRetry,
  compact = false,
}: {
  message?: string;
  error?: Error | null;
  onRetry?: () => void;
  compact?: boolean;
}) {
  const msg = message ?? error?.message ?? 'An error occurred.';
  if (!msg) return null;

  return (
    <div className={`p-4 mb-4 rounded border border-red-200 text-red-800 ${compact ? 'text-sm' : ''}`}>
      <p>{msg}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-2 text-red-600 hover:text-red-800 text-sm underline">
          Try again
        </button>
      )}
    </div>
  );
}
