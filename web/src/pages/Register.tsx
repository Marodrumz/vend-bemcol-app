import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../lib/api';
import { Link, useNavigate } from 'react-router-dom';
import React from 'react';
import Modal from '../components/Modal';

const schema = z.object({ email: z.string().email(), password: z.string().min(8) });
type Form = z.infer<typeof schema>;

export default function Register() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
  });
  const navigate = useNavigate();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalTitle, setModalTitle] = React.useState('');
  const [modalBody, setModalBody] = React.useState<React.ReactNode>(null);
  const [modalActions, setModalActions] = React.useState<React.ReactNode>(null);

  const onSubmit = async (data: Form) => {
    try {
      const res = await api.post('/auth/register', data);
      const emailSent = !!res.data?.emailSent;

      setModalTitle('Registration successful ✅');
      setModalBody(
        <div className="space-y-2">
          <p>Your account was created successfully.</p>
          <p>
            {emailSent
              ? `A confirmation email has been sent to ${res.data.email}.`
              : 'Email sending is not configured; your account is still ready to use.'}
          </p>
          <p>You can now proceed to the login page.</p>
        </div>
      );
      setModalActions(
        <button
          className="btn bg-[rgb(var(--brand-primary))] text-white"
          onClick={() => {
            setModalOpen(false);
            navigate('/login');
          }}
        >
          Continue to Login
        </button>
      );
      setModalOpen(true);
    } catch (err: any) {
      // Try to surface backend error shape { error: { code, message } }
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Registration failed for an unknown reason.';
      setModalTitle('Registration failed ❌');
      setModalBody(
        <div className="space-y-2">
          <p className="font-medium">Reason:</p>
          <p className="text-red-600">{msg}</p>
        </div>
      );
      setModalActions(null); // Close-only; no redirect
      setModalOpen(true);
    }
  };

  return (
    <>
      <div className="card max-w-md mx-auto">
        <h1 className="text-2xl font-semibold mb-4">Create an account</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <input className="input" placeholder="Email" {...register('email')} />
          {errors.email && <p className="text-red-600">{errors.email.message}</p>}
          <input className="input" type="password" placeholder="Password (min 8 chars)" {...register('password')} />
          {errors.password && <p className="text-red-600">{errors.password.message}</p>}
          <button
            className="btn bg-[rgb(var(--brand-primary))] text-white w-full disabled:opacity-60"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating...' : 'Create account'}
          </button>
        </form>
        <p className="mt-4 text-sm">
          Have an account?{' '}
          <Link className="link" to="/login">
            Login
          </Link>
        </p>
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
