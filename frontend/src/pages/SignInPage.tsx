import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.tsx';
import { signInSchema, type SignInInput } from '../auth/schemas.ts';
import { useServerErrors } from '../auth/useServerErrors.ts';
import { AuthLayout } from '../components/AuthLayout.tsx';
import { Button } from '../components/Button.tsx';
import { FormAlert } from '../components/FormAlert.tsx';
import { PasswordField } from '../components/PasswordField.tsx';
import { TextField } from '../components/TextField.tsx';

export default function SignInPage() {
  const { signIn } = useAuth();
  const serverErrors = useServerErrors();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    serverErrors.clear();
    try {
      await signIn(values);
    } catch (err) {
      serverErrors.capture(err);
    }
  });

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue."
      footer={
        <>
          New here?{' '}
          <Link
            to="/signup"
            className="font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormAlert messages={serverErrors.messages} />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="jane@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
