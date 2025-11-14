import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../lib/api';
import { useAuthStore } from '../state/auth';
import { Link, useNavigate } from 'react-router-dom';
import React from 'react';
import Modal from '../components/Modal';

const schema = z.object({ email: z.string().email(), password: z.string().min(1) });
type Form = z.infer<typeof schema>;

function Spinner() {
  return (
    <svg
      className="animate-spin h-5 w-5 mr-2 inline-block"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z"/>
    </svg>
  );
}

export default function Login() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
  });

  const setTokens = useAuthStore((s) => s.setTokens);
  const setUserEmail = useAuthStore((s) => s.setUserEmail);
  const navigate = useNavigate();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalTitle, setModalTitle] = React.useState('');
  const [modalBody, setModalBody] = React.useState<React.ReactNode>(null);
  const [modalActions, setModalActions] = React.useState<React.ReactNode>(null);

  // cleanup for timers
  const timerRef = React.useRef<number | null>(null);
  React.useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const onSubmit = async (data: Form) => {
    try {
      const res = await api.post('/auth/login', data);
      setTokens(res.data.accessToken, res.data.refreshToken);
      setUserEmail(data.email);

      // SUCCESS POPUP — stays 2s, then redirect
      setModalTitle('Login successful ✅');
      setModalBody(
        <div className="space-y-2">
          <p>Welcome back! You’ll be redirected shortly.</p>
          <p className="text-sm text-neutral-500 flex items-center">
            <Spinner /> Completing setup…
          </p>
        </div>
      );
      setModalActions(null);
      setModalOpen(true);

      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setModalOpen(false);
        navigate('/dashboard');
      }, 2000);
    } catch (err: any) {
      const code = err?.response?.data?.error?.code as string | undefined;

      // Your exact strings:
      // - wrong email => "Incorrect credentials"
      // - wrong password => "Wrong password"
      let display = 'Login failed for an unknown reason.';
      if (code === 'EMAIL_NOT_FOUND') display = 'Incorrect credentials';
      else if (code === 'WRONG_PASSWORD') display = 'Wrong password';
      else if (err?.response?.data?.error?.message) display = err.response.data.error.message;

      // FAILURE POPUP — stays 2s and auto-closes (no redirect)
      setModalTitle('Login failed ❌');
      setModalBody(
        <div className="space-y-2">
          <p className="font-medium">Reason:</p>
          <p className="text-red-600">{display}</p>
          <p className="text-sm text-neutral-500 flex items-center">
            <Spinner /> Closing…
          </p>
        </div>
      );
      setModalActions(null);
      setModalOpen(true);

      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setModalOpen(false);
      }, 5000);
    }
  };

  return (
    <>
      <div className="card max-w-md mx-auto">
        <h1 className="text-2xl font-semibold mb-4">Login</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <input className="input" placeholder="Email" autoComplete="email" {...register('email')} />
          {errors.email && <p className="text-red-600">{errors.email.message}</p>}
          <input className="input" type="password" placeholder="Password" autoComplete="current-password" {...register('password')} />
          {errors.password && <p className="text-red-600">{errors.password.message}</p>}
          <button
            className="btn bg-[rgb(var(--brand-primary))] text-white w-full disabled:opacity-60"
            disabled={isSubmitting}
          >
            {isSubmitting ? <>Signing in…</> : 'Login'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-sm">
          <Link className="link" to="/forgot-password">Forgot password?</Link>
          <span>
            No account?{' '}
            <Link className="link" to="/register">
              Register
            </Link>
          </span>
        </div>
      </div>

      <Modal
        open={modalOpen}
        title={modalTitle}
        onClose={() => setModalOpen(false)}
        actions={modalActions}
      >
        {modalBody}
      </Modal>
    </>
  );
}
