'use client';

import { RefObject, useLayoutEffect } from 'react';

type FitTextOptions = {
  variableName: string;
};

export function useFitTextWidth(
  containerRef: RefObject<HTMLElement | null>,
  textRef: RefObject<HTMLElement | null>,
  { variableName }: FitTextOptions
) {
  useLayoutEffect(() => {
    const container = containerRef.current;
    const text = textRef.current;
    if (!container || !text) return;

    let disposed = false;
    let fontsReady = !document.fonts || document.fonts.status === 'loaded';
    let fittedWidth = 0;
    let frame: number | undefined;

    const fitText = () => {
      if (disposed || !fontsReady) return;
      const availableWidth = container.clientWidth;
      // Font sizing changes height too. Ignore those observer notifications so
      // fitting text cannot keep invalidating its own layout.
      if (!availableWidth || availableWidth === fittedWidth) return;
      container.style.removeProperty(variableName);

      // offsetWidth is unaffected by the entrance animation's scale transform.
      const renderedWidth = text.offsetWidth;
      const renderedSize = Number.parseFloat(window.getComputedStyle(text).fontSize);

      if (!availableWidth || !renderedWidth || !renderedSize) return;

      const nextSize = (availableWidth / renderedWidth) * renderedSize;
      container.style.setProperty(variableName, `${nextSize}px`);
      fittedWidth = availableWidth;
    };

    const scheduleFit = () => {
      if (frame !== undefined) return;
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        fitText();
      });
    };

    fitText();

    const resizeObserver = new ResizeObserver(scheduleFit);
    resizeObserver.observe(container);

    document.fonts?.ready.then(() => {
      if (disposed) return;
      fontsReady = true;
      fittedWidth = 0;
      scheduleFit();
    });

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [containerRef, textRef, variableName]);
}
