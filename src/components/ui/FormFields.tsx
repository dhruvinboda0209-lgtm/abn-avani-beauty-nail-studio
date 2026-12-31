import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

interface FieldWrapperProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}

function FieldWrapper({
  id,
  label,
  required,
  error,
  hint,
  children,
}: FieldWrapperProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha"
      >
        {label}
        {required && (
          <span className="ml-1 text-dusty-rose" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-mocha-light">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="abn-alert-enter text-xs font-medium text-dusty-rose">
          {error}
        </p>
      )}
    </div>
  );
}

const CONTROL_BASE_CLASS =
  'w-full rounded-sm border border-mocha/20 bg-white px-3.5 py-2.5 text-sm text-mocha placeholder:text-mocha-light/60 transition-[border-color,box-shadow,background-color] duration-200 focus:border-champagne focus:ring-2 focus:ring-champagne/20 focus:outline-none disabled:bg-ivory disabled:opacity-60';

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
}

export function TextInput({
  id,
  label,
  required,
  error,
  hint,
  className = '',
  ...props
}: TextInputProps) {
  return (
    <FieldWrapper id={id} label={label} required={required} error={error} hint={hint}>
      <input
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${CONTROL_BASE_CLASS} min-h-11 ${error ? 'border-dusty-rose' : ''} ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export function SelectField({
  id,
  label,
  required,
  error,
  hint,
  className = '',
  children,
  ...props
}: SelectFieldProps) {
  return (
    <FieldWrapper id={id} label={label} required={required} error={error} hint={hint}>
      <select
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${CONTROL_BASE_CLASS} min-h-11 ${error ? 'border-dusty-rose' : ''} ${className}`}
        {...props}
      >
        {children}
      </select>
    </FieldWrapper>
  );
}

interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
}

export function TextareaField({
  id,
  label,
  required,
  error,
  hint,
  className = '',
  ...props
}: TextareaFieldProps) {
  return (
    <FieldWrapper id={id} label={label} required={required} error={error} hint={hint}>
      <textarea
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${CONTROL_BASE_CLASS} min-h-28 resize-y ${error ? 'border-dusty-rose' : ''} ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
}
