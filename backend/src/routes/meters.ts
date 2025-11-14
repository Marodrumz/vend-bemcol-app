// backend/src/routes/meters.ts
import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../utils/auth';
import { getAdapter } from '../adapters/vending';

export const router = Router();

const verifySchema = z.object({
  brandCode: z.enum(['HEXING', 'STRON']),
  meterNo: z.string().min(5),
});

router.post('/verify', authMiddleware, async (req, res, next) => {
  try {
    const { brandCode, meterNo } = verifySchema.parse(req.body);
    const adapter = getAdapter(brandCode);

    // Some adapters implement verify(meterNo: string),
    // others implement verify({ meterNo: string }).
    // Call the right shape based on brand, and also retry the alternative just in case.
    let out: any;
    try {
      out =
        brandCode === 'STRON'
          ? await (adapter as any).verify({ meterNo })
          : await (adapter as any).verify(meterNo);
    } catch {
      // Fallback to the opposite call signature
      try {
        out =
          brandCode === 'STRON'
            ? await (adapter as any).verify(meterNo)
            : await (adapter as any).verify({ meterNo });
      } catch (e2) {
        return next(e2);
      }
    }

    // Normalise success flag across adapters ({ok} vs {found})
    const ok = Boolean(out?.ok ?? out?.found);
    if (!ok) {
      return res
        .status(404)
        .json({ error: { code: 'METER_NOT_FOUND', message: out?.message || 'Meter not found' } });
    }

    // Normalise payload shape
    const customer =
      out?.customer ??
      (out?.customerName ? { customerName: out.customerName as string } : undefined);

    res.json({
      ok: true,
      meterNo: (out?.meterNo as string) || meterNo,
      customer,
      brandCode,
    });
  } catch (e) {
    next(e);
  }
});
