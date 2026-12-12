import { describe, expect, it, vi } from 'vitest';
import { VisibilityGate, type VisibilityGateEnv } from '../infrastructure/canvas/visibilityGate';

function fakeEnv() {
  const listeners = new Map<string, () => void>();
  const doc = {
    hidden: false,
    addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
  };
  let ioCallback: ((entries: { isIntersecting: boolean }[]) => void) | null = null;
  class FakeIO {
    constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
      ioCallback = cb;
    }
    observe() {}
    disconnect() {}
  }
  const env = {
    document: doc,
    IntersectionObserverCtor: FakeIO,
  } as unknown as VisibilityGateEnv;
  return {
    env,
    doc,
    fireVisibility: () => listeners.get('visibilitychange')?.(),
    setIntersecting: (v: boolean) => ioCallback?.([{ isIntersecting: v }]),
  };
}

describe('VisibilityGate', () => {
  it('is active when visible and intersecting', () => {
    const { env } = fakeEnv();
    const gate = new VisibilityGate({} as Element, vi.fn(), env);
    expect(gate.active).toBe(true);
    gate.destroy();
  });

  it('deactivates offscreen and reactivates on return', () => {
    const { env, setIntersecting } = fakeEnv();
    const onChange = vi.fn();
    const gate = new VisibilityGate({} as Element, onChange, env);
    setIntersecting(false);
    expect(gate.active).toBe(false);
    expect(onChange).toHaveBeenLastCalledWith(false);
    setIntersecting(true);
    expect(gate.active).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith(true);
    gate.destroy();
  });

  it('deactivates when the page is hidden even if intersecting', () => {
    const { env, doc, fireVisibility } = fakeEnv();
    const onChange = vi.fn();
    const gate = new VisibilityGate({} as Element, onChange, env);
    doc.hidden = true;
    fireVisibility();
    expect(gate.active).toBe(false);
    expect(onChange).toHaveBeenLastCalledWith(false);
    doc.hidden = false;
    fireVisibility();
    expect(gate.active).toBe(true);
    gate.destroy();
  });

  it('stops emitting after destroy', () => {
    const { env, doc, fireVisibility } = fakeEnv();
    const onChange = vi.fn();
    const gate = new VisibilityGate({} as Element, onChange, env);
    gate.destroy();
    doc.hidden = true;
    fireVisibility();
    expect(onChange).not.toHaveBeenCalled();
  });
});
