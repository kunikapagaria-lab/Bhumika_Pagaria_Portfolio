import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';

export interface IllustrationSlideItem {
  type: 'image' | 'video';
  url: string;
  alt?: string;
  title: string;
  subtitle?: string;
  description?: string;
}

interface IllustrationSliderModalProps {
  items: IllustrationSlideItem[];
  initialIndex: number | null;
  onClose: () => void;
}

export const IllustrationSliderModal: React.FC<IllustrationSliderModalProps> = ({
  items,
  initialIndex,
  onClose,
}) => {
  const isOpen = initialIndex !== null && items.length > 0;
  const [activeIndex, setActiveIndex] = useState(initialIndex ?? 0);
  const [direction, setDirection] = useState(0);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  useEffect(() => {
    if (initialIndex !== null) {
      setActiveIndex(initialIndex);
      setDirection(0);
    }
  }, [initialIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const update = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [isOpen]);

  const goPrev = () => {
    if (items.length <= 1) return;
    setDirection(-1);
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const goNext = () => {
    if (items.length <= 1) return;
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % items.length);
  };

  const goTo = (targetIndex: number, offset: number) => {
    if (targetIndex === activeIndex) return;
    setDirection(offset > 0 ? 1 : -1);
    setActiveIndex(targetIndex);
  };

  useEffect(() => {
    if (!isOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, items.length]);

  if (!isOpen) return null;

  const total = items.length;
  const safeActive = ((activeIndex % total) + total) % total;
  const activeItem = items[safeActive];

  // Let the active artwork dominate the viewport while keeping room at the bottom for the
  // title, and push the two side cards to the outer edges so they only peek in.
  const isMobile = viewport.width < 640;
  const cardSize = isMobile
    ? Math.min(viewport.width * 0.84, viewport.height * 0.74, 420)
    : Math.max(340, Math.min(viewport.width * 0.72, viewport.height * 0.85, 920));
  const sideScale = 0.68;
  const sideVisualWidth = cardSize * sideScale;
  const peekWidth = isMobile
    ? 28
    : Math.min(sideVisualWidth * 0.30, viewport.width * 0.12);
  const minStep = cardSize / 2 + (isMobile ? 14 : 36) + sideVisualWidth / 2;
  const edgeStep = viewport.width / 2 - peekWidth + sideVisualWidth / 2;
  const step = Math.max(minStep, edgeStep);

  // Show only the active card and up to 2 side cards (left & right). Use circular slots when
  // total >= 4 so wrap-around animations never jump across the center card.
  const visibleSlots: { itemIndex: number; offset: number }[] =
    total >= 4
      ? [-1, 0, 1].map((offset) => ({
          itemIndex: (safeActive + offset + total) % total,
          offset,
        }))
      : items.map((_, itemIndex) => ({
          itemIndex,
          offset: itemIndex - safeActive,
        }));

  const handlePanEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -45 || info.velocity.x < -300) {
      goNext();
    } else if (info.offset.x > 45 || info.velocity.x > 300) {
      goPrev();
    }
  };

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-[100] bg-white/80 backdrop-blur-md text-black flex flex-col items-center justify-center overflow-hidden select-none overscroll-contain px-4 py-3 sm:py-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      {/* Close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close illustration viewer"
        className="fixed top-6 right-6 z-40 p-2.5 rounded-full border-2 border-black bg-white text-black hover:bg-black hover:text-white transition-colors cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Left & Right Arrow Controls */}
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Previous illustration"
            className="fixed left-4 sm:left-8 top-1/2 -translate-y-1/2 z-40 w-11 h-11 rounded-full border-2 border-black bg-white text-black hover:bg-black hover:text-white transition-colors cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Next illustration"
            className="fixed right-4 sm:right-8 top-1/2 -translate-y-1/2 z-40 w-11 h-11 rounded-full border-2 border-black bg-white text-black hover:bg-black hover:text-white transition-colors cursor-pointer shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      {/* Sliding Card Stage */}
      <motion.div
        className="relative z-20 w-full flex items-center justify-center touch-pan-y"
        style={{ height: cardSize }}
        onPanEnd={handlePanEnd}
        onClick={(e) => e.stopPropagation()}
      >
        <AnimatePresence initial={false} custom={direction}>
          {visibleSlots.map(({ itemIndex, offset }) => {
            const item = items[itemIndex];
            const isCenter = offset === 0;
            const scale = isCenter ? 1 : sideScale;
            const opacity = isCenter ? 1 : 0.45;
            const zIndex = isCenter ? 30 : 20;

            return (
              <motion.div
                key={itemIndex}
                custom={direction}
                initial={
                  total >= 4
                    ? {
                        x: (offset + (direction >= 0 ? 1 : -1)) * step,
                        scale: 0.62,
                        opacity: 0,
                      }
                    : false
                }
                animate={{
                  x: offset * step,
                  scale,
                  opacity,
                }}
                exit={{
                  x: (direction >= 0 ? -2 : 2) * step,
                  scale: 0.62,
                  opacity: 0,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 280,
                  damping: 30,
                }}
                style={{
                  width: cardSize,
                  height: cardSize,
                  zIndex,
                }}
                onClick={() => {
                  if (!isCenter) goTo(itemIndex, offset);
                }}
                className={`absolute flex items-center justify-center ${
                  isCenter ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer hover:opacity-85'
                }`}
              >
                <div
                  style={{ width: cardSize, height: cardSize }}
                  className={`relative rounded-3xl border-2 overflow-hidden bg-black flex items-center justify-center ${
                    isCenter
                      ? 'border-black shadow-2xl'
                      : 'border-black/40 shadow-lg'
                  }`}
                >
                  {item.type === 'video' ? (
                    <iframe
                      src={item.url}
                      title={item.title}
                      className={`block w-full h-full border-0 ${isCenter ? '' : 'pointer-events-none'}`}
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <img
                      src={item.url}
                      alt={item.alt || item.title}
                      draggable={false}
                      className={`block w-full h-full pointer-events-none ${
                        isCenter ? 'object-contain' : 'object-cover'
                      }`}
                    />
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </motion.div>

      {/* Title Space on the Bottom */}
      <div
        className="relative z-30 mt-3 sm:mt-4 text-center px-6 max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <AnimatePresence mode="wait">
          <motion.h2
            key={safeActive}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="font-display text-xl sm:text-3xl font-black tracking-tight text-black"
          >
            {activeItem.title}
          </motion.h2>
        </AnimatePresence>
      </div>
    </div>
  );
};
