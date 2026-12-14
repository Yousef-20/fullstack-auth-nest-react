import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.ts';
import SignUpPage from './SignUpPage.tsx';

const signUp = vi.fn();
vi.mock('../auth/AuthContext.tsx', () => ({ useAuth: () => ({ signUp }) }));

function renderPage() {
  render(
    <MemoryRouter>
      <SignUpPage />
    </MemoryRouter>,
  );
  return {
    email: screen.getByLabelText('Email'),
    name: screen.getByLabelText('Name'),
    password: screen.getByLabelText('Password'),
    submit: screen.getByRole('button', { name: 'Create account' }),
  };
}

describe('SignUpPage', () => {
  beforeEach(() => {
    signUp.mockReset();
  });

  it('blocks submission and shows field errors for invalid input', async () => {
    const user = userEvent.setup();
    const f = renderPage();

    await user.type(f.email, 'not-an-email');
    await user.type(f.name, 'Jo');
    await user.type(f.password, 'abc');
    await user.click(f.submit);

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Name must be at least 3 characters')).toBeInTheDocument();
    expect(screen.getByText(/Password needs:/)).toBeInTheDocument();
    expect(f.email).toHaveAttribute('aria-invalid', 'true');
    expect(signUp).not.toHaveBeenCalled();
  });

  it('ticks password requirements off as the user types', async () => {
    const user = userEvent.setup();
    const f = renderPage();
    const rules = screen.getByRole('list', { name: 'Password requirements' });

    expect(rules).toHaveTextContent('At least one number(not met)');
    await user.type(f.password, 'a1');
    expect(rules).toHaveTextContent('At least one number(met)');
    expect(rules).toHaveTextContent('At least one special character(not met)');
  });

  it('submits normalised values and shows server errors', async () => {
    signUp.mockImplementation(async () => {
      throw new ApiError(409, ['An account with this email already exists']);
    });
    const user = userEvent.setup();
    const f = renderPage();

    await user.type(f.email, ' Jane@Example.com');
    await user.type(f.name, 'Jane Doe');
    await user.type(f.password, 'S3cure!pass');
    await user.click(f.submit);

    expect(signUp).toHaveBeenCalledWith({
      email: 'jane@example.com',
      name: 'Jane Doe',
      password: 'S3cure!pass',
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists',
    );
  });
});
