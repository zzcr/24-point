/**
 * 可见性门控：canvas 离屏或页面切后台时停绘，回来再恢复。
 * 审计 P3：三模块 canvas 常驻 rAF 无离屏暂停，宇宙暂停仍全帧重绘。
 */
export interface VisibilityGateEnv {
  document: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;
  IntersectionObserverCtor: typeof IntersectionObserver | undefined;
}

function defaultEnv(): VisibilityGateEnv {
  return {
    document,
    IntersectionObserverCtor:
      typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : undefined,
  };
}

export class VisibilityGate {
  private intersecting = true;
  private observer: IntersectionObserver | null = null;
  private destroyed = false;

  constructor(
    element: Element,
    private onActiveChange: (active: boolean) => void,
    private env: VisibilityGateEnv = defaultEnv(),
  ) {
    this.env.document.addEventListener('visibilitychange', this.handleVisibility);
    if (this.env.IntersectionObserverCtor) {
      this.observer = new this.env.IntersectionObserverCtor(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          const next = entry.isIntersecting;
          if (next !== this.intersecting) {
            this.intersecting = next;
            this.emit();
          }
        },
        { threshold: 0.01 },
      );
      this.observer.observe(element);
    }
  }

  get active(): boolean {
    return this.intersecting && !this.env.document.hidden;
  }

  destroy(): void {
    this.destroyed = true;
    this.env.document.removeEventListener('visibilitychange', this.handleVisibility);
    this.observer?.disconnect();
    this.observer = null;
  }

  private handleVisibility = (): void => {
    this.emit();
  };

  private emit(): void {
    if (!this.destroyed) this.onActiveChange(this.active);
  }
}
