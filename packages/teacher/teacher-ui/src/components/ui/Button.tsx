import type { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  /** `compact` for toolbars and table rows. */
  size?: 'default' | 'compact';
}

const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-primary text-primary-foreground border border-primary hover:bg-primary-hover hover:border-primary-hover',
  secondary:
    'bg-white text-primary border border-primary hover:bg-primary-subtle',
  danger: 'bg-danger text-white border border-danger hover:bg-danger-hover'
};

// A prop, not className overrides: with Tailwind, of two conflicting classes
// (px-4, px-3) the one later in the CSS wins, not the one later on the element.
const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  default: 'px-4 py-2.5 text-sm',
  compact: 'px-3 py-1.5 text-xs'
};

export function Button({
  variant = 'primary',
  size = 'default',
  type = 'button',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    />
  );
}
