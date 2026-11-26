'use client';

import { useRef, type ComponentProps } from 'react';
import { useVideoPlayback } from '@/hooks/use-video-playback';

export function ViewportVideo(props: Omit<ComponentProps<'video'>, 'autoPlay'>) {
  const ref = useRef<HTMLVideoElement>(null);
  useVideoPlayback(ref);

  return <video preload="metadata" {...props} ref={ref} />;
}
