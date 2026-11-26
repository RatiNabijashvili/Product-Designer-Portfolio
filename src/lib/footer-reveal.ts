// Observe an unanimated marker at the footer's bottom. Unlike a cached maximum
// scroll offset, this follows font sizing, loader unlock and pin-spacer changes.
export function whenFooterBottomVisible(marker: HTMLElement, reveal: () => void) {
  let stopped = false;
  const observer = new IntersectionObserver((entries) => {
    if (stopped || !entries.some(entry => entry.isIntersecting)) return;
    stopped = true;
    observer.disconnect();
    reveal();
  }, {
    // Preserve the previous desktop reveal's one-pixel rounding tolerance.
    rootMargin: '0px 0px 1px 0px',
    threshold: 0,
  });
  observer.observe(marker);

  return () => {
    stopped = true;
    observer.disconnect();
  };
}
