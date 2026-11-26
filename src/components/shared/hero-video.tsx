'use client';

import { cn } from '@/lib/utils';
import { ViewportVideo } from '@/components/shared/viewport-video';

export function HeroVideo() {
  return (
    <div
      className={cn(
        'relative w-full h-full rounded-xl overflow-hidden shadow-lg'
      )}
    >
      <ViewportVideo
        className="w-full h-full object-cover"
        loop
        muted
        playsInline
      >
        <source src="/Home-Video.webm" type="video/webm" />
        Your browser does not support the video tag.
      </ViewportVideo>
    </div>
  );
}
