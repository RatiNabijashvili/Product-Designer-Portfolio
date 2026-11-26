'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import { createProjectCursor } from '@/lib/project-cursor';

export function useProjectCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<ReturnType<typeof createProjectCursor> | null>(null);

  useLayoutEffect(() => {
    if (!cursorRef.current) return;
    const controller = createProjectCursor(cursorRef.current);
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  return useMemo(() => ({
    cursorRef,
    registerCard(element: HTMLElement, label: string, activate: () => void, reset: () => void) {
      return controllerRef.current?.register(element, label, activate, reset);
    },
  }), []);
}
