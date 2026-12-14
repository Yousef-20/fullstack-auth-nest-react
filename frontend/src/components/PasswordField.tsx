import { forwardRef, useState, type InputHTMLAttributes } from 'react';
import { PASSWORD_RULES } from '../auth/schemas.ts';
import { TextField } from './TextField.tsx';

interface PasswordFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  /** Show the live requirements checklist (sign-up only). */
  value?: string;
  showRules?: boolean;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField(
    { label = 'Password', error, showRules = false, value = '', ...props },
    ref,
  ) {
    const [visible, setVisible] = useState(false);

    const rules = showRules ? (
      <ul
        className="grid grid-cols-1 gap-1 pt-1 text-xs sm:grid-cols-2"
        aria-label="Password requirements"
      >
        {PASSWORD_RULES.map((rule) => {
          const met = rule.test(value);
          return (
            <li
              key={rule.id}
              className={`flex items-center gap-1.5 ${met ? 'text-emerald-600' : 'text-slate-500'}`}
            >
              <span aria-hidden="true">{met ? '✓' : '○'}</span>
              {rule.label}
              <span className="sr-only">{met ? '(met)' : '(not met)'}</span>
            </li>
          );
        })}
      </ul>
    ) : undefined;

    return (
      <TextField
        ref={ref}
        label={label}
        type={visible ? 'text' : 'password'}
        error={error}
        hint={rules}
        trailing={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? 'Hide' : 'Show'}
          </button>
        }
        {...props}
      />
    );
  },
);
