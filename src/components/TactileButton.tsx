import React from 'react';

export type TactileVariant = 'primary' | 'correct' | 'warn' | 'danger' | 'neutral' | 'custom';

export interface TactileButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileVariant;
  fillColor?: string;
  lipColor?: string;
  textColor?: string;
  size?: 'md' | 'lg';
}

const VARIANT_STYLES: Record<Exclude<TactileVariant, 'custom'>, string> = {
  primary: 'bg-[#0072B2] text-white [--lip:#005586]',
  correct: 'bg-[#009E73] text-[#1A2238] [--lip:#007354]',
  warn: 'bg-[#E69F00] text-[#1A2238] [--lip:#B57D00]',
  danger: 'bg-[#D55E00] text-white [--lip:#A34800]',
  neutral: 'bg-white text-[#1A2238] border-2 border-[#E5DCCB] [--lip:#D6CBB6]',
};

export const TactileButton: React.FC<TactileButtonProps> = ({
  variant = 'primary',
  fillColor,
  lipColor,
  textColor,
  size = 'md',
  className = '',
  style,
  type = 'button',
  children,
  ...rest
}) => {
  const customStyle: React.CSSProperties = {
    ...style,
    ...(variant === 'custom' && fillColor ? { backgroundColor: fillColor } : {}),
    ...(variant === 'custom' && textColor ? { color: textColor } : {}),
    ...(lipColor ? { ['--lip' as string]: lipColor } : {}),
  };

  const sizeClass = size === 'lg' ? 'min-h-[64px] px-6 text-lg' : 'min-h-[54px] px-5 text-base';
  const variantClass = variant === 'custom' ? '' : VARIANT_STYLES[variant];

  return (
    <button
      type={type}
      style={customStyle}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold select-none touch-manipulation whitespace-nowrap transition-[transform,box-shadow,filter] duration-100 shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_4px_0_var(--lip)] hover:brightness-[1.03] active:translate-y-[3px] active:shadow-[0_1px_0_var(--lip)] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:translate-y-0 disabled:active:shadow-[0_4px_0_var(--lip)] ${sizeClass} ${variantClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
