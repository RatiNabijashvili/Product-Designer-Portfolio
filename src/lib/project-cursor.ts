type ProjectCard = { element: HTMLElement; label: string; activate: () => void; reset: () => void };

// The cursor is decorative: update its position without rerendering the cards.
export function createProjectCursor(cursor: HTMLDivElement) {
  const cards = new Map<HTMLElement, ProjectCard>();
  let active: ProjectCard | undefined;
  let frame: number | undefined;
  let disposed = false;
  let x = 0;
  let y = 0;
  let hasPointer = false;
  const hoverMedia = window.matchMedia('(min-width: 1201px) and (hover: hover) and (pointer: fine)');

  const hide = () => {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    frame = undefined;
    cursor.style.visibility = 'hidden';
    cursor.style.opacity = '0';
    const previous = active;
    active = undefined;
    if (previous) {
      delete previous.element.dataset.projectHover;
      previous.reset();
    }
  };

  const sync = () => {
    if (disposed || !hasPointer || !hoverMedia.matches || document.hidden) {
      hide();
      return;
    }
    // Scrolling moves cards beneath a stationary pointer. Hit-test the live
    // layout so the label stays on cards, switches cards, and clears off cards.
    const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('.project-hover-target');
    const card = element ? cards.get(element) : undefined;
    if (!card) {
      hide();
      return;
    }
    if (active !== card) {
      hide();
      active = card;
      card.element.dataset.projectHover = 'true';
      cursor.textContent = card.label;
      card.activate();
    }
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    cursor.style.visibility = 'visible';
    cursor.style.opacity = '1';
  };

  const scheduleSync = () => {
    if (disposed) return;
    if (frame !== undefined) return;
    frame = window.requestAnimationFrame(() => {
      frame = undefined;
      sync();
    });
  };

  const forgetPointer = () => { hasPointer = false; hide(); };
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    x = event.clientX;
    y = event.clientY;
    hasPointer = true;
    scheduleSync();
  };
  const onVisibility = () => { if (document.hidden) forgetPointer(); };
  const onPointerOut = (event: PointerEvent) => { if (!event.relatedTarget) forgetPointer(); };
  const onMediaChange = () => { if (!hoverMedia.matches) hide(); else scheduleSync(); };
  window.addEventListener('scroll', scheduleSync, { capture: true, passive: true });
  window.addEventListener('resize', scheduleSync);
  window.addEventListener('blur', forgetPointer);
  window.addEventListener('pointercancel', forgetPointer);
  document.addEventListener('pointermove', onPointerMove, { capture: true, passive: true });
  document.addEventListener('pointerover', onPointerMove, { capture: true, passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('pointerout', onPointerOut);
  hoverMedia.addEventListener('change', onMediaChange);

  return {
    register(element: HTMLElement, label: string, activate: () => void, reset: () => void) {
      if (disposed) return () => {};
      const card = { element, label, activate, reset };
      cards.set(element, card);
      if (hasPointer) scheduleSync();
      return () => {
        if (active === card) hide();
        if (cards.get(element) === card) cards.delete(element);
      };
    },
    dispose() {
      disposed = true;
      hide();
      cards.clear();
      window.removeEventListener('scroll', scheduleSync, true);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('blur', forgetPointer);
      window.removeEventListener('pointercancel', forgetPointer);
      document.removeEventListener('pointermove', onPointerMove, true);
      document.removeEventListener('pointerover', onPointerMove, true);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('pointerout', onPointerOut);
      hoverMedia.removeEventListener('change', onMediaChange);
    },
  };
}
