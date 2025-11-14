import { Router } from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../utils/auth';
import { getAdapter } from '../adapters/vending';

const prisma = new PrismaClient();
export const router = Router();

const creditSchema = z.object({
  orderId: z.string().min(10),
});

/**
 * POST /vending/credit
 * Body: { orderId }
 * Uses the order's vendToken + brand adapter to push the token into the meter.
 */
router.post('/credit', authMiddleware, async (req, res, next) => {
  try {
    const { orderId } = creditSchema.parse(req.body);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { meter: true, vendToken: true, user: true },
    });
    if (!order || order.userId !== req.user!.id) {
      return res.status(404).json({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } });
    }
    if (!order.vendToken?.token) {
      return res.status(400).json({ error: { code: 'NO_TOKEN', message: 'No vend token exists for this order' } });
    }

    const adapter = getAdapter(order.meter.brandCode);
    if (!adapter.sendToken) {
      return res.status(501).json({
        error: { code: 'SEND_TOKEN_UNSUPPORTED', message: `Adapter ${order.meter.brandCode} cannot send tokens remotely` },
      });
    }

    const out = await adapter.sendToken(order.meter.meterNo, order.vendToken.token);

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'SEND_TOKEN',
        entity: 'order',
        orderId: order.id,
        details: { brandCode: order.meter.brandCode, meterNo: order.meter.meterNo, ok: out.ok },
      },
    });

    return res.json({ ok: !!out.ok });
  } catch (err) {
    next(err);
  }
});
