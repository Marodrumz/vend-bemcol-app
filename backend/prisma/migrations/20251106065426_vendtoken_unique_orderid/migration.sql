-- DropForeignKey
ALTER TABLE "public"."VendToken" DROP CONSTRAINT "VendToken_orderId_fkey";

-- AddForeignKey
ALTER TABLE "VendToken" ADD CONSTRAINT "VendToken_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
