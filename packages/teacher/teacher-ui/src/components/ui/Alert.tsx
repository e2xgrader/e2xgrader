import type { ReactNode } from 'react';

export interface AlertProps {
  variant?: 'error' | 'warning' | 'info';
  title?: string;
  children?: ReactNode;
  className?: string;
}

const variantClasses: Record<NonNullable<AlertProps['variant']>, string> = {
  error: 'border-red-200 bg-red-50 text-red-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  info: 'border-sky-200 bg-sky-50 text-sky-900'
};

// role="alert": screen readers announce it when it appears (frontend.md §9.4).
export function Alert({
  variant = 'error',
  title,
  children,
  className = ''
}: AlertProps) {
  return (
    <div
      role="alert"
      className={`rounded-xl border p-4 text-sm ${variantClasses[variant]} ${className}`}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? 'mt-1' : ''}>{children}</div>}
    </div>
  );
}
