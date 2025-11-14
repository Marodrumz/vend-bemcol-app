import PDFDocument from 'pdfkit';
import { Response } from 'express';

export function streamReceiptPDF(res: Response, opts: { brandName: string; tokenGroups: string; amount: number; fees: number; total: number; meterNo: string; orderId: string; reference?: string; }) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  doc.pipe(res);

  doc.fontSize(20).text(`${opts.brandName} - Token Receipt`, { align: 'center' });
  doc.moveDown();
  doc.fontSize(12).text(`Order: ${opts.orderId}`);
  if (opts.reference) doc.text(`Payment Ref: ${opts.reference}`);
  doc.text(`Meter: ${opts.meterNo}`);
  doc.text(`Amount: ₦${opts.amount / 100}`);
  doc.text(`Fees: ₦${opts.fees / 100}`);
  doc.text(`Total: ₦${opts.total / 100}`);
  doc.moveDown();

  doc.fontSize(18).text(`STS Token: ${opts.tokenGroups}`, { align: 'center' });
  doc.end();
}
