import { Alert, Button, Loader, Stack, TextField } from '@repo/design-system';
import { Camera } from 'lucide-react';
import { type FC, useEffect, useRef, useState } from 'react';
import { decodeImage } from '@/lib/decoder';
import { t } from '@/lib/i18n';
import type { CodeKind } from '@/schema/plugin-config';

type CameraState = 'starting' | 'running' | 'unavailable' | 'denied' | 'notFound';

/** カメラの1コマを読み取りにかける間隔 */
const SCAN_INTERVAL_MS = 250;
/** 読み取りにかける画像の長辺（大きすぎると遅く、小さすぎると読めない） */
const MAX_FRAME_EDGE = 1280;

const drawScaledToImageData = (
  source: CanvasImageSource,
  width: number,
  height: number
): ImageData | null => {
  if (width <= 0 || height <= 0) {
    return null;
  }
  const scale = Math.min(1, MAX_FRAME_EDGE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    return null;
  }
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
};

const loadFileViaImageElement = (file: File): Promise<ImageData | null> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        resolve(drawScaledToImageData(img, img.naturalWidth, img.naturalHeight));
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });

/**
 * 撮影した写真をブラウザ標準デコーダで縮小して ImageData 化する（HEIC/WebP 対応・高画素写真の負荷軽減）。
 */
const fileToScaledImageData = async (file: File): Promise<ImageData | null> => {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return drawScaledToImageData(bitmap, bitmap.width, bitmap.height);
      } finally {
        bitmap.close();
      }
    } catch {
      // createImageBitmap が未対応の形式・環境では Image 要素へフォールバック
    }
  }
  try {
    return await loadFileViaImageElement(file);
  } catch {
    return null;
  }
};

const classifyCameraError = (error: unknown): CameraState => {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'denied';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'notFound';
  }
  return 'unavailable';
};

type Props = {
  kind: CodeKind;
  allowManualInput: boolean;
  /** 読み取れた値を受け取る。呼ばれた時点でカメラは止まる */
  onResult: (text: string) => void;
};

/**
 * カメラの映像からコードを読み取るパネル。
 * カメラを直接使えない環境（アプリ内ブラウザなど）向けに、写真を撮って読み取る方法と、
 * 値を手で入力する方法も用意する。
 */
export const ScannerPanel: FC<Props> = ({ kind, allowManualInput, onResult }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const doneRef = useRef(false);
  const unmountedRef = useRef(false);
  const [cameraState, setCameraState] = useState<CameraState>('starting');
  const [photoState, setPhotoState] = useState<'idle' | 'reading' | 'notFound'>('idle');
  const [decoderError, setDecoderError] = useState<string | null>(null);
  const [manualValue, setManualValue] = useState('');

  const finish = (text: string) => {
    if (doneRef.current || unmountedRef.current) {
      return;
    }
    doneRef.current = true;
    onResult(text);
  };

  // 読み取り中にコードの種類が変わることはないため、カメラはマウント時に一度だけ起動する
  // biome-ignore lint/correctness/useExhaustiveDependencies: マウント時に一度だけカメラを起動する
  useEffect(() => {
    unmountedRef.current = false;
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    let cancelled = false;
    let busy = false;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });

    const stopStream = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        stream = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    const scanFrame = async () => {
      const video = videoRef.current;
      if (cancelled || doneRef.current || !video || !context) {
        return;
      }
      if (!busy && video.readyState >= 2 && video.videoWidth > 0) {
        busy = true;
        try {
          const scale = Math.min(1, MAX_FRAME_EDGE / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const frame = context.getImageData(0, 0, canvas.width, canvas.height);
          const text = await decodeImage(frame, kind);
          if (text !== null && !cancelled) {
            stopStream();
            finish(text);
            return;
          }
        } catch (error) {
          console.error('[barcode-scanner] 読み取りに失敗しました', error);
          stopStream();
          if (!cancelled) {
            setDecoderError(t('desktop.error.decoder'));
          }
          return;
        } finally {
          busy = false;
        }
      }
      if (!cancelled && !doneRef.current) {
        timer = window.setTimeout(() => void scanFrame(), SCAN_INTERVAL_MS);
      }
    };

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState('unavailable');
        return;
      }
      let acquired: MediaStream | null = null;
      try {
        acquired = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        const video = videoRef.current;
        if (cancelled || !video) {
          for (const track of acquired.getTracks()) {
            track.stop();
          }
          return;
        }
        stream = acquired;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.muted = true;
        await video.play();
        if (cancelled) {
          stopStream();
          return;
        }
        setCameraState('running');
        void scanFrame();
      } catch (error) {
        console.warn('[barcode-scanner] カメラを起動できませんでした', error);
        if (acquired) {
          for (const track of acquired.getTracks()) {
            track.stop();
          }
        }
        stopStream();
        if (!cancelled) {
          setCameraState(classifyCameraError(error));
        }
      }
    };

    void start();

    return () => {
      cancelled = true;
      unmountedRef.current = true;
      stopStream();
    };
  }, []);

  const handlePhoto = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setPhotoState('reading');
    try {
      const scaled = await fileToScaledImageData(file);
      const text = await decodeImage(scaled ?? file, kind);
      if (unmountedRef.current) {
        return;
      }
      if (text === null) {
        setPhotoState('notFound');
        return;
      }
      setPhotoState('idle');
      finish(text);
    } catch (error) {
      console.error('[barcode-scanner] 写真の読み取りに失敗しました', error);
      if (!unmountedRef.current) {
        setPhotoState('idle');
        setDecoderError(t('desktop.error.decoder'));
      }
    } finally {
      if (fileRef.current) {
        fileRef.current.value = '';
      }
    }
  };

  const cameraMessage =
    cameraState === 'denied'
      ? t('desktop.camera.denied')
      : cameraState === 'notFound'
        ? t('desktop.camera.notFound')
        : cameraState === 'unavailable'
          ? t('desktop.camera.unavailable')
          : null;

  const showVideo =
    (cameraState === 'starting' || cameraState === 'running') && decoderError === null;

  return (
    <Stack gap='md'>
      {decoderError && <Alert tone='destructive'>{decoderError}</Alert>}

      {showVideo && (
        <div
          className='relative overflow-hidden rounded-control bg-fg'
          style={{ aspectRatio: '4 / 3' }}
        >
          <video ref={videoRef} className='h-full w-full object-cover' muted playsInline />
          <div
            aria-hidden='true'
            className='pointer-events-none absolute rounded-control border-2 border-white/80'
            style={{ inset: '18% 12%' }}
          />
          {cameraState === 'starting' && (
            <div className='absolute inset-0 flex items-center justify-center'>
              <Loader label={t('desktop.camera.starting')} />
            </div>
          )}
        </div>
      )}
      {cameraState === 'running' && decoderError === null && (
        <p className='m-0 text-sm text-fg-muted'>{t('desktop.camera.hint')}</p>
      )}
      {cameraMessage && <Alert tone='warning'>{cameraMessage}</Alert>}

      <div>
        <input
          ref={fileRef}
          type='file'
          accept='image/*'
          capture='environment'
          className='hidden'
          onChange={(event) => void handlePhoto(event.target.files?.[0])}
        />
        <Button
          variant={cameraState === 'running' ? 'outline' : 'primary'}
          startIcon={<Camera className='h-4 w-4' strokeWidth={1.75} aria-hidden='true' />}
          disabled={photoState === 'reading'}
          onClick={() => fileRef.current?.click()}
        >
          {photoState === 'reading' ? t('desktop.photo.reading') : t('desktop.photo.button')}
        </Button>
      </div>
      {photoState === 'notFound' && <Alert tone='warning'>{t('desktop.photo.notFound')}</Alert>}

      {allowManualInput && (
        <form
          className='flex flex-wrap items-end gap-2'
          onSubmit={(event) => {
            event.preventDefault();
            const value = manualValue.trim();
            if (value !== '') {
              finish(value);
            }
          }}
        >
          <TextField
            label={t('desktop.manual.label')}
            helperText={t('desktop.manual.helper')}
            value={manualValue}
            autoComplete='off'
            width='md'
            onChange={(event) => setManualValue(event.target.value)}
          />
          <Button type='submit' variant='outline' disabled={manualValue.trim() === ''}>
            {t('desktop.manual.submit')}
          </Button>
        </form>
      )}
    </Stack>
  );
};
