import { describe, expect, it, vi } from 'vitest';
import {
  buildSignatureFileName,
  denormalizePoint,
  drawStroke,
  formatByteSize,
  renderStrokesToContext,
  type SignatureStroke,
  toNormalizedPoint,
} from './signature-stroke';

const createMockContext = () => {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    stroke: vi.fn(),
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
  } as unknown as CanvasRenderingContext2D;
};

describe('signature-stroke', () => {
  it('座標の正規化と逆変換を境界内で正確に行える', () => {
    expect(toNormalizedPoint(100, 50, 400, 200)).toEqual({ nx: 0.25, ny: 0.25 });
    expect(toNormalizedPoint(-20, 999, 400, 200)).toEqual({ nx: 0, ny: 1 });
    expect(toNormalizedPoint(10, 10, 0, 200)).toEqual({ nx: 0, ny: 0 });
    expect(denormalizePoint({ nx: 0.5, ny: 0.25 }, 800, 400)).toEqual({ x: 400, y: 100 });
  });

  it('1点ストロークは円（ドット）として描画する', () => {
    const ctx = createMockContext();
    const stroke: SignatureStroke = {
      points: [{ nx: 0.5, ny: 0.5 }],
      color: '#111827',
      width: 4,
    };
    drawStroke(ctx, stroke, 400, 220);
    expect(ctx.arc).toHaveBeenCalledWith(200, 110, 2, 0, Math.PI * 2);
    expect(ctx.fill).toHaveBeenCalledTimes(1);
  });

  it('3点以上のストロークは二次ベジェ曲線補間で描画する', () => {
    const ctx = createMockContext();
    const stroke: SignatureStroke = {
      points: [
        { nx: 0.1, ny: 0.2 },
        { nx: 0.3, ny: 0.4 },
        { nx: 0.5, ny: 0.6 },
        { nx: 0.8, ny: 0.7 },
      ],
      color: '#1d4ed8',
      width: 3,
    };
    drawStroke(ctx, stroke, 500, 220);
    expect(ctx.moveTo).toHaveBeenCalledTimes(1);
    expect(ctx.quadraticCurveTo).toHaveBeenCalledTimes(2);
    expect(ctx.lineTo).toHaveBeenCalledTimes(1);
    expect(ctx.stroke).toHaveBeenCalledTimes(1);
  });

  it('白背景または forceOpaqueBackground 指定時に背景を白で塗りつぶす', () => {
    const ctxWhite = createMockContext();
    renderStrokesToContext(ctxWhite, [], 300, 150, { backgroundMode: 'white' });
    expect(ctxWhite.clearRect).toHaveBeenCalledWith(0, 0, 300, 150);
    expect(ctxWhite.fillRect).toHaveBeenCalledWith(0, 0, 300, 150);

    const ctxTransparent = createMockContext();
    renderStrokesToContext(ctxTransparent, [], 300, 150, { backgroundMode: 'transparent' });
    expect(ctxTransparent.fillRect).not.toHaveBeenCalled();

    const ctxForced = createMockContext();
    renderStrokesToContext(ctxForced, [], 300, 150, {
      backgroundMode: 'transparent',
      forceOpaqueBackground: true,
    });
    expect(ctxForced.fillRect).toHaveBeenCalledWith(0, 0, 300, 150);
  });

  it('ファイル名接頭辞を安全にサニタイズし日時付きファイル名を生成する', () => {
    const fixedDate = new Date(2026, 11, 4, 9, 5, 3);
    expect(buildSignatureFileName('customer/sign:1', 'webp', fixedDate)).toBe(
      'customer_sign_1_20261204_090503.webp'
    );
    expect(buildSignatureFileName('   ', 'PNG', fixedDate)).toBe('signature_20261204_090503.png');
    expect(buildSignatureFileName('..', 'png', fixedDate)).toBe('signature_20261204_090503.png');
    expect(buildSignatureFileName('../hidden', 'avif', fixedDate)).toBe(
      'hidden_20261204_090503.avif'
    );
    const longName = buildSignatureFileName('a'.repeat(120), 'png', fixedDate);
    expect(longName).toBe(`${'a'.repeat(64)}_20261204_090503.png`);
  });

  it('バイト数を読みやすくフォーマットする', () => {
    expect(formatByteSize(512)).toBe('512 B');
    expect(formatByteSize(2048)).toBe('2.0 KB');
    expect(formatByteSize(1.5 * 1024 * 1024)).toBe('1.50 MB');
    expect(formatByteSize(-1)).toBe('0 B');
  });
});
