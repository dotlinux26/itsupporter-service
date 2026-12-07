type DiOfTeSoBadgeProps = {
  src?: string;
  width?: number;
  className?: string;
};

export function DiOfTeSoBadge({
  src = '/badges/diofteso-protected.svg',
  width = 175,
  className,
}: DiOfTeSoBadgeProps) {
  return (
    <a
      href="https://github.com/diofteso"
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      style={{ display: 'inline-flex', maxWidth: '100%', flexShrink: 0, borderRadius: 2 }}
    >
      <img
        src={src}
        width={width}
        height={width * 72 / 280}
        alt="Protected by DiOfTeSo"
        loading="lazy"
        decoding="async"
        style={{ display: 'block', width, maxWidth: '100%', height: 'auto' }}
      />
    </a>
  );
}
