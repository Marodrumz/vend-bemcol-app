import React from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';

export default function ErrorFallback() {
  const err = useRouteError();
  const message = isRouteErrorResponse(err)
    ? `${err.status} ${err.statusText}`
    : (err as any)?.message || 'Something went wrong';

  return (
    <div className="card max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold mb-3">Something went wrong</h1>
      <p className="text-sm text-red-600 mb-2">{message}</p>
      <p className="text-sm text-neutral-500">You can refresh the page and try again.</p>
    </div>
  );
}
