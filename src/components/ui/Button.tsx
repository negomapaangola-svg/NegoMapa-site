'use client';

import { forwardRef, ButtonHTMLAttributes, ElementType } from 'react';
import { useFormStatus } from 'react-dom';
import { cn } from '@/lib/utils';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'whatsapp' | 'destructive';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  loading?: boolean;
  fullWidth?: boolean;
  asChild?: boolean;
  as?: ElementType;
}

const baseStyles = `
  inline-flex min-h-11 items-center justify-center gap-2
  font-heading font-bold rounded-xl
  transition-all duration-200 ease-out
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-neutral-950
  disabled:opacity-70 disabled:cursor-not-allowed disabled:pointer-events-none
  active:scale-[0.98]
`;

const variants = {
  primary: `
    bg-orange-700 text-white
    hover:bg-orange-800 dark:bg-orange-600 dark:hover:bg-orange-500
    shadow-sm hover:shadow-md
  `,
  secondary: `
    bg-neutral-100 text-neutral-900
    hover:bg-neutral-200
    border border-neutral-200
    dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700 dark:border-neutral-700
  `,
  outline: `
    bg-white text-orange-700 dark:text-orange-300
    border border-orange-500
    hover:bg-orange-50
    dark:bg-transparent dark:text-orange-300 dark:border-orange-400 dark:hover:bg-orange-950/40
  `,
  ghost: `
    bg-transparent text-neutral-700
    hover:bg-neutral-100
    dark:text-neutral-200 dark:hover:bg-neutral-800
  `,
  whatsapp: `
    bg-green-600 text-white
    hover:bg-green-700
    shadow-sm hover:shadow-md
  `,
  destructive: `
    bg-red-600 text-white
    hover:bg-red-700
    shadow-sm hover:shadow-md
  `,
};

const sizes = {
  sm: 'min-h-11 px-3 py-2 text-sm gap-1.5',
  md: 'min-h-11 px-4 py-2.5 text-sm gap-2',
  lg: 'min-h-11 px-5 py-3 text-base gap-2.5',
  xl: 'min-h-11 px-6 py-4 text-lg gap-3',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      fullWidth = false,
      asChild = false,
      as: Component = 'button',
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const { pending: formPending } = useFormStatus();
    const isLoading = loading || (props.type === 'submit' && formPending);
    const isDisabled = disabled || isLoading;

    const Comp = asChild ? Component : 'button';
    const buttonProps = asChild
      ? { ...props, ref }
      : { ref, disabled: isDisabled, 'aria-busy': isLoading, ...props };

    return (
      <Comp
        className={cn(
          baseStyles,
          variants[variant],
          sizes[size],
          fullWidth && 'w-full',
          className
        )}
        {...buttonProps}
      >
        {isLoading && (
          <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            {Array.from({ length: 8 }, (_, index) => {
              const angle = index * 45
              return <circle key={angle} cx="12" cy="4" r="1.35" fill="currentColor" opacity={0.18 + index * 0.1} transform={`rotate(${angle} 12 12)`} />
            })}
          </svg>
        )}
        {children}
      </Comp>
    );
  }
);

Button.displayName = 'Button';
