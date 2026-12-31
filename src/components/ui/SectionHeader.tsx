interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  as?: 'h1' | 'h2';
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  as: HeadingTag = 'h2',
  className = '',
}: SectionHeaderProps) {
  const alignClasses = align === 'center' ? 'text-center mx-auto' : 'text-left';
  const headingClasses =
    HeadingTag === 'h1'
      ? 'font-editorial text-[30px] font-semibold leading-[1.15] text-mocha sm:text-4xl lg:text-5xl'
      : 'font-editorial text-[24px] font-semibold leading-[1.2] text-mocha sm:text-3xl lg:text-4xl';

  return (
    <div className={`max-w-2xl ${alignClasses} ${className}`}>
      {eyebrow && (
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-champagne sm:mb-2">
          {eyebrow}
        </p>
      )}
      <HeadingTag className={headingClasses}>{title}</HeadingTag>
      <div
        className={`mt-2.5 h-px w-12 bg-champagne/70 sm:mt-3 sm:w-14 ${
          align === 'center' ? 'mx-auto' : ''
        }`}
        aria-hidden="true"
      />
      {subtitle && (
        <p className="mt-3 text-sm leading-relaxed text-mocha-light sm:mt-4 sm:text-base">
          {subtitle}
        </p>
      )}
    </div>
  );
}
