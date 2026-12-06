import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob, formatFileSize } from './download';

describe('formatFileSize', () => {
  it('undefined や NaN の場合は空文字を返す', () => {
    expect(formatFileSize(undefined)).toBe('');
    expect(formatFileSize(Number.NaN)).toBe('');
  });

  it('バイト数に応じて B / KB / MB / GB でフォーマットする', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1023)).toBe('1023 B');
    expect(formatFileSize(1024)).toBe('1.0 KB');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(1024 * 1024)).toBe('1.0 MB');
    expect(formatFileSize(1024 * 1024 * 1024)).toBe('1.0 GB');
  });
});

describe('downloadBlob', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('a 要素を生成してクリックし、遅延後に ObjectURL を破棄する', () => {
    vi.useFakeTimers();

    const click = vi.fn();
    const remove = vi.fn();
    const link = {
      href: '',
      download: '',
      rel: '',
      style: { display: '' },
      click,
      remove,
    };
    const appendChild = vi.fn();
    vi.stubGlobal('document', {
      createElement: vi.fn(() => link),
      body: { appendChild },
    });

    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test-url');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    const blob = new Blob(['hello'], { type: 'text/plain' });
    downloadBlob(blob, 'sample.txt');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(link.href).toBe('blob:test-url');
    expect(link.download).toBe('sample.txt');
    expect(link.rel).toBe('noopener noreferrer');
    expect(link.style.display).toBe('none');
    expect(appendChild).toHaveBeenCalledWith(link);
    expect(click).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
  });

  it('forceOctetStream: true の場合は MIME タイプを application/octet-stream に固定する', () => {
    vi.useFakeTimers();

    const link = {
      href: '',
      download: '',
      rel: '',
      style: { display: '' },
      click: vi.fn(),
      remove: vi.fn(),
    };
    vi.stubGlobal('document', {
      createElement: vi.fn(() => link),
      body: { appendChild: vi.fn() },
    });

    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:safe-url');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    const htmlBlob = new Blob(['<script>alert(1)</script>'], { type: 'text/html' });
    downloadBlob(htmlBlob, 'evil.html', { forceOctetStream: true, revokeDelayMs: 500 });

    const passedBlob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(passedBlob.type).toBe('application/octet-stream');

    vi.advanceTimersByTime(500);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:safe-url');
  });
});
