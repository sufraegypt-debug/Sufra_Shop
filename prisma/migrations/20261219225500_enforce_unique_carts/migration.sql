-- Consolidate duplicate user carts before enforcing one cart per user.
WITH ranked AS (
  SELECT
    "id",
    FIRST_VALUE("id") OVER (
      PARTITION BY "userId"
      ORDER BY "createdAt", "id"
    ) AS "keeperId",
    ROW_NUMBER() OVER (
      PARTITION BY "userId"
      ORDER BY "createdAt", "id"
    ) AS "rowNumber"
  FROM "Cart"
  WHERE "userId" IS NOT NULL
)
UPDATE "CartItem" AS item
SET "cartId" = ranked."keeperId"
FROM ranked
WHERE item."cartId" = ranked."id"
  AND ranked."rowNumber" > 1;

WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "userId"
      ORDER BY "createdAt", "id"
    ) AS "rowNumber"
  FROM "Cart"
  WHERE "userId" IS NOT NULL
)
DELETE FROM "Cart" AS cart
USING ranked
WHERE cart."id" = ranked."id"
  AND ranked."rowNumber" > 1;

-- Consolidate duplicate guest carts before enforcing one cart per session.
WITH ranked AS (
  SELECT
    "id",
    FIRST_VALUE("id") OVER (
      PARTITION BY "sessionId"
      ORDER BY "createdAt", "id"
    ) AS "keeperId",
    ROW_NUMBER() OVER (
      PARTITION BY "sessionId"
      ORDER BY "createdAt", "id"
    ) AS "rowNumber"
  FROM "Cart"
  WHERE "sessionId" IS NOT NULL
)
UPDATE "CartItem" AS item
SET "cartId" = ranked."keeperId"
FROM ranked
WHERE item."cartId" = ranked."id"
  AND ranked."rowNumber" > 1;

WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "sessionId"
      ORDER BY "createdAt", "id"
    ) AS "rowNumber"
  FROM "Cart"
  WHERE "sessionId" IS NOT NULL
)
DELETE FROM "Cart" AS cart
USING ranked
WHERE cart."id" = ranked."id"
  AND ranked."rowNumber" > 1;

CREATE UNIQUE INDEX "Cart_userId_key" ON "Cart"("userId");
CREATE UNIQUE INDEX "Cart_sessionId_key" ON "Cart"("sessionId");
