import React from 'react';

type Props = {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  actions?: React.ReactNode;
};

export default function Modal({ open, title, children, actions, onClose }: Props) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-neutral-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3">
          <h2 id="modal-title" className="text-lg font-semibold">
            {title}
          </h2>
        </div>
        <div className="mb-4 text-sm">{children}</div>
        <div className="flex justify-end gap-2">
          {actions}
          <button className="btn" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
