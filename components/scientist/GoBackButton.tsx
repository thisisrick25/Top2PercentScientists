'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export function GoBackButton() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
      <ArrowLeft size={14} strokeWidth={2} />
      Back to home
    </Link>
  );
}
