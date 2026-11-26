'use client';

import { useEffect, useRef, type RefObject } from 'react';

// Keep decoding and compositing work limited to videos the visitor can see.
export function useVideoPlayback(ref: RefObject<HTMLVideoElement | null>, enabled = true, warmNearViewport = false) {
  const playbackAllowed = useRef(false);
  const enabledRef = useRef(enabled);
  const syncRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    enabledRef.current = enabled;
    syncRef.current?.();
  }, [enabled]);

  useEffect(() => {
    const video = ref.current;
    if (!warmNearViewport || !video || !window.matchMedia('(min-width: 1201px) and (hover: hover) and (pointer: fine)').matches) return;

    let stopped = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (stopped || !entry.isIntersecting) return;
      stopped = true;
      observer.disconnect();
      video.preload = 'auto';
      // Don't reload an existing or pending playback request.
      if (video.networkState === 0) video.load();
    }, { rootMargin: '400px 0px' });
    observer.observe(video);
    return () => { stopped = true; observer.disconnect(); };
  }, [ref, warmNearViewport]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    let disposed = false;
    let inView = false;
    const shouldPlay = () => !disposed && enabledRef.current && inView && !document.hidden;
    const syncPlayback = () => {
      playbackAllowed.current = shouldPlay();
      if (!playbackAllowed.current) {
        video.pause();
        return;
      }
      void video.play().then(() => {
        // A pending play can finish after scrolling away or unmounting.
        if (!playbackAllowed.current) video.pause();
      }).catch(() => {
        // Autoplay can be denied, including in Safari's power-saving modes.
      });
    };
    syncRef.current = syncPlayback;

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(video);
    document.addEventListener('visibilitychange', syncPlayback);

    return () => {
      disposed = true;
      syncRef.current = null;
      playbackAllowed.current = false;
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      video.pause();
    };
  }, [ref]);
}
