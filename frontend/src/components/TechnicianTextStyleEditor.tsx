import {
  TECHNICIAN_TEXT_ANIMATIONS,
  type TechnicianTextAnimation,
  type TechnicianTextEffect,
  type TechnicianTextFontFamily,
} from '../utils/technicianNameStyle';

interface TechnicianTextStyleEditorProps {
  idPrefix: string;
  isEn: boolean;
  disabled?: boolean;
  color: string;
  defaultColor: string;
  animation: TechnicianTextAnimation;
  typing: boolean;
  glowBlur: number;
  fontFamily: TechnicianTextFontFamily;
  outlineColor: string;
  outlineWidth: number;
  brightness: number;
  softShadow: boolean;
  onColorChange: (value: string | null) => void;
  onEffectChange: (value: TechnicianTextEffect) => void;
  onGlowBlurChange: (value: number) => void;
  onFontFamilyChange: (value: TechnicianTextFontFamily) => void;
  onOutlineColorChange: (value: string) => void;
  onOutlineWidthChange: (value: number) => void;
  onBrightnessChange: (value: number) => void;
  onSoftShadowChange: (value: boolean) => void;
}

export function TechnicianTextStyleEditor({
  idPrefix,
  isEn,
  disabled = false,
  color,
  defaultColor,
  animation,
  typing,
  glowBlur,
  fontFamily,
  outlineColor,
  outlineWidth,
  brightness,
  softShadow,
  onColorChange,
  onEffectChange,
  onGlowBlurChange,
  onFontFamilyChange,
  onOutlineColorChange,
  onOutlineWidthChange,
  onBrightnessChange,
  onSoftShadowChange,
}: TechnicianTextStyleEditorProps) {
  const labelClass = 'mb-1 block text-xs font-semibold text-slate-700';
  const controlClass = 'min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100 disabled:opacity-60';

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
        <label htmlFor={`${idPrefix}-color`} className={labelClass}>
          {isEn ? 'Text color' : 'Màu chữ'}
        </label>
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <input
              id={`${idPrefix}-color`}
              type="color"
              value={color || defaultColor}
              onChange={(event) => onColorChange(event.target.value)}
              className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white p-1"
              disabled={disabled}
            />
            <span className="truncate font-mono text-[11px] text-slate-500">{color || defaultColor}</span>
          </div>
          <button
            type="button"
            onClick={() => onColorChange(null)}
            disabled={disabled || !color}
            className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500 underline underline-offset-2 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isEn ? 'Default' : 'Mặc định'}
          </button>
        </div>
      </div>

      <label htmlFor={`${idPrefix}-animation`} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
        <span className={labelClass}>{isEn ? 'Text effect' : 'Hiệu ứng chữ'}</span>
        <select
          id={`${idPrefix}-animation`}
          value={typing ? 'typing' : animation}
          onChange={(event) => onEffectChange(event.target.value as TechnicianTextEffect)}
          className={controlClass}
          disabled={disabled}
        >
          {TECHNICIAN_TEXT_ANIMATIONS.map((item) => (
            <option key={item.value} value={item.value}>
              {isEn ? item.english : item.label}
            </option>
          ))}
        </select>
      </label>

      {animation === 'glow' && !typing && (
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={`${idPrefix}-glow-blur`} className="text-xs font-semibold text-slate-700">
              {isEn ? 'Glow blur' : 'Độ nhòe ánh sáng'}
            </label>
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold tabular-nums text-slate-600">
              {glowBlur}px
            </span>
          </div>
          <input
            id={`${idPrefix}-glow-blur`}
            type="range"
            min="0"
            max="32"
            step="1"
            value={glowBlur}
            onChange={(event) => onGlowBlurChange(Number(event.target.value))}
            className="mt-2 h-2 w-full cursor-pointer accent-orange-600"
            disabled={disabled}
          />
          <div className="mt-1 flex justify-between text-[10px] text-slate-400">
            <span>0px</span>
            <span>12px</span>
            <span>32px</span>
          </div>
        </div>
      )}

      <label htmlFor={`${idPrefix}-font`} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
        <span className={labelClass}>{isEn ? 'Typeface' : 'Kiểu chữ'}</span>
        <select
          id={`${idPrefix}-font`}
          value={fontFamily}
          onChange={(event) => onFontFamilyChange(event.target.value as TechnicianTextFontFamily)}
          className={controlClass}
          disabled={disabled}
        >
          <option value="default">{isEn ? 'Preset default' : 'Theo preset'}</option>
          <option value="sans">{isEn ? 'Sans serif' : 'Không chân'}</option>
          <option value="serif">{isEn ? 'Serif' : 'Có chân'}</option>
          <option value="mono">{isEn ? 'Monospace' : 'Đơn cách'}</option>
        </select>
      </label>

      <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={`${idPrefix}-outline-width`} className="text-xs font-semibold text-slate-700">
            {isEn ? 'Outline' : 'Viền chữ'}
          </label>
          <span className="shrink-0 text-[11px] tabular-nums text-slate-500">{outlineWidth} px</span>
        </div>
        <input
          id={`${idPrefix}-outline-width`}
          type="range"
          min="0"
          max="2"
          step="0.5"
          value={outlineWidth}
          onChange={(event) => onOutlineWidthChange(Number(event.target.value))}
          className="mt-2 h-2 w-full cursor-pointer accent-orange-600"
          disabled={disabled}
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">{isEn ? 'Outline color' : 'Màu viền'}</span>
          <input
            aria-label={isEn ? 'Outline color' : 'Màu viền chữ'}
            type="color"
            value={outlineColor}
            onChange={(event) => onOutlineColorChange(event.target.value)}
            className="h-7 w-9 cursor-pointer rounded border border-slate-200 bg-white p-0.5 disabled:opacity-60"
            disabled={disabled || outlineWidth === 0}
          />
        </div>
      </div>

      <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:col-span-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={`${idPrefix}-brightness`} className="text-xs font-semibold text-slate-700">
            {isEn ? 'Brightness' : 'Độ sáng'}
          </label>
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold tabular-nums text-slate-600">
            {brightness}%
          </span>
        </div>
        <input
          id={`${idPrefix}-brightness`}
          type="range"
          min="50"
          max="150"
          step="5"
          value={brightness}
          onChange={(event) => onBrightnessChange(Number(event.target.value))}
          className="mt-2 h-2 w-full cursor-pointer accent-orange-600"
          disabled={disabled}
        />
        <div className="mt-1 flex justify-between text-[10px] text-slate-400">
          <span>50%</span>
          <span>100%</span>
          <span>150%</span>
        </div>
      </div>

      <label className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:col-span-2">
        <span>
          <span className="block text-xs font-semibold text-slate-700">{isEn ? 'Soft shadow' : 'Bóng đổ nhẹ'}</span>
          <span className="mt-0.5 block text-[11px] text-slate-500">{isEn ? 'Adds depth without changing the preset.' : 'Tạo chiều sâu, không làm đổi preset.'}</span>
        </span>
        <input
          type="checkbox"
          checked={softShadow}
          onChange={(event) => onSoftShadowChange(event.target.checked)}
          className="h-4 w-4 shrink-0 accent-orange-600"
          disabled={disabled}
        />
      </label>

      <p className="text-[11px] leading-relaxed text-slate-500 sm:col-span-2">
        {isEn
          ? 'For readability, aim for at least 4.5:1 text contrast on a normal background; keep outlines subtle.'
          : 'Để dễ đọc, ưu tiên tương phản chữ/nền từ 4.5:1; dùng viền ở mức nhẹ.'}
      </p>
    </div>
  );
}
