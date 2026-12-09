-- Additive migration for Sufra Admin Portal Upgrade (Sections 3-16)
-- All changes are additive and paired with rollback.sql.

-- 1. Extend Role enum (Postgres additive)
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'OWNER';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'MANAGER';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SUPPORT';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ANALYST';

-- 2. New Enums
DO $$ BEGIN
  CREATE TYPE "RecordStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED', 'DELETED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ProductVisibility" AS ENUM ('VISIBLE', 'HIDDEN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "StockMovementReason" AS ENUM (
    'ORDER_CONFIRM',
    'ORDER_CANCEL_RELEASE',
    'ORDER_REFUND_RELEASE',
    'MANUAL_RECEIVE',
    'MANUAL_CORRECTION',
    'MANUAL_WASTE'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Extend User table
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "marketingConsent" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "consentUpdatedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "consentHistory" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "locale" TEXT NOT NULL DEFAULT 'ar',
  ADD COLUMN IF NOT EXISTS "adminLocale" TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "twoFactorSecret" TEXT,
  ADD COLUMN IF NOT EXISTS "sessionVersion" INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS "User_marketingConsent_idx" ON "User"("marketingConsent");
CREATE INDEX IF NOT EXISTS "User_createdAt_idx" ON "User"("createdAt");

-- 4. Extend Category table
ALTER TABLE "Category"
  ADD COLUMN IF NOT EXISTS "nameAr" TEXT,
  ADD COLUMN IF NOT EXISTS "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Category_status_idx" ON "Category"("status");

-- 5. Extend Product table
ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "nameEn" TEXT,
  ADD COLUMN IF NOT EXISTS "nameAr" TEXT,
  ADD COLUMN IF NOT EXISTS "slugEn" TEXT,
  ADD COLUMN IF NOT EXISTS "slugAr" TEXT,
  ADD COLUMN IF NOT EXISTS "sku" TEXT,
  ADD COLUMN IF NOT EXISTS "shortDescEn" TEXT,
  ADD COLUMN IF NOT EXISTS "shortDescAr" TEXT,
  ADD COLUMN IF NOT EXISTS "longDescEn" TEXT,
  ADD COLUMN IF NOT EXISTS "longDescAr" TEXT,
  ADD COLUMN IF NOT EXISTS "prepNoteEn" TEXT,
  ADD COLUMN IF NOT EXISTS "prepNoteAr" TEXT,
  ADD COLUMN IF NOT EXISTS "cardBadgeEn" TEXT,
  ADD COLUMN IF NOT EXISTS "cardBadgeAr" TEXT,
  ADD COLUMN IF NOT EXISTS "basePricePiasters" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "discountValuePiasters" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "costPerUnitPiasters" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "packagingCostPiasters" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "calories" INTEGER,
  ADD COLUMN IF NOT EXISTS "allergens" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "visibility" "ProductVisibility" NOT NULL DEFAULT 'VISIBLE',
  ADD COLUMN IF NOT EXISTS "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "updatedById" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Product_sku_key" ON "Product"("sku");
CREATE INDEX IF NOT EXISTS "Product_status_idx" ON "Product"("status");
CREATE INDEX IF NOT EXISTS "Product_visibility_idx" ON "Product"("visibility");

DO $$ BEGIN
  ALTER TABLE "Product"
    ADD CONSTRAINT "Product_updatedById_fkey"
    FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 6. Extend ProductImage table
ALTER TABLE "ProductImage"
  ADD COLUMN IF NOT EXISTS "width" INTEGER,
  ADD COLUMN IF NOT EXISTS "height" INTEGER,
  ADD COLUMN IF NOT EXISTS "bytes" INTEGER,
  ADD COLUMN IF NOT EXISTS "dominantColor" TEXT,
  ADD COLUMN IF NOT EXISTS "altEn" TEXT,
  ADD COLUMN IF NOT EXISTS "altAr" TEXT,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 7. Extend Ingredient table
ALTER TABLE "Ingredient"
  ADD COLUMN IF NOT EXISTS "nameEn" TEXT,
  ADD COLUMN IF NOT EXISTS "nameAr" TEXT,
  ADD COLUMN IF NOT EXISTS "unitLabelEn" TEXT,
  ADD COLUMN IF NOT EXISTS "unitLabelAr" TEXT,
  ADD COLUMN IF NOT EXISTS "unitPricePiasters" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "costPerUnitPiasters" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "lowStockThreshold" DECIMAL(10,3) NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Ingredient_status_idx" ON "Ingredient"("status");

-- 8. Extend ProductIngredient table
ALTER TABLE "ProductIngredient"
  ADD COLUMN IF NOT EXISTS "defaultQuantity" DECIMAL(10,3) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "minQuantity" DECIMAL(10,3) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "maxQuantity" DECIMAL(10,3) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "step" DECIMAL(10,3) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 9. Extend CartItem table
ALTER TABLE "CartItem"
  ADD COLUMN IF NOT EXISTS "unitPricePiasters" INTEGER NOT NULL DEFAULT 0;

-- 10. Extend Order & OrderItem tables
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "stockDeductedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "stockReleasedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "lastUpdatedById" TEXT,
  ADD COLUMN IF NOT EXISTS "statusTimeline" JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE "OrderItem"
  ADD COLUMN IF NOT EXISTS "productNameEn" TEXT,
  ADD COLUMN IF NOT EXISTS "productNameAr" TEXT,
  ADD COLUMN IF NOT EXISTS "basePriceSnapshotPiasters" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "unitPriceSnapshotPiasters" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "discountSnapshotPiasters" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "ingredientsSnapshot" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 11. Extend Payment table
ALTER TABLE "Payment"
  ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewedById" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3);

-- 12. Create StockMovement table
CREATE TABLE IF NOT EXISTS "StockMovement" (
  "id" TEXT NOT NULL,
  "ingredientId" TEXT NOT NULL,
  "orderId" TEXT,
  "orderItemId" TEXT,
  "delta" DECIMAL(12,3) NOT NULL,
  "balanceAfter" DECIMAL(12,3) NOT NULL,
  "reason" "StockMovementReason" NOT NULL,
  "note" TEXT,
  "adminUserId" TEXT,
  "idempotencyKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StockMovement_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "StockMovement_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "StockMovement_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "StockMovement_idempotencyKey_key" ON "StockMovement"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "StockMovement_ingredientId_idx" ON "StockMovement"("ingredientId");
CREATE INDEX IF NOT EXISTS "StockMovement_orderId_idx" ON "StockMovement"("orderId");
CREATE INDEX IF NOT EXISTS "StockMovement_createdAt_idx" ON "StockMovement"("createdAt");

-- 13. Extend EmailTemplate + Create EmailCampaign + Extend SentEmail
ALTER TABLE "EmailTemplate"
  ADD COLUMN IF NOT EXISTS "subjectEn" TEXT,
  ADD COLUMN IF NOT EXISTS "subjectAr" TEXT,
  ADD COLUMN IF NOT EXISTS "bodyEn" TEXT,
  ADD COLUMN IF NOT EXISTS "bodyAr" TEXT,
  ADD COLUMN IF NOT EXISTS "placeholders" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "isMarketing" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "updatedById" TEXT;

DO $$ BEGIN
  ALTER TABLE "EmailTemplate"
    ADD CONSTRAINT "EmailTemplate_updatedById_fkey"
    FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "EmailCampaign" (
  "id" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "adminUserId" TEXT,
  "audienceSource" TEXT NOT NULL,
  "audienceFilter" JSONB,
  "totalRecipients" INTEGER NOT NULL DEFAULT 0,
  "sentCount" INTEGER NOT NULL DEFAULT 0,
  "failedCount" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmailCampaign_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EmailCampaign_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "EmailTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "EmailCampaign_templateId_idx" ON "EmailCampaign"("templateId");
CREATE INDEX IF NOT EXISTS "EmailCampaign_createdAt_idx" ON "EmailCampaign"("createdAt");

ALTER TABLE "SentEmail"
  ADD COLUMN IF NOT EXISTS "campaignId" TEXT,
  ADD COLUMN IF NOT EXISTS "adminUserId" TEXT,
  ADD COLUMN IF NOT EXISTS "subject" TEXT,
  ADD COLUMN IF NOT EXISTS "fromAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "audienceSource" TEXT,
  ADD COLUMN IF NOT EXISTS "locale" TEXT NOT NULL DEFAULT 'ar',
  ADD COLUMN IF NOT EXISTS "retryCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS "SentEmail_campaignId_idx" ON "SentEmail"("campaignId");
CREATE INDEX IF NOT EXISTS "SentEmail_createdAt_idx" ON "SentEmail"("createdAt");

DO $$ BEGIN
  ALTER TABLE "SentEmail"
    ADD CONSTRAINT "SentEmail_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "EmailCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "SentEmail"
    ADD CONSTRAINT "SentEmail_adminUserId_fkey"
    FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 14. Create AdminAudit table (append-only log)
CREATE TABLE IF NOT EXISTS "AdminAudit" (
  "id" TEXT NOT NULL,
  "adminUserId" TEXT,
  "adminName" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "beforeJson" JSONB,
  "afterJson" JSONB,
  "ip" TEXT,
  "userAgent" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdminAudit_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AdminAudit_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "AdminAudit_adminUserId_idx" ON "AdminAudit"("adminUserId");
CREATE INDEX IF NOT EXISTS "AdminAudit_entityType_entityId_idx" ON "AdminAudit"("entityType", "entityId");
CREATE INDEX IF NOT EXISTS "AdminAudit_action_idx" ON "AdminAudit"("action");
CREATE INDEX IF NOT EXISTS "AdminAudit_createdAt_idx" ON "AdminAudit"("createdAt");

-- 15. Create AppSettings table
CREATE TABLE IF NOT EXISTS "AppSettings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "transactionalFromEmail" TEXT NOT NULL DEFAULT 'support@sufra.site',
  "transactionalFromName" TEXT NOT NULL DEFAULT 'Sufra',
  "transactionalReplyTo" TEXT NOT NULL DEFAULT 'support@sufra.site',
  "marketingFromEmail" TEXT NOT NULL DEFAULT 'hello@sufra.site',
  "marketingFromName" TEXT NOT NULL DEFAULT 'Sufra',
  "ceoEmail" TEXT NOT NULL DEFAULT 'ceo@sufra.site',
  "supportDomainVerified" BOOLEAN NOT NULL DEFAULT false,
  "helloDomainVerified" BOOLEAN NOT NULL DEFAULT false,
  "dmarcPolicy" TEXT NOT NULL DEFAULT 'v=DMARC1; p=none; rua=mailto:support@sufra.site',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppSettings_pkey" PRIMARY KEY ("id")
);
