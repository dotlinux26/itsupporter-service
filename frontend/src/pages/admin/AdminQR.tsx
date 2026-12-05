import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { VietQrParseResult } from '@dotlinux26/minqr';
import { adminApi } from '../../api/client';
import { ZoomableImage } from '../../components/ImageModal';
import { TurnstileWidget } from '../../components/TurnstileWidget';
import { QrCode, Upload, Trash2, CheckCircle2, AlertCircle, Save, Loader2 } from 'lucide-react';

export function AdminQR() {
  const { t } = useTranslation();
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [currentQr, setCurrentQr] = useState<string | null>(null);
  const [currentQrId, setCurrentQrId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [paymentConfig, setPaymentConfig] = useState({
    bankBin: '',
    accountNumber: '',
    accountName: '',
  });
  const [paymentSettingsLoaded, setPaymentSettingsLoaded] = useState(false);
  const [savingPaymentConfig, setSavingPaymentConfig] = useState(false);
  const [testAmount, setTestAmount] = useState('10000');
  const [testContent, setTestContent] = useState('TEST QR');
  const [testQr, setTestQr] = useState<string | null>(null);
  const [testingQr, setTestingQr] = useState(false);
  const [decodingQr, setDecodingQr] = useState(false);
  const [importedQr, setImportedQr] = useState<VietQrParseResult | null>(null);
  const [turnstileRequired, setTurnstileRequired] = useState(false);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const loadCurrentQr = async () => {
    try {
      const res = await adminApi.qr.getActive();
      if (res.data.data?.path) {
        setCurrentQr(res.data.data.path);
        setCurrentQrId(res.data.data.id ?? null);
      } else {
        setCurrentQr(null);
        setCurrentQrId(null);
      }
    } catch (err) {
      console.error('Failed to load active QR:', err);
    }
  };

  const loadPaymentSettings = async () => {
    try {
      const res = await adminApi.settings();
      const settings = res.data.data || {};
      setPaymentConfig({
        bankBin: settings.paymentBankBin || '',
        accountNumber: settings.paymentAccountNumber || '',
        accountName: settings.paymentAccountName || '',
      });
      setTurnstileSiteKey(settings.turnstileSiteKey || '');
      setTurnstileRequired(Boolean(settings.turnstileSecret));
      setPaymentSettingsLoaded(true);
    } catch (err) {
      console.error('Failed to load payment QR settings:', err);
      setMessage({ type: 'error', text: t('admin.qrSettingsSaveFail') });
    }
  };

  useEffect(() => {
    loadCurrentQr();
    loadPaymentSettings();
  }, []);

  const handleSavePaymentConfig = async () => {
    if (!paymentSettingsLoaded) return;
    setSavingPaymentConfig(true);
    setMessage(null);
    try {
      await adminApi.updateSettings({
        paymentBankBin: paymentConfig.bankBin.trim(),
        paymentAccountNumber: paymentConfig.accountNumber.trim(),
        paymentAccountName: paymentConfig.accountName.trim(),
      });
      setTestQr(null);
      setMessage({ type: 'success', text: t('admin.qrSettingsSaved') });
    } catch (err: any) {
      console.error('Failed to save payment QR settings:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.error?.message || t('admin.qrSettingsSaveFail'),
      });
    } finally {
      setSavingPaymentConfig(false);
    }
  };

  const handleTestPaymentQr = async () => {
    if (!paymentSettingsLoaded) return;
    if (turnstileRequired && !turnstileToken) {
      setMessage({ type: 'error', text: t('admin.qrTestTurnstile') });
      return;
    }
    setTestingQr(true);
    setMessage(null);
    try {
      const res = await adminApi.qr.test({
        ...paymentConfig,
        amount: Number(testAmount),
        transferContent: testContent,
        turnstileToken: turnstileToken || undefined,
      });
      setTestQr(res.data.data.qrDataUrl);
      setMessage({ type: 'success', text: t('admin.qrTestSuccess') });
    } catch (err: any) {
      console.error('Failed to generate payment QR test:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.error?.message || t('admin.qrTestFail'),
      });
    } finally {
      setTestingQr(false);
      setTurnstileToken('');
      if (turnstileRequired) setTurnstileResetKey((current) => current + 1);
    }
  };

  const handleImportQr = async (file: File, input: HTMLInputElement) => {
    setImportedQr(null);
    setMessage(null);
    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'error', text: t('admin.qrImportMaxSize') });
      input.value = '';
      return;
    }

    setDecodingQr(true);
    try {
      const res = await adminApi.qr.decode(file);
      const result = res.data.data;
      setImportedQr(result);
      if (result.format === 'VIETQR' && result.checksum.valid === true) {
        setPaymentConfig((current) => ({
          bankBin: result.fields.bankBin ?? current.bankBin,
          accountNumber: result.fields.accountNumber ?? current.accountNumber,
          accountName: result.fields.accountName ?? current.accountName,
        }));
        setTestQr(null);
        setMessage({ type: 'success', text: t('admin.qrImportSuccess') });
      } else {
        setMessage({ type: 'error', text: t('admin.qrImportNeedsReview') });
      }
    } catch (err: any) {
      console.error('Failed to decode imported payment QR:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.error?.message || t('admin.qrImportFailed'),
      });
    } finally {
      setDecodingQr(false);
      input.value = '';
    }
  };

  const handleUpload = async () => {
    if (!qrFile) return;
    setUploading(true);
    setMessage(null);
    try {
      await adminApi.qr.upload(qrFile);
      setMessage({ type: 'success', text: t('admin.qrUploadSuccess') });
      setQrFile(null);
      setPreview(null);
      loadCurrentQr();
    } catch (err) {
      console.error('Upload failed:', err);
      setMessage({ type: 'error', text: t('admin.qrUploadFail') });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!currentQrId && !window.confirm(t('admin.qrDeleteConfirm'))) return;
    try {
      if (currentQrId) {
        await adminApi.qr.delete(currentQrId);
      }
      setCurrentQr(null);
      setMessage({ type: 'success', text: t('admin.qrDeleteSuccess') });
    } catch (err) {
      console.error('Delete failed:', err);
      setMessage({ type: 'error', text: t('admin.qrDeleteFail') });
    }
  };

  return (
    <div className="container py-5 sm:py-8 md:py-12 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <QrCode className="w-8 h-8 text-orange-600" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t('admin.qrTitle')}</h1>
          <p className="text-sm text-text-secondary">
            {t('admin.qrSubtitle')}
          </p>
        </div>
      </div>

      {message && (
        <div
          className={`mb-6 p-4 rounded-lg flex items-center gap-2 text-sm border ${
            message.type === 'success'
              ? 'bg-green-50 text-green-700 border-green-200'
              : 'bg-red-50 text-red-700 border-red-200'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <div className="card mb-6 border border-border p-6">
        <h2 className="mb-2 font-semibold text-text">{t('admin.qrImportTitle')}</h2>
        <p className="mb-4 text-sm text-text-secondary">{t('admin.qrImportDescription')}</p>
        <label className="label" htmlFor="payment-qr-import">{t('admin.qrImportChooseImage')}</label>
        <input
          id="payment-qr-import"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          disabled={decodingQr}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) void handleImportQr(file, event.currentTarget);
          }}
          className="input"
        />
        {decodingQr && (
          <p className="mt-3 inline-flex items-center gap-2 text-sm text-text-secondary">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('admin.qrImporting')}
          </p>
        )}
        {importedQr && (
          <div className="mt-4 rounded-lg border border-border bg-gray-50 p-4">
            <h3 className="font-medium text-text">{t('admin.qrImportWarnings')}</h3>
            {importedQr.warnings.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">
                {importedQr.warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-green-700">{t('admin.qrImportNoWarnings')}</p>
            )}
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-medium text-text">{t('admin.qrImportShowJson')}</summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded bg-white p-3 text-xs text-text-secondary">
                {JSON.stringify(importedQr, null, 2)}
              </pre>
            </details>
          </div>
        )}
      </div>

      <div className="card mb-6 border border-border p-6">
        <h2 className="mb-2 font-semibold text-text">{t('admin.qrDynamicTitle')}</h2>
        <p className="mb-5 text-sm text-text-secondary">{t('admin.qrDynamicDesc')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="payment-bank-bin">{t('admin.qrBankBin')}</label>
            <input
              id="payment-bank-bin"
              className="input"
              inputMode="numeric"
              maxLength={6}
              disabled={!paymentSettingsLoaded || savingPaymentConfig || testingQr}
              value={paymentConfig.bankBin}
              onChange={(event) => {
                setPaymentConfig((current) => ({ ...current, bankBin: event.target.value }));
                setTestQr(null);
              }}
              placeholder="970418"
            />
          </div>
          <div>
            <label className="label" htmlFor="payment-account-number">{t('admin.qrAccountNumber')}</label>
            <input
              id="payment-account-number"
              className="input"
              inputMode="numeric"
              maxLength={19}
              disabled={!paymentSettingsLoaded || savingPaymentConfig || testingQr}
              value={paymentConfig.accountNumber}
              onChange={(event) => {
                setPaymentConfig((current) => ({ ...current, accountNumber: event.target.value }));
                setTestQr(null);
              }}
              placeholder="1234567890"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="payment-account-name">{t('admin.qrAccountName')}</label>
            <input
              id="payment-account-name"
              className="input"
              maxLength={25}
              disabled={!paymentSettingsLoaded || savingPaymentConfig || testingQr}
              value={paymentConfig.accountName}
              onChange={(event) => {
                setPaymentConfig((current) => ({ ...current, accountName: event.target.value }));
                setTestQr(null);
              }}
              placeholder="NGUYEN VAN A"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={handleSavePaymentConfig}
          disabled={!paymentSettingsLoaded || savingPaymentConfig || testingQr}
          className="btn btn-primary mt-5 inline-flex items-center gap-2"
        >
          {savingPaymentConfig ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {t('admin.qrSaveSettings')}
        </button>
        <p className="mt-4 text-xs text-text-muted">{t('admin.qrDynamicNote')}</p>

        <div className="mt-6 border-t border-border pt-5">
          <h3 className="mb-4 font-semibold text-text">{t('admin.qrTestTitle')}</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="payment-qr-test-amount">{t('admin.qrTestAmount')}</label>
              <input
                id="payment-qr-test-amount"
                className="input"
                type="number"
                min={1}
                max={500000000}
                step={1}
                disabled={!paymentSettingsLoaded || testingQr}
                value={testAmount}
                onChange={(event) => {
                  setTestAmount(event.target.value);
                  setTestQr(null);
                }}
              />
            </div>
            <div>
              <label className="label" htmlFor="payment-qr-test-content">{t('admin.qrTestContent')}</label>
              <input
                id="payment-qr-test-content"
                className="input"
                maxLength={25}
                disabled={!paymentSettingsLoaded || testingQr}
                value={testContent}
                onChange={(event) => {
                  setTestContent(event.target.value);
                  setTestQr(null);
                }}
              />
            </div>
          </div>
          {turnstileRequired && (
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              action="payment_qr_test"
              onVerify={setTurnstileToken}
              onExpire={() => setTurnstileToken('')}
              resetKey={turnstileResetKey}
            />
          )}
          <button
            type="button"
            onClick={handleTestPaymentQr}
            disabled={!paymentSettingsLoaded || testingQr || savingPaymentConfig || (turnstileRequired && !turnstileToken)}
            className="btn btn-outline mt-3 inline-flex items-center gap-2"
          >
            {testingQr ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
            {testingQr ? t('admin.qrTesting') : t('admin.qrGenerateTest')}
          </button>
          {testQr && (
            <div className="mt-5 text-center">
              <ZoomableImage
                src={testQr}
                alt="Test payment QR"
                className="mx-auto h-56 w-56 rounded-xl border border-border bg-white p-2 object-contain shadow-sm"
                title={t('admin.qrTestTitle')}
                caption={`${Number(testAmount).toLocaleString()} VNĐ · ${testContent}`}
              />
            </div>
          )}
        </div>
      </div>

      <div className="card p-6 mb-8 border border-border">
        <h2 className="font-semibold text-text mb-4 flex items-center justify-between">
          <span>{t('admin.qrCurrentActive')}</span>
          {currentQr && (
            <span className="text-xs bg-green-100 text-green-700 font-semibold px-2.5 py-0.5 rounded-full">
              {t('admin.qrInUse')}
            </span>
          )}
        </h2>
        {currentQr ? (
          <div className="text-center py-4">
            <ZoomableImage
              src={currentQr}
              alt="QR Payment"
              className="w-64 h-64 mx-auto rounded-xl border border-border shadow-sm object-contain bg-white p-2"
              title={t('admin.qrCurrentActive')}
              caption={t('admin.qrSubtitle')}
            />
            <p className="text-xs text-text-muted mt-1">
              ({t('common.clickToEnlarge', '(Nhấn vào ảnh để phóng to toàn màn hình)')})
            </p>
            <p className="text-sm text-text-secondary mt-2">
              {t('admin.qrSubtitle')}
            </p>
          </div>
        ) : (
          <div className="text-center py-12 text-text-secondary bg-gray-50 rounded-lg border border-dashed border-gray-300">
            <QrCode className="w-12 h-12 text-gray-300 mx-auto mb-2" />
            <p className="font-medium text-gray-700">{t('admin.qrNoActive')}</p>
            <p className="text-xs text-gray-400 mt-1">{t('admin.qrHint')}</p>
          </div>
        )}
      </div>

      <div className="card p-6 border border-border">
        <h2 className="font-semibold text-text mb-4">{t('admin.qrUploadNew')}</h2>
        <div className="space-y-4">
          <div>
            <label className="label">{t('admin.qrChooseFile')} (PNG, JPG, WEBP - max 5MB)</label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setQrFile(file);
                  setPreview(URL.createObjectURL(file));
                }
              }}
              className="input"
            />
          </div>

          {preview && (
            <div className="text-center py-2">
              <p className="text-xs font-medium text-text-muted mb-2">{t('admin.preview', 'Xem trước ảnh QR:')}</p>
              <img
                src={preview}
                alt="Preview"
                className="w-48 h-48 mx-auto rounded-lg border border-border object-contain bg-white p-2 shadow-sm"
              />
            </div>
          )}

          <div className="flex gap-4 pt-2">
            <button
              onClick={handleUpload}
              disabled={uploading || !qrFile}
              className="btn btn-primary flex items-center gap-2"
              type="button"
            >
              {uploading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              {uploading ? t('admin.qrUploading') : t('admin.qrUploadAndActivate')}
            </button>

            {currentQr && (
              <button
                onClick={handleDelete}
                className="btn btn-outline text-red-600 hover:bg-red-50 border-red-200 flex items-center gap-1.5"
                type="button"
              >
                <Trash2 className="w-4 h-4" />
                {t('admin.qrDelete')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}