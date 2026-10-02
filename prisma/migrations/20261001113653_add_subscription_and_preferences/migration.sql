-- CreateEnum
CREATE TYPE "IngredientCategory" AS ENUM ('PROTEIN', 'VEGETABLE', 'CARB', 'SAUCE', 'SPICE', 'DAIRY', 'OTHER');

-- CreateEnum
CREATE TYPE "DietaryTag" AS ENUM ('NONE', 'VEGETARIAN', 'VEGAN', 'NO_RED_MEAT', 'NO_SEAFOOD');

-- CreateEnum
CREATE TYPE "SubscriptionFrequency" AS ENUM ('WEEKLY', 'BIWEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'PAUSED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Ingredient" ADD COLUMN     "category" "IngredientCategory" NOT NULL DEFAULT 'OTHER';

-- CreateTable
CREATE TABLE "UserFoodPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dietaryTag" "DietaryTag" NOT NULL DEFAULT 'NONE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserFoodPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserDislikedIngredient" (
    "id" TEXT NOT NULL,
    "preferenceId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,

    CONSTRAINT "UserDislikedIngredient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserPreferredProtein" (
    "id" TEXT NOT NULL,
    "preferenceId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,

    CONSTRAINT "UserPreferredProtein_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "adultsCount" INTEGER NOT NULL,
    "kidsCount" INTEGER NOT NULL DEFAULT 0,
    "mealsPerWeek" INTEGER NOT NULL,
    "deliveryDayOfWeek" INTEGER NOT NULL,
    "frequency" "SubscriptionFrequency" NOT NULL DEFAULT 'WEEKLY',
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "addressId" TEXT NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "nextDeliveryDate" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionMealSelection" (
    "id" TEXT NOT NULL,
    "subscriptionPlanId" TEXT NOT NULL,
    "cycleDate" TIMESTAMP(3) NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "SubscriptionMealSelection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserFoodPreference_userId_key" ON "UserFoodPreference"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserDislikedIngredient_preferenceId_ingredientId_key" ON "UserDislikedIngredient"("preferenceId", "ingredientId");

-- CreateIndex
CREATE UNIQUE INDEX "UserPreferredProtein_preferenceId_ingredientId_key" ON "UserPreferredProtein"("preferenceId", "ingredientId");

-- CreateIndex
CREATE INDEX "SubscriptionPlan_userId_status_idx" ON "SubscriptionPlan"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionMealSelection_subscriptionPlanId_cycleDate_prod_key" ON "SubscriptionMealSelection"("subscriptionPlanId", "cycleDate", "productId");

-- CreateIndex
CREATE INDEX "Ingredient_category_idx" ON "Ingredient"("category");

-- AddForeignKey
ALTER TABLE "UserFoodPreference" ADD CONSTRAINT "UserFoodPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserDislikedIngredient" ADD CONSTRAINT "UserDislikedIngredient_preferenceId_fkey" FOREIGN KEY ("preferenceId") REFERENCES "UserFoodPreference"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserDislikedIngredient" ADD CONSTRAINT "UserDislikedIngredient_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPreferredProtein" ADD CONSTRAINT "UserPreferredProtein_preferenceId_fkey" FOREIGN KEY ("preferenceId") REFERENCES "UserFoodPreference"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPreferredProtein" ADD CONSTRAINT "UserPreferredProtein_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPlan" ADD CONSTRAINT "SubscriptionPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPlan" ADD CONSTRAINT "SubscriptionPlan_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "Address"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionMealSelection" ADD CONSTRAINT "SubscriptionMealSelection_subscriptionPlanId_fkey" FOREIGN KEY ("subscriptionPlanId") REFERENCES "SubscriptionPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionMealSelection" ADD CONSTRAINT "SubscriptionMealSelection_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
