import { store } from '@repo/jotai';
import { useAtomValue } from 'jotai';
import { type FC, type PointerEventHandler, useCallback, useRef } from 'react';
import {
  drawStroke,
  renderStrokesToContext,
  type SignatureStroke,
  toNormalizedPoint,
} from '@/lib/signature-stroke';
import type { BackgroundMode } from '@/schema/image';
import { INITIAL_PAD_DRAW_STATE, padStatesAtom } from '../state';

export type CanvasSize = {
  width: number;
  height: number;
};

type SignatureCanvasProps = {
  conditionId: string;
  penColor: string;
  penWidth: number;
  backgroundMode: BackgroundMode;
  placeholderText: string;
  height?: number;
  aspectRatio?: number;
  maxHeightCss?: string;
  ariaLabel: string;
  onStrokeComplete: (stroke: SignatureStroke) => void;
  onSizeChange?: (size: CanvasSize) => void;
};

const SignatureCanvas: FC<SignatureCanvasProps> = ({
  conditionId,
  penColor,
  penWidth,
  backgroundMode,
  placeholderText,
  height,
  aspectRatio,
  maxHeightCss,
  ariaLabel,
  onStrokeComplete,
  onSizeChange,
}) => {
  const padStates = useAtomValue(padStatesAtom);
  const strokes = padStates[conditionId]?.strokes ?? INITIAL_PAD_DRAW_STATE.strokes;

  const activePointerIdRef = useRef<number | null>(null);
  const activeStrokeRef = useRef<SignatureStroke | null>(null);
  const onSizeChangeRef = useRef(onSizeChange);

  const paintCanvas = useCallback(
    (canvas: HTMLCanvasElement | null, notifySize: boolean) => {
      if (!canvas) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const cssWidth = Math.max(1, Math.round(rect.width));
      const cssHeight = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const bufferWidth = Math.max(1, Math.round(cssWidth * dpr));
      const bufferHeight = Math.max(1, Math.round(cssHeight * dpr));

      if (canvas.width !== bufferWidth || canvas.height !== bufferHeight) {
        canvas.width = bufferWidth;
        canvas.height = bufferHeight;
      }

      if (notifySize) {
        onSizeChangeRef.current?.({ width: cssWidth, height: cssHeight });
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      const latestStrokes =
        store.get(padStatesAtom)[conditionId]?.strokes ?? INITIAL_PAD_DRAW_STATE.strokes;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderStrokesToContext(ctx, latestStrokes, cssWidth, cssHeight, {
        backgroundMode,
      });

      if (activeStrokeRef.current) {
        drawStroke(ctx, activeStrokeRef.current, cssWidth, cssHeight);
      }
    },
    [conditionId, backgroundMode]
  );

  // React 19 ref cleanup callback: ResizeObserver と Jotai ストア購読を useEffect・レンダー副作用なしで管理
  const canvasRefCallback = useCallback(
    (node: HTMLCanvasElement | null) => {
      onSizeChangeRef.current = onSizeChange;
      if (!node) {
        return;
      }

      paintCanvas(node, true);

      const unsubStore = store.sub(padStatesAtom, () => {
        paintCanvas(node, false);
      });

      let observer: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => {
          paintCanvas(node, true);
        });
        observer.observe(node);
      }

      return () => {
        unsubStore();
        observer?.disconnect();
      };
    },
    [paintCanvas, onSizeChange]
  );

  const pushPointerPoint = (
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number,
    stroke: SignatureStroke
  ) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const normalized = toNormalizedPoint(
      clientX - rect.left,
      clientY - rect.top,
      rect.width,
      rect.height
    );
    const last = stroke.points[stroke.points.length - 1];
    if (
      last &&
      Math.hypot((normalized.nx - last.nx) * rect.width, (normalized.ny - last.ny) * rect.height) <
        0.5
    ) {
      return;
    }
    stroke.points.push(normalized);
  };

  const resetActivePointer = (canvas: HTMLCanvasElement, pointerId: number) => {
    activePointerIdRef.current = null;
    activeStrokeRef.current = null;
    try {
      if (canvas.hasPointerCapture(pointerId)) {
        canvas.releasePointerCapture(pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handlePointerDown: PointerEventHandler<HTMLCanvasElement> = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    if (activePointerIdRef.current !== null) {
      return;
    }

    const canvas = event.currentTarget;
    activePointerIdRef.current = event.pointerId;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // ignore if capture is unavailable
    }

    const stroke: SignatureStroke = {
      points: [],
      color: penColor,
      width: penWidth,
    };
    pushPointerPoint(canvas, event.clientX, event.clientY, stroke);
    activeStrokeRef.current = stroke;
    paintCanvas(canvas, false);
  };

  const handlePointerMove: PointerEventHandler<HTMLCanvasElement> = (event) => {
    if (activePointerIdRef.current !== event.pointerId || !activeStrokeRef.current) {
      return;
    }
    const canvas = event.currentTarget;
    const stroke = activeStrokeRef.current;

    const coalesced =
      typeof event.nativeEvent.getCoalescedEvents === 'function'
        ? event.nativeEvent.getCoalescedEvents()
        : null;

    if (coalesced && coalesced.length > 0) {
      for (const sample of coalesced) {
        pushPointerPoint(canvas, sample.clientX, sample.clientY, stroke);
      }
    } else {
      pushPointerPoint(canvas, event.clientX, event.clientY, stroke);
    }

    paintCanvas(canvas, false);
  };

  const handlePointerUp: PointerEventHandler<HTMLCanvasElement> = (event) => {
    if (activePointerIdRef.current !== event.pointerId) {
      return;
    }
    const canvas = event.currentTarget;
    const finished = activeStrokeRef.current;
    resetActivePointer(canvas, event.pointerId);

    if (finished && finished.points.length > 0) {
      onStrokeComplete(finished);
    } else {
      paintCanvas(canvas, false);
    }
  };

  // パームリジェクションや OS ジェスチャによるキャンセル時は進行中ストロークを破棄する
  const handlePointerCancel: PointerEventHandler<HTMLCanvasElement> = (event) => {
    if (activePointerIdRef.current !== event.pointerId) {
      return;
    }
    const canvas = event.currentTarget;
    resetActivePointer(canvas, event.pointerId);
    paintCanvas(canvas, false);
  };

  // キャプチャ喪失時の永久描画ロックを防止する
  const handleLostPointerCapture: PointerEventHandler<HTMLCanvasElement> = (event) => {
    if (activePointerIdRef.current !== event.pointerId) {
      return;
    }
    const canvas = event.currentTarget;
    activePointerIdRef.current = null;
    activeStrokeRef.current = null;
    paintCanvas(canvas, false);
  };

  const isEmpty = strokes.length === 0;
  const containerStyle = aspectRatio
    ? {
        aspectRatio: String(aspectRatio),
        ...(maxHeightCss ? { maxHeight: maxHeightCss } : {}),
      }
    : { height: `${height ?? 220}px` };

  return (
    <div
      className={`relative mx-auto w-full overflow-hidden rounded-lg border border-slate-300 ${
        backgroundMode === 'transparent' ? 'signature-checkerboard' : 'bg-white'
      }`}
      style={containerStyle}
    >
      <canvas
        ref={canvasRefCallback}
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handleLostPointerCapture}
        className='block h-full w-full cursor-crosshair touch-none select-none'
      />

      {/* 署名ベースライン（画面ガイドのみ。書き出し画像には含まれない） */}
      <div
        aria-hidden='true'
        className='pointer-events-none absolute right-6 bottom-[22%] left-6 border-b border-dashed border-slate-300/90'
      />

      {isEmpty && (
        <div
          aria-hidden='true'
          className='pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-sm font-medium text-slate-400 select-none'
        >
          {placeholderText}
        </div>
      )}
    </div>
  );
};

export default SignatureCanvas;
