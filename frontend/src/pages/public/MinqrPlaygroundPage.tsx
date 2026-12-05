import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VietQrConfig, VietQrParseResult } from '@dotlinux26/minqr/browser';
import { generateVietQrDataUrl } from '@dotlinux26/minqr/browser';
import { AlertCircle, CheckCircle2, Download, Loader2, QrCode, ShieldCheck, Upload } from 'lucide-react';
import { useSEO } from '../../hooks/useSEO';

type PlaygroundTab = 'generate' | 'decode';

export function MinqrPlaygroundPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<PlaygroundTab>('generate');
  const [config, setConfig] = useState<VietQrConfig>({
    bankBin: '',
    accountNumber: '',
    accountName: '',
  });
  const [amount, setAmount] = useState('10000');
  const [transferContent, setTransferContent] = useState('MINQR DEMO');
  const [generatedQr, setGeneratedQr] = useState<string | null>(null);
  const [decodedQr, setDecodedQr] = useState<VietQrParseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [decoding, setDecoding] = useState(false);

  useSEO({
    title: t('minqr.seoTitle'),
    description: t('minqr.seoDescription'),
    canonical: 'https://itsupporter.io.vn/minqr',
  });

  const handleGenerate = async () => {
    setError(null);
    setGeneratedQr(null);
    setGenerating(true);
    try {
      const parsedAmount = Number(amount);
      const dataUrl = await generateVietQrDataUrl(config, parsedAmount, transferContent.trim());
      setGeneratedQr(dataUrl);
    } catch (generateError) {
      console.error('Failed to generate VietQR in the playground:', generateError);
      setError(t('minqr.errorGenerate'));
    } finally {
      setGenerating(false);
    }
  };

  const handleDecode = async (file: File, input: HTMLInputElement) => {
    setError(null);
    setDecodedQr(null);
    if (file.size > 5 * 1024 * 1024) {
      setError(t('minqr.errorImageSize'));
      input.value = '';
      return;
    }
    if (file.type && !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setError(t('minqr.errorImageType'));
      input.value = '';
      return;
    }

    setDecoding(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { decodeQrImage } = await import('@dotlinux26/minqr/browser/decode');
      setDecodedQr(await decodeQrImage(bytes));
    } catch (decodeError) {
      console.error('Failed to decode a QR image in the playground:', decodeError);
      setError(t('minqr.errorDecode'));
    } finally {
      setDecoding(false);
      input.value = '';
    }
  };

  const applyDecodedFields = () => {
    const result = decodedQr;
    if (!result || result.format !== 'VIETQR' || result.checksum.valid !== true) return;
    setConfig((current) => ({
      bankBin: result.fields.bankBin ?? current.bankBin,
      accountNumber: result.fields.accountNumber ?? current.accountNumber,
      accountName: result.fields.accountName ?? current.accountName,
    }));
    setGeneratedQr(null);
    setActiveTab('generate');
  };

  const canApplyDecodedFields = Boolean(
    decodedQr?.format === 'VIETQR' &&
    decodedQr.checksum.valid === true &&
    decodedQr.fields.bankBin &&
    decodedQr.fields.accountNumber
  );
  const crcLabel = decodedQr?.checksum.valid === true
    ? t('minqr.crcValid')
    : decodedQr?.checksum.valid === false
      ? t('minqr.crcInvalid')
      : t('minqr.crcMissing');

  return (
    <main className="min-h-screen bg-slate-50 py-8 text-slate-900 sm:py-12">
      <div className="container mx-auto max-w-5xl px-4">
        <header className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
            <QrCode className="h-7 w-7" />
          </div>
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-orange-600">minqr</p>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t('minqr.title')}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            {t('minqr.subtitle')}
          </p>
        </header>

        <aside className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <h2 className="text-sm font-bold">{t('minqr.privacyTitle')}</h2>
            <p className="mt-1 text-sm leading-5 text-emerald-800">{t('minqr.privacyDescription')}</p>
          </div>
        </aside>

        {error && (
          <div role="alert" className="mb-6 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div role="tablist" aria-label={t('minqr.title')} className="flex border-b border-slate-200 bg-slate-50 p-2">
            {(['generate', 'decode'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => {
                  setActiveTab(tab);
                  setError(null);
                }}
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold transition ${
                  activeTab === tab
                    ? 'bg-white text-orange-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab === 'generate' ? t('minqr.tabGenerate') : t('minqr.tabDecode')}
              </button>
            ))}
          </div>

          {activeTab === 'generate' ? (
            <div role="tabpanel" className="grid gap-8 p-5 md:grid-cols-2 md:p-8">
              <div>
                <h2 className="mb-5 text-xl font-bold">{t('minqr.generateTitle')}</h2>
                <div className="space-y-4">
                  <div>
                    <label className="label" htmlFor="minqr-bank-bin">{t('minqr.bankBin')}</label>
                    <input
                      id="minqr-bank-bin"
                      className="input"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder={t('minqr.placeholderBankBin')}
                      value={config.bankBin}
                      onChange={(event) => {
                        setConfig((current) => ({ ...current, bankBin: event.target.value }));
                        setGeneratedQr(null);
                      }}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="minqr-account-number">{t('minqr.accountNumber')}</label>
                    <input
                      id="minqr-account-number"
                      className="input"
                      inputMode="numeric"
                      maxLength={19}
                      placeholder={t('minqr.placeholderAccountNumber')}
                      value={config.accountNumber}
                      onChange={(event) => {
                        setConfig((current) => ({ ...current, accountNumber: event.target.value }));
                        setGeneratedQr(null);
                      }}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="minqr-account-name">{t('minqr.accountName')}</label>
                    <input
                      id="minqr-account-name"
                      className="input"
                      maxLength={25}
                      placeholder={t('minqr.placeholderAccountName')}
                      value={config.accountName}
                      onChange={(event) => {
                        setConfig((current) => ({ ...current, accountName: event.target.value }));
                        setGeneratedQr(null);
                      }}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="minqr-amount">{t('minqr.amount')}</label>
                    <input
                      id="minqr-amount"
                      className="input"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={500000000}
                      step={1}
                      value={amount}
                      onChange={(event) => {
                        setAmount(event.target.value);
                        setGeneratedQr(null);
                      }}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="minqr-transfer-content">{t('minqr.transferContent')}</label>
                    <input
                      id="minqr-transfer-content"
                      className="input"
                      maxLength={25}
                      placeholder={t('minqr.placeholderTransferContent')}
                      value={transferContent}
                      onChange={(event) => {
                        setTransferContent(event.target.value);
                        setGeneratedQr(null);
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={generating}
                    className="btn btn-primary inline-flex w-full items-center justify-center gap-2"
                  >
                    {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                    {generating ? t('minqr.generating') : t('minqr.generateButton')}
                  </button>
                </div>
              </div>

              <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                {generatedQr ? (
                  <>
                    <h3 className="mb-4 font-bold">{t('minqr.generatedTitle')}</h3>
                    <img
                      src={generatedQr}
                      alt={t('minqr.generatedTitle')}
                      className="h-64 w-64 rounded-xl border border-slate-200 bg-white p-2 object-contain shadow-sm"
                    />
                    <a
                      href={generatedQr}
                      download="minqr-vietqr.png"
                      className="btn btn-outline mt-4 inline-flex items-center gap-2"
                    >
                      <Download className="h-4 w-4" />
                      {t('minqr.downloadPng')}
                    </a>
                  </>
                ) : (
                  <div className="max-w-xs text-sm text-slate-500">
                    <QrCode className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                    {t('minqr.subtitle')}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div role="tabpanel" className="p-5 md:p-8">
              <div className="mx-auto max-w-3xl">
                <h2 className="text-xl font-bold">{t('minqr.decodeTitle')}</h2>
                <p className="mb-5 mt-2 text-sm leading-6 text-slate-600">{t('minqr.decodeDescription')}</p>
                <label htmlFor="minqr-image" className="label">{t('minqr.chooseImage')}</label>
                <input
                  id="minqr-image"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  disabled={decoding}
                  className="input"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) void handleDecode(file, event.currentTarget);
                  }}
                />
                {decoding && (
                  <p className="mt-3 inline-flex items-center gap-2 text-sm text-slate-600" role="status">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('minqr.decoding')}
                  </p>
                )}

                {decodedQr && (
                  <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-lg font-bold">{t('minqr.resultTitle')}</h3>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                        {t('minqr.format')}: {decodedQr.format}
                      </span>
                    </div>
                    <p className="mt-2 inline-flex items-center gap-2 text-sm">
                      {decodedQr.checksum.valid === true
                        ? <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        : <AlertCircle className="h-4 w-4 text-amber-600" />}
                      <span>{t('minqr.crc')}: {crcLabel}</span>
                    </p>

                    <dl className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-slate-500">{t('minqr.bankBin')}</dt>
                        <dd className="mt-1 break-all font-semibold">{decodedQr.fields.bankBin || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{t('minqr.accountNumber')}</dt>
                        <dd className="mt-1 break-all font-semibold">{decodedQr.fields.accountNumber || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{t('minqr.accountName')}</dt>
                        <dd className="mt-1 break-all font-semibold">{decodedQr.fields.accountName || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{t('minqr.amount')}</dt>
                        <dd className="mt-1 break-all font-semibold">
                          {decodedQr.fields.amount === null ? '—' : `${decodedQr.fields.amount.toLocaleString()} VND`}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-slate-500">{t('minqr.transferContent')}</dt>
                        <dd className="mt-1 break-all font-semibold">{decodedQr.fields.transferContent || '—'}</dd>
                      </div>
                    </dl>

                    {decodedQr.warnings.length > 0 ? (
                      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                        <h4 className="text-sm font-bold text-amber-900">{t('minqr.warnings')}</h4>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">
                          {decodedQr.warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}
                        </ul>
                      </div>
                    ) : (
                      <p className="mt-4 text-sm text-emerald-700">{t('minqr.noWarnings')}</p>
                    )}

                    {canApplyDecodedFields && (
                      <button
                        type="button"
                        onClick={applyDecodedFields}
                        className="btn btn-primary mt-4 inline-flex items-center gap-2"
                      >
                        <Upload className="h-4 w-4" />
                        {t('minqr.useDecodedFields')}
                      </button>
                    )}

                    <details className="mt-5">
                      <summary className="cursor-pointer text-sm font-semibold text-slate-700">{t('minqr.rawJson')}</summary>
                      <pre className="mt-3 max-h-80 overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-5 text-slate-100">
                        {JSON.stringify(decodedQr, null, 2)}
                      </pre>
                    </details>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="font-bold">{t('minqr.installTitle')}</h2>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-4 text-sm text-slate-100">
            <code>{`${t('minqr.installCommand')}\n${t('minqr.browserImport')}`}</code>
          </pre>
        </section>
      </div>
    </main>
  );
}
