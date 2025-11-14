import { Router } from 'express';
import { z } from 'zod';
import { Prisma, PrismaClient } from '@prisma/client';
import { authMiddleware } from '../utils/auth';
import { getAdapter } from '../adapters/vending';
import { sendEmail } from '../services/email';

const prisma = new PrismaClient();
export const router = Router();

const quoteSchema = z.object({ amount: z.number().int().positive() });

const createSchema = z.object({
  brandCode: z.enum(['HEXING', 'STRON']),
  meterNo: z.string().min(5),
  amount: z.number().int().positive(),
  customer: z
    .object({
      customerName: z.string(),
      address: z.string().optional(),
    })
    .optional(),
});

const initPaySchema = z.object({
  orderId: z.string(),
  email: z.string().email().optional(),
  callbackUrl: z.string().url().optional(),
});

const confirmSchema = z.object({ reference: z.string().min(4) });

const purchaseSchema = z.object({
  orderId: z.string(),
  idempotencyKey: z.string().optional(),
});

const purchaseByRefSchema = z.object({
  reference: z.string().min(4),
});

const NGN_CHARGE_FLAT = 150; // ₦100
const FEE_RATE = 0.016;      // 1.5%
const TARIFF = Number(process.env.TARIFF_NGN_PER_KWH || '120');

const customerMetaSchema = z.object({
  customerName: z.string().optional(),
  address: z.string().optional(),
});

type CustomerMeta = z.infer<typeof customerMetaSchema>;

function extractCustomer(details: unknown): CustomerMeta {
  const r = customerMetaSchema.safeParse(details);
  return r.success ? r.data : {};
}

function computeQuote(amount: number) {
  const fees = Math.round(amount * FEE_RATE);
  const charges = NGN_CHARGE_FLAT;
  const total = amount + fees + charges;
  return { amount, fees, charges, total };
}

function asVendResponse(args: {
  order: any;
  customer: any;
  token?: string;
  groups?: string;
  reference: string;
}) {
  const { order, customer, token, groups, reference } = args;
  const fees = Math.round(order.amount * FEE_RATE);
  const charges = NGN_CHARGE_FLAT;
  const unitsKwh = Math.round((order.amount / TARIFF) * 100) / 100;
  return {
    ok: true,
    orderId: order.id,
    meterNo: order.meter.meterNo,
    brandCode: order.meter.brandCode,
    customer: customer || {},
    amount: order.amount,
    charges,
    fees,
    total: order.total,
    token: token || null,
    groups: groups || null,
    unitsKwh,
    reference,
    date: new Date().toISOString(),
    status: token ? 'success' : order.status,
  };
}

/** Quote */
router.post('/quote', authMiddleware, (req, res) => {
  const { amount } = quoteSchema.parse(req.body);
  res.json(computeQuote(amount));
});

/** Create order */
router.post('/create', authMiddleware, async (req, res, next) => {
  try {
    const { brandCode, meterNo, amount, customer } = createSchema.parse(req.body);
    const q = computeQuote(amount);

    let meter = await prisma.meter.findUnique({ where: { meterNo } });
    if (!meter) meter = await prisma.meter.create({ data: { meterNo, brandCode } });

    const order = await prisma.order.create({
      data: {
        userId: req.user!.id,
        meterId: meter.id,
        amount: q.amount,
        fees: q.fees,
        total: q.total,
        status: 'pending',
        provider: process.env.PAYMENT_PROVIDER || 'mock',
      },
    });

    if (customer) {
      await prisma.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'ORDER_CUSTOMER_ATTACHED',
          entity: 'order',
          orderId: order.id,
          details: customer as any,
        },
      });
    }

    res.json({ id: order.id, ...q });
  } catch (err) {
    next(err);
  }
});

/** Initialize payment (mock or Paystack), auto-falls back to account email */
router.post('/initialize-payment', authMiddleware, async (req, res, next) => {
  try {
    const { orderId, email, callbackUrl } = initPaySchema.parse(req.body);
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { meter: true, user: true },
    });
    if (!order) return res.status(404).json({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } });

    const userEmail = email || order.user?.email;

    if ((process.env.PAYMENT_PROVIDER || 'mock') === 'mock') {
      const reference = 'MOCK-' + order.id.slice(0, 8);
      await prisma.payment.create({
        data: { orderId: order.id, provider: 'mock', reference, status: 'initialized', raw: {} },
      });
      return res.json({
        authorizationUrl: `${callbackUrl || 'http://localhost:5173/payment-return'}?reference=${reference}`,
        reference,
      });
    }

    const { initializePaystack } = await import('../providers/paystack');
    const init = await initializePaystack({
      amount: order.total * 100,
      email: userEmail!,
      callbackUrl,
    });
    await prisma.payment.create({
      data: { orderId: order.id, provider: 'paystack', reference: init.reference, status: 'initialized', raw: init.raw },
    });
    res.json({ authorizationUrl: init.authorizationUrl, reference: init.reference });
  } catch (err) {
    next(err);
  }
});

/** Confirm payment */
router.post('/confirm-payment', authMiddleware, async (req, res, next) => {
  try {
    const { reference } = confirmSchema.parse(req.body);
    const payment = await prisma.payment.findUnique({ where: { reference }, include: { order: true } });
    if (!payment) return res.status(404).json({ error: { code: 'PAYMENT_NOT_FOUND', message: 'Payment not found' } });

    if (payment.provider === 'mock') {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: 'success' } });
      await prisma.order.update({ where: { id: payment.orderId }, data: { status: 'paid' } });
      return res.json({ status: 'success' });
    }

    const { verifyPaystack } = await import('../providers/paystack');
    const ok = await verifyPaystack(reference);
    await prisma.payment.update({ where: { id: payment.id }, data: { status: ok ? 'success' : 'failed' } });
    await prisma.order.update({ where: { id: payment.orderId }, data: { status: ok ? 'paid' : 'pending' } });
    res.json({ status: ok ? 'success' : 'failed' });
  } catch (err) {
    next(err);
  }
});

/** Purchase (vend) by orderId */
router.post('/purchase', authMiddleware, async (req, res, next) => {
  try {
    const { orderId } = purchaseSchema.parse(req.body);
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { meter: true, payment: true, vendToken: true, user: true },
    });
    if (!order) return res.status(404).json({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } });
    if (order.userId !== req.user!.id) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    if (order.status !== 'paid') return res.status(400).json({ error: { code: 'NOT_PAID', message: 'Payment not confirmed' } });

    // If already vended, return existing
    if (order.vendToken) {
      // Pull latest customer meta
      const lastMeta = await prisma.auditLog.findFirst({
        where: { orderId: order.id, action: 'ORDER_CUSTOMER_ATTACHED' },
        orderBy: { createdAt: 'desc' },
      });
      const customer = extractCustomer(lastMeta?.details);
      return res.json(
        asVendResponse({
          order,
          customer,
          token: order.vendToken.token,
          groups: order.vendToken.groups,
          reference: order.payment?.reference || `REF-${order.id.slice(0, 8)}`,
        })
      );
    }

    // Vend now
    const adapter = getAdapter(order.meter.brandCode);
    const reference = order.payment?.reference || `REF-${order.id.slice(0, 8)}`;
    const vend = await adapter.vend({
      meterNo: order.meter.meterNo,
      amount: order.amount,
      orderId: order.id,
      reference,
    });

    try {
  await prisma.vendToken.create({
    data: { orderId: order.id, token: vend.token, groups: vend.groups },
  });
  await prisma.order.update({ where: { id: order.id }, data: { status: 'vend_success' } });
} catch (e: any) {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    const existing = await prisma.vendToken.findUnique({ where: { orderId: order.id } });
    if (existing) {
      const lastMeta = await prisma.auditLog.findFirst({
        where: { orderId: order.id, action: 'ORDER_CUSTOMER_ATTACHED' },
        orderBy: { createdAt: 'desc' },
      });
      return res.json(
        asVendResponse({
          order: { ...order, status: 'vend_success' },
          customer: lastMeta?.details,
          token: existing.token,
          groups: existing.groups,
          reference: order.payment?.reference || `REF-${order.id.slice(0, 8)}`,
        })
      );
    }
  }
  throw e;
}

    const lastMeta = await prisma.auditLog.findFirst({
      where: { orderId: order.id, action: 'ORDER_CUSTOMER_ATTACHED' },
      orderBy: { createdAt: 'desc' },
    });

    const customer = extractCustomer(lastMeta?.details);
    const subject = `Electricity Token • ${order.meter.meterNo} • ${reference}`;
    // Silent email
    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;line-height:1.5">
        <h2>Electricity Token Purchase</h2>
        <p><b>Customer:</b> ${customer.customerName || order.user.email}</p>
        <p><b>Address:</b> ${customer.address || '-'}</p>
        <p><b>Meter No:</b> ${order.meter.meterNo} (${order.meter.brandCode})</p>
        <p><b>Amount:</b> ₦${order.amount.toLocaleString()}</p>
        <p><b>Charges:</b> ₦${NGN_CHARGE_FLAT.toLocaleString()}</p>
        <p><b>Fees (1.5%):</b> ₦${Math.round(order.amount * FEE_RATE).toLocaleString()}</p>
        <p><b>Token:</b> ${vend.groups}</p>
        <p><b>Units (kWh):</b> ${vend.unitsKwh}</p>
        <p><b>Reference:</b> ${reference}</p>
        <p>Date: ${new Date().toLocaleString()}</p>
      </div>`;
    void sendEmail(order.user.email, subject, html).catch(() => {});

    res.json(
      asVendResponse({
        order,
        customer,
        token: vend.token,
        groups: vend.groups,
        reference,
      })
    );
  } catch (err) {
    next(err);
  }
});

/** NEW: Purchase by payment reference (used by PaymentReturn page) */
router.post('/purchase-by-reference', authMiddleware, async (req, res, next) => {
  try {
    const { reference } = purchaseByRefSchema.parse(req.body);

    const payment = await prisma.payment.findUnique({
      where: { reference },
      include: { order: { include: { meter: true, payment: true, vendToken: true, user: true } } },
    });
    if (!payment?.order) return res.status(404).json({ error: { code: 'PAYMENT_NOT_FOUND', message: 'Payment not found' } });

    const order = payment.order;
    if (order.userId !== req.user!.id) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden' } });

    // If payment not yet marked success, finalize now
    if (payment.provider === 'mock' && payment.status !== 'success') {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: 'success' } });
      await prisma.order.update({ where: { id: order.id }, data: { status: 'paid' } });
      order.status = 'paid';
    } else if (payment.provider === 'paystack' && payment.status !== 'success') {
      const { verifyPaystack } = await import('../providers/paystack');
      const ok = await verifyPaystack(reference);
      await prisma.payment.update({ where: { id: payment.id }, data: { status: ok ? 'success' : 'failed' } });
      await prisma.order.update({ where: { id: order.id }, data: { status: ok ? 'paid' : 'pending' } });
      order.status = ok ? 'paid' : 'pending';
      if (!ok) return res.status(400).json({ error: { code: 'NOT_PAID', message: 'Payment not confirmed' } });
    }

    // If already vended, return existing
    if (order.vendToken) {
      const lastMeta = await prisma.auditLog.findFirst({
        where: { orderId: order.id, action: 'ORDER_CUSTOMER_ATTACHED' },
        orderBy: { createdAt: 'desc' },
      });
      const customer = extractCustomer(lastMeta?.details);
      return res.json(
        asVendResponse({
          order,
          customer,
          token: order.vendToken.token,
          groups: order.vendToken.groups,
          reference: payment.reference,
        })
      );
    }

    // Vend now
    const adapter = getAdapter(order.meter.brandCode);
    const vend = await adapter.vend({
      meterNo: order.meter.meterNo,
      amount: order.amount,
      orderId: order.id,
      reference: payment.reference,
    });

    try {
  await prisma.vendToken.create({
    data: { orderId: order.id, token: vend.token, groups: vend.groups },
  });
  await prisma.order.update({ where: { id: order.id }, data: { status: 'vend_success' } });
} catch (e: any) {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    const existing = await prisma.vendToken.findUnique({ where: { orderId: order.id } });
    if (existing) {
      const lastMeta = await prisma.auditLog.findFirst({
        where: { orderId: order.id, action: 'ORDER_CUSTOMER_ATTACHED' },
        orderBy: { createdAt: 'desc' },
      });
      const customer = extractCustomer(lastMeta?.details);
      return res.json(
        asVendResponse({
          order: { ...order, status: 'vend_success' },
          customer,
          token: existing.token,
          groups: existing.groups,
          reference: payment.reference,
        })
      );
    }
  }
  throw e;
}
    
    const lastMeta = await prisma.auditLog.findFirst({
      where: { orderId: order.id, action: 'ORDER_CUSTOMER_ATTACHED' },
      orderBy: { createdAt: 'desc' },
    });
    const customer = extractCustomer(lastMeta?.details);
    const subject = `Electricity Token • ${order.meter.meterNo} • ${payment.reference}`;
    // Silent email
    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;line-height:1.5">
        <h2>Electricity Token Purchase</h2>
        <p><b>Customer:</b> ${customer.customerName || order.user.email}</p>
        <p><b>Address:</b> ${customer.address || '-'}</p>
        <p><b>Meter No:</b> ${order.meter.meterNo} (${order.meter.brandCode})</p>
        <p><b>Amount:</b> ₦${order.amount.toLocaleString()}</p>
        <p><b>Charges:</b> ₦${NGN_CHARGE_FLAT.toLocaleString()}</p>
        <p><b>Fees (1.5%):</b> ₦${Math.round(order.amount * FEE_RATE).toLocaleString()}</p>
        <p><b>Token:</b> ${vend.groups}</p>
        <p><b>Units (kWh):</b> ${vend.unitsKwh}</p>
        <p><b>Reference:</b> ${payment.reference}</p>
        <p>Date: ${new Date().toLocaleString()}</p>
      </div>`;
    void sendEmail(order.user.email, subject, html).catch(() => {});

    res.json(
      asVendResponse({
        order,
        customer,
        token: vend.token,
        groups: vend.groups,
        reference: payment.reference,
      })
    );
  } catch (err) {
    next(err);
  }
});

/** Get orders (list) */
router.get('/', authMiddleware, async (req, res, next) => {
  try {
    const reference = (req.query.reference as string | undefined)?.trim();
    if (reference) {
      const payment = await prisma.payment.findUnique({
        where: { reference },
        include: { order: true },
      });
      if (!payment?.order || payment.order.userId !== req.user!.id) {
        return res.json({ items: [] });
      }
      return res.json({ items: [{ id: payment.order.id }] });
    }

    const orders = await prisma.order.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, status: true, total: true, createdAt: true },
    });
    res.json({ items: orders });
  } catch (err) {
    next(err);
  }
});

/** NEW: Get one order with token & details for TokenResult hydration */
router.get('/:id', authMiddleware, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const order = await prisma.order.findUnique({
      where: { id },
      include: { meter: true, payment: true, vendToken: true, user: true },
    });
    if (!order || order.userId !== req.user!.id) {
      return res.status(404).json({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } });
    }
    const lastMeta = await prisma.auditLog.findFirst({
      where: { orderId: order.id, action: 'ORDER_CUSTOMER_ATTACHED' },
      orderBy: { createdAt: 'desc' },
    });

    const customer = extractCustomer(lastMeta?.details);
    const resp = asVendResponse({
      order,
      customer,
      token: order.vendToken?.token || undefined,
      groups: order.vendToken?.groups || undefined,
      reference: order.payment?.reference || `REF-${order.id.slice(0, 8)}`,
    });
    res.json(resp);
  } catch (err) {
    next(err);
  }
});

// Resend token email for an order the current user owns (basic scope)
router.post('/:id/resend-email', authMiddleware, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const order = await prisma.order.findUnique({
      where: { id },
      include: { meter: true, vendToken: true, user: true, payment: true },
    });
    if (!order) return res.status(404).json({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } });
    if (order.userId !== req.user!.id) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    if (!order.vendToken) return res.status(400).json({ error: { code: 'NO_TOKEN', message: 'No token available for this order yet' } });

    const lastMeta = await prisma.auditLog.findFirst({
      where: { orderId: order.id, action: 'ORDER_CUSTOMER_ATTACHED' },
      orderBy: { createdAt: 'desc' },
    });

    const NGN_CHARGE_FLAT = 100;
    const FEE_RATE = 0.015;
    const customer = extractCustomer(lastMeta?.details);
    const subject = `Your Electricity Token (Resent) • ${order.meter.meterNo} • ${order.payment?.reference}`;
    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;line-height:1.5">
        <h2>Electricity Token Purchase</h2>
        <p><b>Customer:</b> ${customer.customerName || order.user.email}</p>
        <p><b>Address:</b> ${customer.address || '-'}</p>
        <p><b>Meter No:</b> ${order.meter.meterNo} (${order.meter.brandCode})</p>
        <p><b>Amount:</b> ₦${order.amount.toLocaleString()}</p>
        <p><b>Charges:</b> ₦${NGN_CHARGE_FLAT.toLocaleString()}</p>
        <p><b>Fees (1.5%):</b> ₦${Math.round(order.amount * FEE_RATE).toLocaleString()}</p>
        <p><b>Token:</b> ${order.vendToken.groups}</p>
        <p><b>Reference:</b> ${order.payment?.reference || `REF-${order.id.slice(0,8)}`}</p>
        <p>Date: ${new Date().toLocaleString()}</p>
      </div>`;

    await sendEmail(order.user.email, subject, html).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

