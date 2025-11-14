import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../lib/api';
import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal';

const schema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
});
type Form = z.infer<typeof schema>;

export default function ResetPassword() {
  const [sp] = useSearchParams();
  const email = sp.get('email') || '';
  const token = sp.get('token') || '';
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
  });

  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalTitle, setModalTitle] = React.useState('');
  const [modalBody, setModalBody] = React.useState<React.ReactNode>(null);

  const onSubmit = async (data: Form) => {
    try {
      await api.post('/auth/reset-password', { email, token, newPassword: data.password });
      setModalTitle('Password updated ✅');
      setModalBody(<p>Your password has been reset. You may now sign in.</p>);
      setModalOpen(true);
      setTimeout(() => {
        setModalOpen(false);
        navigate('/login');
      }, 1500);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Invalid or expired reset link.';
      setModalTitle('Reset failed ❌');
      setModalBody(<p className="text-red-600">{msg}</p>);
      setModalOpen(true);
    }
  };

  return (
    <>
      <div className="card max-w-md mx-auto">
        <h1 className="text-2xl font-semibold mb-4">Reset password</h1>
        <p className="text-sm mb-2">Email: <b>{email || 'unknown'}</b></p>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <input className="input" type="password" placeholder="New password" {...register('password')} />
          {errors.password && <p className="text-red-600">{errors.password.message}</p>}
          <button
            className="btn bg-[rgb(var(--brand-primary))] text-white w-full disabled:opacity-60"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </div>

      <Modal open={modalOpen} title={modalTitle} onClose={() => setModalOpen(false)}>
        {modalBody}
      </Modal>
    </>
  );
}
