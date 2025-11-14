export async function initializePaymentMock(total: number, callbackUrl: string) {
  // Return a fake authorization URL that redirects back instantly
  const reference = `mock_${Date.now()}`;
  const authorization_url = `${callbackUrl}?reference=${encodeURIComponent(reference)}&status=success`;
  return { reference, authorization_url };
}

export async function verifyPaymentMock(reference: string) {
  return { status: 'success', reference, amount: 'mock', raw: { mock: true } };
}
