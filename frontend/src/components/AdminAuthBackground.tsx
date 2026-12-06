import { useEffect, useRef, useState } from 'react';
import { Crop, ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { adminApi } from '../api/client';
import { PackageCoverCropper } from './PackageCoverCropper';
import { AuthArtwork } from './auth/AuthArtwork';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const LOCAL_IMAGE = /^\/uploads\/[a-f0-9]{32}\.(?:png|jpe?g|webp|gif)$/i;

interface AdminAuthBackgroundProps {
  value: string;
  isEn: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
  onBusyChange: (busy: boolean) => void;
}

export function AdminAuthBackground({ value, isEn, disabled = false, onChange, onBusyChange }: AdminAuthBackgroundProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');
  const busy = uploading || preparing || Boolean(cropFile);
  const controlsDisabled = disabled || busy;

  useEffect(() => { onBusyChange(busy); }, [busy, onBusyChange]);
  useEffect(() => () => onBusyChange(false), [onBusyChange]);

  const validationError = (file: Blob) => {
    if (!IMAGE_TYPES.has(file.type)) return isEn ? 'Choose a JPEG, PNG or WebP image.' : 'Vui lòng chọn ảnh JPEG, PNG hoặc WebP.';
    if (!file.size || file.size > MAX_IMAGE_SIZE) return isEn ? 'The image must be smaller than 5 MB.' : 'Ảnh phải có dung lượng tối đa 5 MB.';
    return '';
  };

  const startCrop = (file: File) => {
    const invalid = validationError(file);
    if (invalid) { setError(invalid); return; }
    setError('');
    setCropFile(file);
  };

  const adjustCrop = async () => {
    if (controlsDisabled) return;
    if (sourceFile) { startCrop(sourceFile); return; }
    if (!LOCAL_IMAGE.test(value)) {
      setError(isEn ? 'Choose an image before adjusting its crop.' : 'Vui lòng chọn ảnh trước khi căn chỉnh.');
      return;
    }
    setPreparing(true);
    setError('');
    try {
      const response = await fetch(value, { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('Image unavailable');
      const blob = await response.blob();
      const invalid = validationError(blob);
      if (invalid) { setError(invalid); return; }
      startCrop(new File([blob], value.split('/').pop() || 'auth-background.webp', { type: blob.type }));
    } catch {
      setError(isEn ? 'Unable to load this image for cropping. Choose the original file again.' : 'Không tải được ảnh để căn chỉnh. Vui lòng chọn lại file ảnh gốc.');
    } finally {
      setPreparing(false);
    }
  };

  const uploadCrop = async (file: File) => {
    const originalSource = cropFile;
    setCropFile(null);
    setUploading(true);
    setError('');
    try {
      const invalid = validationError(file);
      if (invalid) { setError(invalid); return; }
      const response = await adminApi.uploadMarkdownImage(file);
      const url: unknown = response.data?.url || response.data?.data?.url;
      if (typeof url !== 'string' || !LOCAL_IMAGE.test(url)) throw new Error('Invalid uploaded image URL');
      onChange(url);
      setSourceFile(originalSource || file);
    } catch (uploadError: any) {
      setError(uploadError.response?.data?.error?.message || uploadError.response?.data?.message || (isEn ? 'Unable to upload this image. Please try again.' : 'Không tải được ảnh lên. Vui lòng thử lại.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
      <h2 className="flex items-center gap-2.5 border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
        <ImagePlus className="h-5 w-5 text-orange-600" aria-hidden="true" />
        {isEn ? 'Account page background' : 'Ảnh nền trang tài khoản'}
      </h2>
      <div className="flex flex-wrap items-start gap-5 sm:gap-6">
        <div className="relative flex aspect-[3/5] w-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 sm:w-40" aria-busy={uploading}>
          <AuthArtwork imageUrl={value || undefined} isEn={isEn} compact className="h-full w-full" />
          {uploading && (
            <div role="status" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white/90 px-2 text-center text-xs text-slate-600">
              <Loader2 className="h-6 w-6 animate-spin text-orange-600" aria-hidden="true" />
              {isEn ? 'Uploading…' : 'Đang tải ảnh lên…'}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 basis-52 space-y-3">
          <p className="text-sm leading-6 text-slate-600">
            {isEn ? 'Your photo sits behind the account page effects and text; save settings to apply.' : 'Ảnh nằm dưới hiệu ứng nền và chữ trên trang tài khoản; lưu cài đặt để áp dụng.'}
          </p>
          <p className="text-xs text-slate-400">JPEG, PNG, WebP · {isEn ? 'Up to 5 MB' : 'Tối đa 5 MB'} · 3:5</p>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={isEn ? 'Choose account background image' : 'Chọn ảnh nền trang tài khoản'}
            className="hidden"
            disabled={controlsDisabled}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) startCrop(file);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => inputRef.current?.click()} disabled={controlsDisabled} className="btn btn-secondary text-xs">
              <Upload className="h-4 w-4" aria-hidden="true" />{isEn ? 'Choose image' : 'Chọn ảnh'}
            </button>
            {(sourceFile || value) && (
              <button type="button" onClick={adjustCrop} disabled={controlsDisabled} className="btn btn-secondary text-xs">
                {preparing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Crop className="h-4 w-4" aria-hidden="true" />}
                {isEn ? 'Adjust crop' : 'Căn chỉnh'}
              </button>
            )}
            {value && (
              <button type="button" disabled={controlsDisabled} onClick={() => { onChange(''); setSourceFile(null); setError(''); }} className="btn btn-secondary text-xs text-rose-600">
                <Trash2 className="h-4 w-4" aria-hidden="true" />{isEn ? 'Remove' : 'Gỡ ảnh'}
              </button>
            )}
          </div>
          {error && <p role="alert" className="text-sm leading-6 text-red-600">{error}</p>}
        </div>
      </div>
      {cropFile && (
        <PackageCoverCropper
          file={cropFile}
          isEn={isEn}
          aspectRatio={[3, 5]}
          maxOutputWidth={720}
          title={isEn ? 'Adjust account background' : 'Căn chỉnh ảnh nền trang tài khoản'}
          description={isEn ? 'Portrait frame 3:5. Drag to position, then adjust the zoom.' : 'Khung ảnh dọc 3:5. Kéo để chọn vị trí và điều chỉnh thu phóng.'}
          onCancel={() => setCropFile(null)}
          onApply={uploadCrop}
        />
      )}
    </section>
  );
}
