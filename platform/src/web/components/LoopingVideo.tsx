import { useEffect, useRef } from 'react';

/**
 * A muted, looping sample clip for galleries. It plays only while mostly on screen
 * (or hovered, when the visitor prefers reduced motion) so a grid of samples does
 * not decode every clip at once, and it shows its poster until then.
 */
export function LoopingVideo({
  src,
  poster,
  className,
  ratio,
}: {
  src: string;
  poster?: string | null;
  className?: string;
  /** "w:h"; reserves the frame before the poster loads so grids do not jump. */
  ratio?: string;
}) {
  const [w, h] = (ratio ?? '').split(':').map(Number);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let visible = false;
    let hovered = false;
    const sync = () => {
      if ((visible && !reduced) || hovered) {
        // Autoplay can be refused (power saving, data saver); the poster stays then.
        element.play()?.catch(() => undefined);
      } else element.pause();
    };
    const host = element.closest('button, a, article') ?? element;
    const enter = () => {
      hovered = true;
      sync();
    };
    const leave = () => {
      hovered = false;
      sync();
    };
    host.addEventListener('pointerenter', enter);
    host.addEventListener('pointerleave', leave);
    host.addEventListener('focusin', enter);
    host.addEventListener('focusout', leave);
    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(
        ([entry]) => {
          visible = !!entry && entry.intersectionRatio >= 0.5;
          sync();
        },
        { threshold: [0, 0.5, 1] },
      );
      observer.observe(element);
    }
    return () => {
      observer?.disconnect();
      host.removeEventListener('pointerenter', enter);
      host.removeEventListener('pointerleave', leave);
      host.removeEventListener('focusin', enter);
      host.removeEventListener('focusout', leave);
      element.pause();
    };
  }, [src]);
  return (
    <video
      ref={video}
      className={className}
      style={w && h ? { aspectRatio: `${w} / ${h}` } : undefined}
      src={src}
      poster={poster ?? undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      disablePictureInPicture
    />
  );
}
