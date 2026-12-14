import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.tsx';
import { signUpSchema, type SignUpInput } from '../auth/schemas.ts';
import { useServerErrors } from '../auth/useServerErrors.ts';
import { AuthLayout } from '../components/AuthLayout.tsx';
import { Button } from '../components/Button.tsx';
import { FormAlert } from '../components/FormAlert.tsx';
import { PasswordField } from '../components/PasswordField.tsx';
import { TextField } from '../components/TextField.tsx';

export default function SignUpPage() {
  const { signUp } = useAuth();
  const serverErrors = useServerErrors();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    mode: 'onTouched',
    defaultValues: { email: '', name: '', password: '' },
  });

  // useWatch (not watch) keeps the live checklist compatible with the React Compiler.
  const password = useWatch({ control, name: 'password' });

  const onSubmit = handleSubmit(async (values) => {
    serverErrors.clear();
    try {
      await signUp(values); // PublicOnlyRoute redirects to /app once signed in
    } catch (err) {
      serverErrors.capture(err);
    }
  });

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It only takes a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/signin"
            className="font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white"
          >
            Sign in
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
        <TextField
          label="Name"
          autoComplete="name"
          placeholder="Jane Doe"
          error={errors.name?.message}
          {...register('name')}
        />
        <PasswordField
          autoComplete="new-password"
          showRules
          value={password}
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
