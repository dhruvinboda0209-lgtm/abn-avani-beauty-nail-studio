import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

export type ButtonVariant = 'primary' | 'secondary' | 'gold' | 'outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-mocha text-white border border-mocha hover:bg-mocha-dark shadow-soft hover:shadow-card',
  secondary:
    'bg-dusty-rose text-white border border-dusty-rose hover:bg-mocha hover:border-mocha shadow-soft',
  gold:
    'bg-champagne text-white border border-champagne hover:bg-mocha hover:border-mocha shadow-soft',
  outline:
    'bg-transparent text-mocha border border-mocha/35 hover:border-mocha hover:bg-mocha/5',
  ghost:
    'bg-transparent text-mocha border border-transparent hover:bg-mocha/6',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-10 px-4 py-2 text-[13px] tracking-[0.08em]',
  md: 'min-h-11 px-5 py-2.5 text-[13px] sm:px-6 sm:text-sm tracking-[0.1em]',
  lg: 'min-h-12 px-6 py-3 text-sm sm:px-7 tracking-[0.11em]',
};

function getButtonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className = ''
): string {
  return [
    'inline-flex items-center justify-center gap-2 rounded-sm font-medium uppercase',
    'transition-[background-color,border-color,color,box-shadow,transform] duration-250 ease-out cursor-pointer select-none',
    'hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985]',
    'disabled:opacity-55 disabled:cursor-not-allowed disabled:transform-none disabled:hover:shadow-none',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  ].join(' ');
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={getButtonClasses(variant, size, className)}
      {...props}
    >
      {children}
    </button>
  );
}

interface LinkButtonProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function LinkButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: LinkButtonProps) {
  return (
    <Link className={getButtonClasses(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}
