import { PrismaClient, Role, DiscountType, CustomizationType } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Sufra database...");

  // 1. Create Admin & Default Test User
  const passwordHash = await bcrypt.hash("Admin123!", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@sufra.site" },
    update: {},
    create: {
      fullName: "Sufra Admin",
      email: "admin@sufra.site",
      phone: "+201000000000",
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const customerPasswordHash = await bcrypt.hash("Customer123!", 10);
  const customer = await prisma.user.upsert({
    where: { email: "customer@sufra.site" },
    update: {},
    create: {
      fullName: "Ahmed Hassan",
      email: "customer@sufra.site",
      phone: "+201234567890",
      passwordHash: customerPasswordHash,
      role: Role.CUSTOMER,
    },
  });

  console.log("Users created:", { admin: admin.email, customer: customer.email });

  // 2. Create Categories
  const categoryMealKits = await prisma.category.upsert({
    where: { slug: "meal-kits" },
    update: {},
    create: {
      name: "Meal Kits",
      slug: "meal-kits",
      description: "Egyptian authentic ready-to-cook meal kits with pre-measured ingredients.",
      imageUrl: "/Meal.svg",
      isActive: true,
    },
  });

  const categoryPasta = await prisma.category.upsert({
    where: { slug: "pasta" },
    update: {},
    create: {
      name: "Pasta & Béchamel",
      slug: "pasta",
      description: "Classic Egyptian pasta bakes and casseroles.",
      imageUrl: "/Meal.svg",
      isActive: true,
    },
  });

  console.log("Categories created.");

  // 3. Create Ingredients
  const meat = await prisma.ingredient.create({
    data: {
      name: "Fresh Minced Beef",
      description: "Premium Egyptian minced beef 100% natural.",
      unit: "g",
      stockQuantity: 5000, // 5000g in stock
      shelfLifeDays: 3,
      isActive: true,
    },
  });

  const pasta = await prisma.ingredient.create({
    data: {
      name: "Penne Pasta",
      description: "Quality Penne pasta.",
      unit: "g",
      stockQuantity: 10000,
      shelfLifeDays: 180,
      isActive: true,
    },
  });

  const bachamelSauce = await prisma.ingredient.create({
    data: {
      name: "Béchamel Sauce",
      description: "Rich creamy butter & milk Béchamel sauce mix.",
      unit: "ml",
      stockQuantity: 8000,
      shelfLifeDays: 4,
      isActive: true,
    },
  });

  const spices = await prisma.ingredient.create({
    data: {
      name: "Sufra Egyptian Spice Mix",
      description: "Authentic spice blend.",
      unit: "g",
      stockQuantity: 2000,
      shelfLifeDays: 90,
      isActive: true,
    },
  });

  console.log("Ingredients created.");

  // 4. Create Product: Featured Bachamel
  const bachamelProduct = await prisma.product.upsert({
    where: { slug: "bachamel-ready-to-cook" },
    update: {
      recipeVideoProvider: "YOUTUBE",
      recipeVideoId: "dQw4w9WgXcQ",
      recipeImageUrl: "/Resepy.png",
    },
    create: {
      categoryId: categoryMealKits.id,
      name: "Bachamel",
      slug: "bachamel-ready-to-cook",
      shortDescription: "Prepare authentic Egyptian Penne Béchamel in your kitchen in 35 minutes.",
      description: "Complete ready-to-cook meal kit for classic Penne Béchamel. Includes fresh minced beef, Penne pasta, house Béchamel sauce, and authentic spice mix.",
      basePrice: 212.0,
      discountType: DiscountType.FIXED,
      discountValue: 87.0,
      discountedPrice: 125.0,
      imageUrl: "/Meal.svg",
      prepTime: 35,
      servingsDefault: 2,
      isFeatured: true,
      isActive: true,
      recipeVideoProvider: "YOUTUBE",
      recipeVideoId: "dQw4w9WgXcQ",
      recipeImageUrl: "/Resepy.png",
    },
  });

  // Link Product Ingredients
  await prisma.productIngredient.createMany({
    data: [
      { productId: bachamelProduct.id, ingredientId: meat.id, quantity: 125, unit: "g", isRequired: true },
      { productId: bachamelProduct.id, ingredientId: pasta.id, quantity: 250, unit: "g", isRequired: true },
      { productId: bachamelProduct.id, ingredientId: bachamelSauce.id, quantity: 500, unit: "ml", isRequired: true },
      { productId: bachamelProduct.id, ingredientId: spices.id, quantity: 20, unit: "g", isRequired: true },
    ],
  });

  // 5. Create Customization Groups & Options
  const comboGroup = await prisma.customizationGroup.create({
    data: {
      name: "Combo Addon",
      type: CustomizationType.SINGLE,
      isRequired: false,
      options: {
        create: [
          { name: "No Drink", priceModifier: 0 },
          { name: "V-Cola Can (330ml)", priceModifier: 15 },
        ],
      },
    },
  });

  await prisma.productCustomizationGroup.create({
    data: {
      productId: bachamelProduct.id,
      groupId: comboGroup.id,
    },
  });

  console.log("Featured Bachamel product & customization options created.");

  // 6. Seed Partnership Types
  const partnershipTypes = [
    {
      key: "EMPLOYEE_PERKS" as const,
      name: "Employee Perks (B2B)",
      description: "For companies that want to offer Sufra meal kits as an employee benefit.",
      displayOrder: 1,
    },
    {
      key: "STUDENT_HOUSING_UNIVERSITIES" as const,
      name: "Student Housing & Universities",
      description: "For universities, student housing, and educational communities.",
      displayOrder: 2,
    },
    {
      key: "HOSPITALITY_HOTELS" as const,
      name: "Hospitality & Hotels",
      description: "For hotels, serviced apartments, and accommodation providers.",
      displayOrder: 3,
    },
    {
      key: "RETAIL_SUPERMARKETS" as const,
      name: "Retail & Supermarkets",
      description: "For supermarkets, grocery retailers, and retail distribution.",
      displayOrder: 4,
    },
    {
      key: "RESIDENTIAL_COMMUNITIES" as const,
      name: "Residential Communities",
      description: "For compounds, residential communities, and property developers.",
      displayOrder: 5,
    },
    {
      key: "CORPORATE_WORKPLACE" as const,
      name: "Corporate & Workplace",
      description: "For offices, corporate communities, and business campuses.",
      displayOrder: 6,
    },
    {
      key: "STRATEGIC_DISTRIBUTION" as const,
      name: "Strategic & Distribution Partners",
      description: "For distribution, logistics, expansion, and ecosystem access.",
      displayOrder: 7,
    },
  ];

  for (const pt of partnershipTypes) {
    await prisma.partnershipType.upsert({
      where: { key: pt.key },
      update: {
        name: pt.name,
        description: pt.description,
        displayOrder: pt.displayOrder,
      },
      create: {
        key: pt.key,
        name: pt.name,
        description: pt.description,
        displayOrder: pt.displayOrder,
      },
    });
  }

  console.log("Partnership types seeded successfully.");
  console.log("Database seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
