-- AlterTable
ALTER TABLE "ProductImage" ADD COLUMN     "cloudinaryPublicId" TEXT,
ADD COLUMN     "isPrimary" BOOLEAN NOT NULL DEFAULT false;
