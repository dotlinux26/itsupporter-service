import { useState } from 'react';

interface AuthArtworkProps {
  imageUrl?: string;
  isEn: boolean;
  isAccess?: boolean;
  compact?: boolean;
  className?: string;
}

export function AuthArtwork({ imageUrl = '', isEn, isAccess = true, compact = false, className = '' }: AuthArtworkProps) {
  const [failedImage, setFailedImage] = useState('');
  const [rotationEpoch] = useState(() => Date.now() / 1000);
  const hasImage = Boolean(imageUrl && imageUrl !== failedImage);

  return (
    <aside className={`auth-story${compact ? ' auth-story-preview' : ''} ${className}`} aria-label={compact ? (isEn ? 'Account background preview' : 'Xem trước ảnh nền tài khoản') : 'IT Supporter HaUI'}>
      {hasImage && (
        <img src={imageUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" onError={() => setFailedImage(imageUrl)} />
      )}
      <div className="auth-story-shade" aria-hidden="true" />
      <div className="auth-story-pattern" aria-hidden="true" />
      <img src="/cog-orange.svg" alt="" className="auth-story-cog motion-safe:animate-[spin_40s_linear_infinite]" style={{ animationDelay: `-${rotationEpoch % 40}s` }} aria-hidden="true" />
      <img src="/cog-orange.svg" alt="" className="auth-story-cog-small motion-safe:animate-[spin_24s_linear_infinite_reverse]" style={{ animationDelay: `-${rotationEpoch % 24}s` }} aria-hidden="true" />
      <div className="auth-story-copy">
        <div>
          <h2 className="auth-story-title">{isAccess ? (isEn ? 'PC & laptop service' : 'Chăm sóc PC & laptop') : (isEn ? 'Recover account access' : 'Khôi phục tài khoản')}</h2>
          <p className="auth-story-description">{isAccess ? (isEn ? 'Book a visit and follow your service with IT Supporter HaUI.' : 'Đặt lịch và theo dõi dịch vụ của bạn cùng IT Supporter HaUI.') : (isEn ? 'Use your security codes or contact the team for help.' : 'Sử dụng mã bảo mật hoặc liên hệ đội ngũ hỗ trợ.')}</p>
        </div>
        <p className="auth-story-footer">IT Supporter HaUI · {isEn ? 'Hanoi University of Industry' : 'Đại học Công nghiệp Hà Nội'}</p>
      </div>
    </aside>
  );
}
