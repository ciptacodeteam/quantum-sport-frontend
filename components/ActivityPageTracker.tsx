'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api';
import { adminApi } from '@/lib/adminApi';

export default function ActivityPageTracker({ admin = false }: { admin?: boolean }) {
  const pathname = usePathname();
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!pathname || !/^\/[a-zA-Z0-9/_-]*$/.test(pathname)) return;
    const client = admin ? adminApi : api;
    if (pathname !== last.current) {
      last.current = pathname;
      void client.post('/activity-events', { path: pathname }).catch(() => undefined);
    }
    const handleClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const element = event.target.closest('button, a, [role="button"]');
      if (!element) return;
      const target = (element.getAttribute('aria-label') || element.textContent || element.tagName)
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 100);
      void client
        .post('/activity-events', { path: pathname, event: 'CLICK', target })
        .catch(() => undefined);
    };
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [pathname, admin]);
  return null;
}
