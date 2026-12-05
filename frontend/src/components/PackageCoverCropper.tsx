import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { RotateCcw, X } from 'lucide-react';

interface PackageCoverCropperProps {
  file: File;
  isEn: boolean;
  onCancel: () => void;
  onApply: (file: File) => void;
}

interface CropPosition {
  x: number;
  y: number;
}

const COVER_ASPECT_RATIO = 2;
const MAX_OUTPUT_WIDTH = 1600;
const MAX_SOURCE_FILE_SIZE = 20 * 1024 * 1024;
const MAX_SOURCE_PIXELS = 40_000_000;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function PackageCoverCropper({
  file,
  isEn,
  onCancel,
  onApply,
}: PackageCoverCropperProps) {
  const [sourceUrl, setSourceUrl] = useState('');
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState<CropPosition>({ x: 0.5, y: 0.5 });
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPosition: CropPosition;
    overflowX: number;
    overflowY: number;
  } | null>(null);

  useEffect(() => {
    setSourceUrl('');
    setImageSize(null);
    setZoom(1);
    setPosition({ x: 0.5, y: 0.5 });
    setError('');
    if (file.size > MAX_SOURCE_FILE_SIZE) {
      setError(isEn ? 'Image file must be 20 MB or smaller.' : 'Ảnh đầu vào phải có dung lượng tối đa 20 MB.');
      return;
    }

    const url = URL.createObjectURL(file);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file, isEn]);

  const sourceAspectRatio = imageSize ? imageSize.width / imageSize.height : COVER_ASPECT_RATIO;
  const imageWidthRatio = Math.max(1, sourceAspectRatio / COVER_ASPECT_RATIO) * zoom;
  const imageHeightRatio = Math.max(1, COVER_ASPECT_RATIO / sourceAspectRatio) * zoom;

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const frame = event.currentTarget;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPosition: position,
      overflowX: (imageWidthRatio - 1) * frame.clientWidth,
      overflowY: (imageHeightRatio - 1) * frame.clientHeight,
    };
    frame.setPointerCapture(event.pointerId);
    setIsDragging(true);
    event.preventDefault();
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    setPosition({
      x: drag.overflowX > 0
        ? clamp(drag.startPosition.x - (event.clientX - drag.startX) / drag.overflowX, 0, 1)
        : drag.startPosition.x,
      y: drag.overflowY > 0
        ? clamp(drag.startPosition.y - (event.clientY - drag.startY) / drag.overflowY, 0, 1)
        : drag.startPosition.y,
    });
    event.preventDefault();
  };

  const finishPointerDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
  };

  const handleApply = async () => {
    const image = imageRef.current;
    if (!image || !imageSize) return;

    setProcessing(true);
    setError('');
    try {
      const baseCropWidth = Math.min(imageSize.width, imageSize.height * COVER_ASPECT_RATIO);
      const baseCropHeight = baseCropWidth / COVER_ASPECT_RATIO;
      const cropWidth = baseCropWidth / zoom;
      const cropHeight = baseCropHeight / zoom;
      const sourceX = (imageSize.width - cropWidth) * position.x;
      const sourceY = (imageSize.height - cropHeight) * position.y;
      const outputWidth = Math.max(
        2,
        Math.min(MAX_OUTPUT_WIDTH, Math.floor(cropWidth / COVER_ASPECT_RATIO) * COVER_ASPECT_RATIO),
      );
      const outputHeight = outputWidth / COVER_ASPECT_RATIO;
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas context is unavailable.');

      context.imageSmoothingQuality = 'high';
      context.drawImage(
        image,
        sourceX,
        sourceY,
        cropWidth,
        cropHeight,
        0,
        0,
        outputWidth,
        outputHeight,
      );

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error('Could not encode cropped image.'));
        }, 'image/webp', 0.9);
      });
      const mimeType = blob.type === 'image/webp' ? 'image/webp' : 'image/png';
      const extension = mimeType === 'image/webp' ? 'webp' : 'png';
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'package-cover';
      const croppedFile = new File([blob], `${baseName}-cover.${extension}`, { type: mimeType });
      setProcessing(false);
      onApply(croppedFile);
    } catch (cropError) {
      console.error('Failed to crop package cover:', cropError);
      setError(isEn ? 'Could not crop this image. Please try another file.' : 'Không thể xử lý ảnh này. Vui lòng thử ảnh khác.');
      setProcessing(false);
    }
  };

  const cropWidth = imageSize
    ? Math.min(imageSize.width, imageSize.height * COVER_ASPECT_RATIO) / zoom
    : 0;
  const cropHeight = cropWidth / COVER_ASPECT_RATIO;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="package-cover-crop-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="package-cover-crop-title" className="font-bold text-slate-900">
              {isEn ? 'Adjust package cover' : 'Căn chỉnh ảnh bìa'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {isEn
                ? '2:1 frame · Recommended image: 1600 × 800 px or larger.'
                : 'Khung 2:1 · Khuyến nghị ảnh từ 1600 × 800 px trở lên.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            aria-label={isEn ? 'Cancel crop' : 'Hủy căn chỉnh'}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div
            ref={frameRef}
            className={`relative aspect-[2/1] touch-none overflow-hidden rounded-xl bg-slate-950 ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishPointerDrag}
            onPointerCancel={finishPointerDrag}
            onLostPointerCapture={finishPointerDrag}
          >
            {sourceUrl && (
              <img
                ref={imageRef}
                src={sourceUrl}
                alt=""
                draggable={false}
                onLoad={(event) => {
                  const width = event.currentTarget.naturalWidth;
                  const height = event.currentTarget.naturalHeight;
                  if (width <= 0 || height <= 0) {
                    setImageSize(null);
                    setError(isEn ? 'Could not read this image file.' : 'Không đọc được ảnh này.');
                    return;
                  }
                  if (width * height > MAX_SOURCE_PIXELS) {
                    setImageSize(null);
                    setError(isEn ? 'Image resolution is too large. Please use an image under 40 megapixels.' : 'Độ phân giải ảnh quá lớn. Vui lòng dùng ảnh dưới 40 megapixel.');
                    return;
                  }
                  setError('');
                  setImageSize({ width, height });
                }}
                onError={() => setError(isEn ? 'Could not read this image file.' : 'Không đọc được ảnh này.')}
                className={`absolute select-none ${
                  imageSize ? 'max-w-none' : 'h-full w-full object-cover'
                }`}
                style={imageSize ? {
                  width: `${imageWidthRatio * 100}%`,
                  height: `${imageHeightRatio * 100}%`,
                  left: `${(1 - imageWidthRatio) * position.x * 100}%`,
                  top: `${(1 - imageHeightRatio) * position.y * 100}%`,
                } : undefined}
              />
            )}
            {imageSize && (
              <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-1 text-[11px] text-white">
                {imageSize.width} × {imageSize.height} px
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="package-cover-zoom" className="shrink-0 text-sm font-medium text-slate-700">
              {isEn ? 'Zoom' : 'Thu phóng'} · {Math.round(zoom * 100)}%
            </label>
            <input
              id="package-cover-zoom"
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              disabled={!imageSize || processing}
              className="w-full accent-orange-600"
            />
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPosition({ x: 0.5, y: 0.5 });
              }}
              disabled={!imageSize || processing}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isEn ? 'Reset' : 'Đặt lại'}
            </button>
          </div>

          {imageSize && (
            <p className="text-xs text-slate-500">
              {isEn
                ? `Current crop: about ${Math.floor(cropWidth)} × ${Math.floor(cropHeight)} px. Drag the image to adjust its position.`
                : `Vùng cắt hiện tại: khoảng ${Math.floor(cropWidth)} × ${Math.floor(cropHeight)} px. Kéo ảnh để chỉnh vị trí.`}
            </p>
          )}
          {file.type === 'image/gif' && (
            <p className="text-xs text-amber-700">
              {isEn ? 'GIF files are saved as a still image after cropping.' : 'Ảnh GIF sẽ được lưu thành ảnh tĩnh sau khi crop.'}
            </p>
          )}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 px-5 py-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {isEn ? 'Cancel' : 'Hủy'}
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={!imageSize || processing}
            className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-500 disabled:opacity-50"
          >
            {processing
              ? (isEn ? 'Processing...' : 'Đang xử lý...')
              : (isEn ? 'Use this image' : 'Dùng ảnh này')}
          </button>
        </div>
      </div>
    </div>
  );
}
