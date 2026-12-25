import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, toastInfoMock } = vi.hoisted(() => ({
  handlers: [] as Array<(event: unknown) => Promise<unknown>>,
  toastInfoMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return {
    ...actual,
    KintoneEventManager: class {
      add(_events: string[], handler: (event: unknown) => Promise<unknown>) {
        handlers.push(handler);
      }
    },
  };
});

vi.mock('@repo/ui/web-components', () => ({
  toast: { info: toastInfoMock },
}));

describe('version-migration desktop/event', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-25T10:00:00.000Z'));
    toastInfoMock.mockReset();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('初回表示後、24時間以内は抑制し、24時間経過後に再表示する', async () => {
    handlers.length = 0;
    vi.resetModules();
    await import('./event');
    const handler = handlers[0];
    if (!handler) throw new Error('event handler was not registered');

    const event = { type: 'app.record.index.show' };
    await handler(event);
    expect(toastInfoMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(23 * 60 * 60 * 1000);
    await handler(event);
    expect(toastInfoMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2 * 60 * 60 * 1000);
    await handler(event);
    expect(toastInfoMock).toHaveBeenCalledTimes(2);
  });
});
