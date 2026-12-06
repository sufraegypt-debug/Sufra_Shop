-- Reversible rollback script for 20261206190000_admin_portal_upgrade
-- Run only if reverting this upgrade migration intentionally.

DROP TABLE IF EXISTS "AppSettings";
DROP TABLE IF EXISTS "AdminAudit";
DROP TABLE IF EXISTS "StockMovement";

ALTER TABLE "SentEmail"
  DROP CONSTRAINT IF EXISTS "SentEmail_adminUserId_fkey",
  DROP CONSTRAINT IF EXISTS "SentEmail_campaignId_fkey",
  DROP COLUMN IF EXISTS "updatedAt",
  DROP COLUMN IF EXISTS "retryCount",
  DROP COLUMN IF EXISTS "locale",
  DROP COLUMN IF EXISTS "audienceSource",
  DROP COLUMN IF EXISTS "fromAddress",
  DROP COLUMN IF EXISTS "subject",
  DROP COLUMN IF EXISTS "adminUserId",
  DROP COLUMN IF EXISTS "campaignId";

DROP TABLE IF EXISTS "EmailCampaign";

ALTER TABLE "EmailTemplate"
  DROP CONSTRAINT IF EXISTS "EmailTemplate_updatedById_fkey",
  DROP COLUMN IF EXISTS "updatedById",
  DROP COLUMN IF EXISTS "archivedAt",
  DROP COLUMN IF EXISTS "isMarketing",
  DROP COLUMN IF EXISTS "placeholders",
  DROP COLUMN IF EXISTS "bodyAr",
  DROP COLUMN IF EXISTS "bodyEn",
  DROP COLUMN IF EXISTS "subjectAr",
  DROP COLUMN IF EXISTS "subjectEn";

ALTER TABLE "Payment"
  DROP COLUMN IF EXISTS "reviewedAt",
  DROP COLUMN IF EXISTS "reviewedById",
  DROP COLUMN IF EXISTS "rejectionReason";

ALTER TABLE "OrderItem"
  DROP COLUMN IF EXISTS "updatedAt",
  DROP COLUMN IF EXISTS "createdAt",
  DROP COLUMN IF EXISTS "ingredientsSnapshot",
  DROP COLUMN IF EXISTS "discountSnapshotPiasters",
  DROP COLUMN IF EXISTS "unitPriceSnapshotPiasters",
  DROP COLUMN IF EXISTS "basePriceSnapshotPiasters",
  DROP COLUMN IF EXISTS "productNameAr",
  DROP COLUMN IF EXISTS "productNameEn";

ALTER TABLE "Order"
  DROP COLUMN IF EXISTS "statusTimeline",
  DROP COLUMN IF EXISTS "lastUpdatedById",
  DROP COLUMN IF EXISTS "stockReleasedAt",
  DROP COLUMN IF EXISTS "stockDeductedAt";

ALTER TABLE "CartItem"
  DROP COLUMN IF EXISTS "unitPricePiasters";

ALTER TABLE "ProductIngredient"
  DROP COLUMN IF EXISTS "updatedAt",
  DROP COLUMN IF EXISTS "createdAt",
  DROP COLUMN IF EXISTS "sortOrder",
  DROP COLUMN IF EXISTS "step",
  DROP COLUMN IF EXISTS "maxQuantity",
  DROP COLUMN IF EXISTS "minQuantity",
  DROP COLUMN IF EXISTS "defaultQuantity";

ALTER TABLE "Ingredient"
  DROP COLUMN IF EXISTS "deletedAt",
  DROP COLUMN IF EXISTS "archivedAt",
  DROP COLUMN IF EXISTS "status",
  DROP COLUMN IF EXISTS "lowStockThreshold",
  DROP COLUMN IF EXISTS "costPerUnitPiasters",
  DROP COLUMN IF EXISTS "unitPricePiasters",
  DROP COLUMN IF EXISTS "unitLabelAr",
  DROP COLUMN IF EXISTS "unitLabelEn",
  DROP COLUMN IF EXISTS "nameAr",
  DROP COLUMN IF EXISTS "nameEn";

ALTER TABLE "ProductImage"
  DROP COLUMN IF EXISTS "updatedAt",
  DROP COLUMN IF EXISTS "altAr",
  DROP COLUMN IF EXISTS "altEn",
  DROP COLUMN IF EXISTS "dominantColor",
  DROP COLUMN IF EXISTS "bytes",
  DROP COLUMN IF EXISTS "height",
  DROP COLUMN IF EXISTS "width";

ALTER TABLE "Product"
  DROP CONSTRAINT IF EXISTS "Product_updatedById_fkey",
  DROP COLUMN IF EXISTS "updatedById",
  DROP COLUMN IF EXISTS "deletedAt",
  DROP COLUMN IF EXISTS "archivedAt",
  DROP COLUMN IF EXISTS "status",
  DROP COLUMN IF EXISTS "visibility",
  DROP COLUMN IF EXISTS "tags",
  DROP COLUMN IF EXISTS "allergens",
  DROP COLUMN IF EXISTS "calories",
  DROP COLUMN IF EXISTS "packagingCostPiasters",
  DROP COLUMN IF EXISTS "costPerUnitPiasters",
  DROP COLUMN IF EXISTS "discountValuePiasters",
  DROP COLUMN IF EXISTS "basePricePiasters",
  DROP COLUMN IF EXISTS "cardBadgeAr",
  DROP COLUMN IF EXISTS "cardBadgeEn",
  DROP COLUMN IF EXISTS "prepNoteAr",
  DROP COLUMN IF EXISTS "prepNoteEn",
  DROP COLUMN IF EXISTS "longDescAr",
  DROP COLUMN IF EXISTS "longDescEn",
  DROP COLUMN IF EXISTS "shortDescAr",
  DROP COLUMN IF EXISTS "shortDescEn",
  DROP COLUMN IF EXISTS "sku",
  DROP COLUMN IF EXISTS "slugAr",
  DROP COLUMN IF EXISTS "slugEn",
  DROP COLUMN IF EXISTS "nameAr",
  DROP COLUMN IF EXISTS "nameEn";

ALTER TABLE "Category"
  DROP COLUMN IF EXISTS "deletedAt",
  DROP COLUMN IF EXISTS "archivedAt",
  DROP COLUMN IF EXISTS "status",
  DROP COLUMN IF EXISTS "nameAr";

ALTER TABLE "User"
  DROP COLUMN IF EXISTS "sessionVersion",
  DROP COLUMN IF EXISTS "twoFactorSecret",
  DROP COLUMN IF EXISTS "twoFactorEnabled",
  DROP COLUMN IF EXISTS "adminLocale",
  DROP COLUMN IF EXISTS "locale",
  DROP COLUMN IF EXISTS "consentHistory",
  DROP COLUMN IF EXISTS "consentUpdatedAt",
  DROP COLUMN IF EXISTS "marketingConsent";

DROP TYPE IF EXISTS "StockMovementReason";
DROP TYPE IF EXISTS "ProductVisibility";
DROP TYPE IF EXISTS "RecordStatus";
