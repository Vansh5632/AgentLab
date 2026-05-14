import '@testing-library/jest-dom/vitest';

class ResizeObserverMock {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

Object.defineProperty(globalThis, 'ResizeObserver', {
  writable: true,
  configurable: true,
  value: ResizeObserverMock,
});

Object.defineProperty(globalThis, 'DOMMatrixReadOnly', {
  writable: true,
  configurable: true,
  value:
    globalThis.DOMMatrixReadOnly ??
    class DOMMatrixReadOnlyMock {
      m22 = 1;
    },
});
