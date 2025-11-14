import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../lib/api';
import React from 'react';
import Modal from '../components/Modal';

const schema = z.object({ email: z.string().email() });
type Form = z.infer<typeof schema>;

export default function ForgotPassword() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
  });

  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalTitle, setModalTitle] = React.useState('');
  const [modalBody, setModalBody] = React.useState<React.ReactNode>(null);

  const onSubmit = async (data: Form) => {
    await api.post('/auth/forgot-password', data);
    setModalTitle('Check your email');
    setModalBody(<p>If an account exists for <b>{data.email}</b>, a reset link has been sent.</p>);
    setModalOpen(true);
  };

  return (
    <>
      <div className="card max-w-md mx-auto">
        <h1 className="text-2xl font-semibold mb-4">Forgot password</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <input className="input" placeholder="Your email" {...register('email')} />
          {errors.email && <p className="text-red-600">{errors.email.message}</p>}
          <button
            className="btn bg-[rgb(var(--brand-primary))] text-white w-full disabled:opacity-60"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      </div>

      <Modal open={modalOpen} title={modalTitle} onClose={() => setModalOpen(false)}>
        {modalBody}
      </Modal>
    </>
  );
}
