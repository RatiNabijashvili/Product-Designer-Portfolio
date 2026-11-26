'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ProjectImage as Image } from '@/components/shared/project-image';
import Link from 'next/link';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { whenProjectLayoutReady } from '@/lib/project-layout-ready';

import { projects } from '@/lib/projects-data';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useVideoPlayback } from '@/hooks/use-video-playback';
import { useProjectCursor } from '@/hooks/use-project-cursor';

gsap.registerPlugin(ScrollTrigger);

export function WorkSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLHeadingElement>(null);
  const cursor = useProjectCursor();

  useLayoutEffect(() => {
    // A guard to ensure all refs are mounted
    if (!sectionRef.current || !headerRef.current) {
      return;
    }

    return whenProjectLayoutReady(() => {
      const ctx = gsap.context((context) => {
        // Animate the header
        gsap.fromTo(
          headerRef.current,
          { opacity: 0, y: 64 },
          {
            opacity: 1,
            y: 0,
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 70%',
              end: 'top 40%',
              scrub: 1, // Makes the animation smooth and linked to scroll
              once: true, // Run the animation only once
            },
          }
        );

        // Set initial state for project items
        const projectItems = Array.from(sectionRef.current!.querySelectorAll<HTMLElement>('.project-item'));
        gsap.set(projectItems, { opacity: 0, y: 64 });

        // Batch animate project items. Each item will be its own trigger.
        ScrollTrigger.batch(projectItems, {
          start: 'top 85%', // Start when the top of an item is 85% from the top of the viewport
          onEnter: (batch) => context.add(() => {
            gsap.to(batch, {
              opacity: 1,
              y: 0,
              duration: 1.4,
              ease: 'power2.out',
              stagger: 0.2,
            });
          }),
          once: true, // Run the animation only once for each batch
        });
      }, sectionRef);

      return () => ctx.revert();
    });
  }, []);

  return (
    <section ref={sectionRef} className="mt-[72px] px-4 md:mt-40 md:px-8">
      <header ref={headerRef} data-work-reveal className="mb-12">
        <h2 className="text-base font-bold uppercase leading-none text-[#919191] md:text-xl">
          01 / WORK
        </h2>
      </header>
      <div className="flex flex-col">
        {projects.map((project) => {
          const projectImage = PlaceHolderImages.find(
            (p) => p.id === project.imageId
          );

          return (
            <ProjectItem
              key={project.id}
              project={project}
              projectImage={projectImage}
              cursor={cursor}
            />
          );
        })}
      </div>
      <div
        ref={cursor.cursorRef}
        aria-hidden="true"
        className="pointer-events-none invisible fixed left-0 top-0 z-[9999] rounded-full bg-[#181818] px-6 py-3 text-base font-bold capitalize leading-[120%] text-[#FCFAFA] opacity-0 shadow-lg will-change-transform"
      />
    </section>
  );
}

function ProjectItem({
  project,
  projectImage,
  cursor,
}: {
  project: (typeof projects)[number];
  projectImage: (typeof PlaceHolderImages)[number] | undefined;
  cursor: ReturnType<typeof useProjectCursor>;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  useVideoPlayback(videoRef, isHovered, true);

  useEffect(() => {
    const card = cardRef.current;
    if (!card || project.inDevelopment) return;
    return cursor.registerCard(card, project.actionLabel ?? 'View Project', () => {
      setIsHovered(true);
    }, () => {
      setIsHovered(false);
      setIsPreviewPlaying(false);
      videoRef.current?.pause();
    });
  }, [cursor, project.actionLabel, project.inDevelopment]);

  return (
    <div
      ref={cardRef}
      data-work-reveal
      className="project-item project-hover-target tablet-project-item relative grid grid-cols-1 items-center gap-6 border-t border-[#DCDCDC] py-8 lg:grid-cols-2 lg:gap-12"
    >
      {!project.inDevelopment && (
        <Link
          href={`/projects/${project.id}`}
          className="absolute inset-0 z-10 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#030C0C] focus-visible:ring-offset-4"
          aria-label={`View ${project.name} project`}
        >
          <span className="sr-only">View {project.name} project</span>
        </Link>
      )}
              {/* Left Column */}
              <div
                className={cn(
                  'tablet-project-content flex flex-col justify-center space-y-8 transition-transform duration-500 ease-out lg:space-y-10',
                  isHovered ? 'translate-x-4' : 'translate-x-0'
                )}
              >
                <div className="flex flex-wrap gap-2 sm:gap-3">
                  {project.tags.map((tag) => (
                    <div
                      key={tag}
                      className={cn(
                        'flex h-10 w-fit shrink-0 items-center justify-center rounded-full border border-[#706F6F] px-3'
                      )}
                    >
                      <span className="text-sm font-bold text-[#706F6F] capitalize leading-[120%]">
                        {tag}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 lg:max-w-[720px]">
                  <h3 className="text-2xl font-bold uppercase text-[#030C0C] min-[1201px]:text-3xl">
                    {project.name}
                  </h3>
                  <p className="text-base font-medium leading-[150%] text-[#919191] min-[1201px]:text-xl">
                    {project.description}
                  </p>
                </div>

                <div>
                  {project.inDevelopment ? (
                    <div className="flex items-center gap-4">
                      <Button
                        variant="secondary"
                        disabled
                        className="bg-[#E4E4E4] text-[#030C0C] font-bold text-base leading-[120%] capitalize rounded-full h-12 px-6 hover:bg-[#E4E4E4] disabled:opacity-100"
                      >
                        In Development
                      </Button>
                      <div className="flex items-center justify-center w-12 h-12 rounded-full bg-[#E4E4E4]">
                        <img src="/block.svg" alt="Locked" className="w-6 h-6" />
                      </div>
                    </div>
                  ) : (
                    <Button
                      aria-hidden="true"
                      tabIndex={-1}
                      className="pointer-events-none h-12 w-full rounded-full bg-[#181818] px-6 text-base font-bold capitalize leading-[120%] text-[#FCFAFA] min-[1201px]:hidden"
                    >
                      {project.actionLabel ?? 'View Project'}
                    </Button>
                  )}
                </div>
              </div>

              {/* Right Column */}
              <div
                className={cn(
                  'tablet-project-media order-first flex items-center justify-center transition-transform duration-500 ease-out lg:order-none',
                  isHovered ? '-translate-x-4' : 'translate-x-0'
                )}
              >
                {projectImage && (
                  <ProjectMedia
                    videoRef={videoRef}
                    imageUrl={projectImage.imageUrl}
                    projectName={project.name}
                    projectId={project.id}
                    imageHint={projectImage.imageHint}
                    isHovered={isHovered && isPreviewPlaying}
                    onPlaybackChange={setIsPreviewPlaying}
                  />
                )}
              </div>

    </div>
  );
}

function ProjectMedia({
  videoRef,
  imageUrl,
  projectName,
  projectId,
  imageHint,
  isHovered,
  onPlaybackChange,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  imageUrl: string;
  projectName: string;
  projectId: string;
  imageHint: string;
  isHovered: boolean;
  onPlaybackChange: (playing: boolean) => void;
}) {
  const videoSource = projectId === 'noxtton-wallet'
    ? '/Projects/Noxtton-Wallet/Noxxton-Video.webm'
    : projectId === 'hapttic'
      ? '/Projects/Happtic/Happtic-video.webm'
      : projectId === 'white-square' ? '/Projects/White-Square/WhiteSquare-Video.webm' : undefined;

  return (
    <div className="group relative aspect-[680/382] w-full overflow-hidden rounded-lg">
      {/* Image */}
      <Image
        src={imageUrl}
        alt={projectName}
        fill
        unoptimized
        className={cn(
          "object-cover transition-opacity duration-300",
          isHovered && videoSource ? "opacity-0" : "opacity-100"
        )}
        data-ai-hint={imageHint}
      />

      {/* Video */}
      {videoSource && (<video
        ref={videoRef}
        className={cn(
          "absolute inset-0 w-full h-full object-cover transition-opacity duration-300",
          isHovered ? "opacity-100" : "opacity-0"
        )}
        loop
        muted
        playsInline
        preload="none"
        onPlaying={() => onPlaybackChange(true)}
        onPause={() => onPlaybackChange(false)}
      >
        <source src={videoSource} type="video/webm" />
      </video>)}

    </div>
  );
}
