-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "providerOrderId" TEXT;

-- CreateIndex
CREATE INDEX "Payment_provider_providerOrderId_idx" ON "Payment"("provider", "providerOrderId");