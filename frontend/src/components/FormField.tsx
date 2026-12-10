import { type ComponentProps, type ForwardedRef, forwardRef } from 'react'

interface FormFieldProps extends ComponentProps<'input'> {
  label: string
  error?: string
}

export const FormField = forwardRef(function FormField(
  { label, error, id, ...inputProps }: FormFieldProps,
  ref: ForwardedRef<HTMLInputElement>,
) {
  const errorId = `${id}-error`

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        {...inputProps}
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
      />
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  )
})
