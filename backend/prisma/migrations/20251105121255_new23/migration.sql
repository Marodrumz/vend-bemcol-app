-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "customerInfo" JSONB,
ADD COLUMN     "kwh" DECIMAL(10,2);
