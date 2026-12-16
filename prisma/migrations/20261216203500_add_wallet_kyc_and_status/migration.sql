-- CreateEnum
CREATE TYPE "WalletStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'CLOSED');

-- CreateEnum
CREATE TYPE "WalletApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "WalletAccount" ADD COLUMN     "activatedAt" TIMESTAMP(3),
ADD COLUMN     "applicationId" TEXT,
ADD COLUMN     "status" "WalletStatus" NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE "WalletApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "WalletApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "nationalId" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3) NOT NULL,
    "governorate" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "street" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "frontImagePublicId" TEXT NOT NULL,
    "frontImageFormat" TEXT,
    "backImagePublicId" TEXT NOT NULL,
    "backImageFormat" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WalletApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WalletApplication_userId_idx" ON "WalletApplication"("userId");

-- CreateIndex
CREATE INDEX "WalletApplication_status_idx" ON "WalletApplication"("status");

-- CreateIndex
CREATE INDEX "WalletApplication_submittedAt_idx" ON "WalletApplication"("submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WalletAccount_applicationId_key" ON "WalletAccount"("applicationId");

-- AddForeignKey
ALTER TABLE "WalletAccount" ADD CONSTRAINT "WalletAccount_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "WalletApplication"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletApplication" ADD CONSTRAINT "WalletApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
