import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  inject,
  PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Book } from '../../model/book.type';

interface RingMetrics {
  rx: number;
  ry: number;
  rz: number;
  perspective: number;
  cardWidth: number;
  cardHeight: number;
  stageHeight: number;
}

export interface BookRingCardStyle {
  transform: string;
  opacity: number;
  zIndex: number;
  pointerEvents: 'auto' | 'none';
  width: string;
  height: string;
}

@Component({
  selector: 'app-book-ring-carousel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './book-ring-carousel.component.html',
  styleUrl: './book-ring-carousel.component.css',
})
export class BookRingCarouselComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() books: Book[] = [];
  @Input() autoRotateIntervalMs = 4500;

  @ViewChild('stageRef') stageRef?: ElementRef<HTMLElement>;

  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  activeIndex = 0;
  dragDeltaBooks = 0;
  isDragging = false;
  isHovered = false;
  isFocusedWithin = false;
  prefersReducedMotion = false;

  metrics: RingMetrics = {
    rx: 420,
    ry: 22,
    rz: 260,
    perspective: 1200,
    cardWidth: 200,
    cardHeight: 290,
    stageHeight: 370,
  };

  private pointerStartX = 0;
  private activePointerId: number | null = null;
  private didDragMove = false;
  private autoRotateTimer: ReturnType<typeof setInterval> | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private motionMediaQuery: MediaQueryList | null = null;
  private readonly onMotionChange = (event: MediaQueryListEvent): void => {
    this.prefersReducedMotion = event.matches;
    this.syncAutoRotate();
  };

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['books']) {
      if (this.books.length === 0) {
        this.activeIndex = 0;
      } else {
        this.activeIndex = ((this.activeIndex % this.books.length) + this.books.length) % this.books.length;
      }
      this.dragDeltaBooks = 0;
      this.syncAutoRotate();
    }

    if (changes['autoRotateIntervalMs']) {
      this.syncAutoRotate();
    }
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) {
      return;
    }

    if (typeof window.matchMedia === 'function') {
      this.motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.prefersReducedMotion = this.motionMediaQuery.matches;
      this.motionMediaQuery.addEventListener?.('change', this.onMotionChange);
    }

    const stageEl = this.stageRef?.nativeElement;
    if (stageEl) {
      this.updateMetrics(stageEl.clientWidth || window.innerWidth);
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver((entries) => {
          const width = entries[0]?.contentRect.width;
          if (width) {
            this.updateMetrics(width);
          }
        });
        this.resizeObserver.observe(stageEl);
      }
    }

    this.syncAutoRotate();
  }

  ngOnDestroy(): void {
    this.stopAutoRotate();
    this.resizeObserver?.disconnect();
    this.motionMediaQuery?.removeEventListener?.('change', this.onMotionChange);
  }

  get activeBook(): Book | undefined {
    if (this.books.length === 0) {
      return undefined;
    }
    return this.books[this.activeIndex];
  }

  next(): void {
    if (this.books.length <= 1) {
      return;
    }
    this.activeIndex = (this.activeIndex + 1) % this.books.length;
    this.restartAutoRotateIfNeeded();
  }

  prev(): void {
    if (this.books.length <= 1) {
      return;
    }
    this.activeIndex = (this.activeIndex - 1 + this.books.length) % this.books.length;
    this.restartAutoRotateIfNeeded();
  }

  selectBook(index: number): void {
    if (this.didDragMove || index < 0 || index >= this.books.length) {
      return;
    }
    this.activeIndex = index;
    this.restartAutoRotateIfNeeded();
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.prev();
    }
  }

  onMouseEnter(): void {
    this.isHovered = true;
    this.syncAutoRotate();
  }

  onMouseLeave(): void {
    this.isHovered = false;
    this.syncAutoRotate();
  }

  onFocusIn(): void {
    this.isFocusedWithin = true;
    this.syncAutoRotate();
  }

  onFocusOut(event: FocusEvent): void {
    const currentTarget = event.currentTarget as HTMLElement | null;
    const relatedTarget = event.relatedTarget as Node | null;
    if (currentTarget && relatedTarget && currentTarget.contains(relatedTarget)) {
      return;
    }
    this.isFocusedWithin = false;
    this.syncAutoRotate();
  }

  onPointerDown(event: PointerEvent): void {
    if (this.books.length <= 1) {
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    const target = event.currentTarget as HTMLElement | null;
    this.activePointerId = event.pointerId;
    this.pointerStartX = event.clientX;
    this.didDragMove = false;
    this.isDragging = true;
    this.dragDeltaBooks = 0;
    this.stopAutoRotate();

    target?.setPointerCapture?.(event.pointerId);
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.isDragging || event.pointerId !== this.activePointerId) {
      return;
    }

    const deltaX = event.clientX - this.pointerStartX;
    if (Math.abs(deltaX) > 6) {
      this.didDragMove = true;
    }

    const dragSensitivity = Math.max(120, this.metrics.cardWidth * 0.9);
    this.dragDeltaBooks = -deltaX / dragSensitivity;
  }

  onPointerUp(event: PointerEvent): void {
    if (!this.isDragging || event.pointerId !== this.activePointerId) {
      return;
    }

    const target = event.currentTarget as HTMLElement | null;
    target?.releasePointerCapture?.(event.pointerId);

    const n = this.books.length;
    if (n > 0 && this.didDragMove) {
      const snappedSteps = Math.round(this.dragDeltaBooks);
      this.activeIndex = (((this.activeIndex + snappedSteps) % n) + n) % n;
    }

    this.isDragging = false;
    this.activePointerId = null;
    this.dragDeltaBooks = 0;

    if (this.didDragMove) {
      setTimeout(() => {
        this.didDragMove = false;
      }, 0);
    }

    this.syncAutoRotate();
  }

  getCardStyle(index: number): BookRingCardStyle {
    const n = this.books.length;
    if (n === 0) {
      return {
        transform: 'none',
        opacity: 0,
        zIndex: 0,
        pointerEvents: 'none',
        width: `${this.metrics.cardWidth}px`,
        height: `${this.metrics.cardHeight}px`,
      };
    }

    const effectiveIndex = this.activeIndex + this.dragDeltaBooks;
    let diff = index - effectiveIndex;
    while (diff > n / 2) diff -= n;
    while (diff < -n / 2) diff += n;

    const angleRad = (diff / n) * Math.PI * 2;
    const angleDeg = (angleRad * 180) / Math.PI;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);

    const x = this.metrics.rx * sin;
    const z = this.metrics.rz * (cos - 1);
    const y = -this.metrics.ry * (1 - cos);
    const rotateY = -angleDeg * 0.52;

    const isFrontFocus = Math.abs(diff) < 0.25;
    const baseScale = 0.64 + 0.36 * ((cos + 1) / 2);
    const scale = isFrontFocus ? baseScale * 1.04 : baseScale;

    let opacity = 0;
    if (cos >= 0.05) {
      opacity = 0.42 + 0.58 * cos;
    } else if (cos > -0.35) {
      opacity = ((cos + 0.35) / 0.4) * 0.42;
    }

    const zIndex = Math.round((cos + 1) * 100);
    const pointerEvents: 'auto' | 'none' = opacity > 0.2 ? 'auto' : 'none';

    return {
      transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotateY.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
      opacity: Number(opacity.toFixed(3)),
      zIndex,
      pointerEvents,
      width: `${this.metrics.cardWidth}px`,
      height: `${this.metrics.cardHeight}px`,
    };
  }

  isActiveCard(index: number): boolean {
    return index === this.activeIndex && Math.abs(this.dragDeltaBooks) < 0.25;
  }

  trackByBookId(_index: number, book: Book): string {
    return book.id;
  }

  private updateMetrics(containerWidth: number): void {
    if (containerWidth < 640) {
      const cardWidth = Math.min(156, Math.max(128, Math.floor(containerWidth * 0.44)));
      const cardHeight = Math.round(cardWidth * 1.46);
      const rx = Math.max(82, Math.min(155, (containerWidth - cardWidth * 0.45) * 0.48));
      this.metrics = {
        rx,
        ry: 12,
        rz: 160,
        perspective: 850,
        cardWidth,
        cardHeight,
        stageHeight: Math.max(260, cardHeight + 68),
      };
    } else if (containerWidth < 1024) {
      this.metrics = {
        rx: Math.min(285, containerWidth * 0.35),
        ry: 18,
        rz: 205,
        perspective: 1000,
        cardWidth: 176,
        cardHeight: 256,
        stageHeight: 335,
      };
    } else {
      this.metrics = {
        rx: Math.min(440, containerWidth * 0.36),
        ry: 24,
        rz: 265,
        perspective: 1200,
        cardWidth: 204,
        cardHeight: 296,
        stageHeight: 380,
      };
    }
  }

  private syncAutoRotate(): void {
    const shouldPause =
      !this.isBrowser ||
      this.prefersReducedMotion ||
      this.isDragging ||
      this.isHovered ||
      this.isFocusedWithin ||
      this.books.length <= 1 ||
      this.autoRotateIntervalMs <= 0;

    if (shouldPause) {
      this.stopAutoRotate();
      return;
    }

    if (!this.autoRotateTimer) {
      this.autoRotateTimer = setInterval(() => {
        this.activeIndex = (this.activeIndex + 1) % this.books.length;
      }, this.autoRotateIntervalMs);
    }
  }

  private restartAutoRotateIfNeeded(): void {
    this.stopAutoRotate();
    this.syncAutoRotate();
  }

  private stopAutoRotate(): void {
    if (this.autoRotateTimer) {
      clearInterval(this.autoRotateTimer);
      this.autoRotateTimer = null;
    }
  }
}
