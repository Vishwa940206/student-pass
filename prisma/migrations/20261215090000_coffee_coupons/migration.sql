-- CreateEnum
CREATE TYPE "MerchantStaffRole" AS ENUM ('ADMIN', 'STAFF');

-- CreateEnum
CREATE TYPE "CouponStatus" AS ENUM ('AVAILABLE', 'ASSIGNED', 'USED', 'EXPIRED', 'VOID');

-- CreateEnum
CREATE TYPE "CoffeePayer" AS ENUM ('INSTITUTION', 'STUDENT');

-- AlterTable
ALTER TABLE "Merchant" ADD COLUMN     "coffeePartner" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "MerchantStaff" ADD COLUMN     "merchantRole" "MerchantStaffRole" NOT NULL DEFAULT 'STAFF';

-- CreateTable
CREATE TABLE "CoffeeProduct" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoffeeProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoffeeSponsor" (
    "merchantId" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoffeeSponsor_pkey" PRIMARY KEY ("merchantId","institutionId")
);

-- CreateTable
CREATE TABLE "CouponImport" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "uploadedByName" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "imported" INTEGER NOT NULL,
    "duplicates" INTEGER NOT NULL,
    "invalid" INTEGER NOT NULL,
    "byInstitution" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CouponImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Coupon" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "importId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "codeEnc" TEXT NOT NULL,
    "codeLast4" TEXT NOT NULL,
    "productId" TEXT,
    "discountBps" INTEGER NOT NULL DEFAULT 2500,
    "expiresAt" TIMESTAMP(3),
    "status" "CouponStatus" NOT NULL DEFAULT 'AVAILABLE',
    "assignedToId" TEXT,
    "assignedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CouponQrToken" (
    "id" TEXT NOT NULL,
    "couponId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "scannedAt" TIMESTAMP(3),
    "scannedById" TEXT,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CouponQrToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoffeeRedemption" (
    "id" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "couponId" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "staffName" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "discountBps" INTEGER NOT NULL,
    "discountCents" INTEGER NOT NULL,
    "payableCents" INTEGER NOT NULL,
    "payer" "CoffeePayer" NOT NULL,
    "day" DATE NOT NULL,
    "settlementId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoffeeRedemption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoffeeSettlement" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "redemptions" INTEGER NOT NULL DEFAULT 0,
    "grossCents" INTEGER NOT NULL DEFAULT 0,
    "discountCents" INTEGER NOT NULL DEFAULT 0,
    "payableCents" INTEGER NOT NULL DEFAULT 0,
    "finalizedAt" TIMESTAMP(3),
    "finalizedById" TEXT,
    "finalizedByName" TEXT,
    "disputedAt" TIMESTAMP(3),
    "disputeNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoffeeSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoffeePayment" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "paidOn" DATE NOT NULL,
    "reference" TEXT NOT NULL,
    "note" TEXT,
    "recordedById" TEXT NOT NULL,
    "recordedByName" TEXT NOT NULL,
    "confirmedAt" TIMESTAMP(3),
    "confirmedById" TEXT,
    "confirmedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoffeePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoffeeAdjustment" (
    "id" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdByName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoffeeAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoffeeAudit" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "institutionId" TEXT,
    "actorId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityId" TEXT,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoffeeAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CoffeeProduct_merchantId_name_key" ON "CoffeeProduct"("merchantId", "name");

-- CreateIndex
CREATE INDEX "CouponImport_merchantId_createdAt_idx" ON "CouponImport"("merchantId", "createdAt");

-- CreateIndex
CREATE INDEX "Coupon_merchantId_institutionId_status_idx" ON "Coupon"("merchantId", "institutionId", "status");

-- CreateIndex
CREATE INDEX "Coupon_assignedToId_status_idx" ON "Coupon"("assignedToId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Coupon_merchantId_codeHash_key" ON "Coupon"("merchantId", "codeHash");

-- CreateIndex
CREATE UNIQUE INDEX "CouponQrToken_tokenHash_key" ON "CouponQrToken"("tokenHash");

-- CreateIndex
CREATE INDEX "CouponQrToken_couponId_expiresAt_idx" ON "CouponQrToken"("couponId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "CoffeeRedemption_ref_key" ON "CoffeeRedemption"("ref");

-- CreateIndex
CREATE UNIQUE INDEX "CoffeeRedemption_idempotencyKey_key" ON "CoffeeRedemption"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "CoffeeRedemption_couponId_key" ON "CoffeeRedemption"("couponId");

-- CreateIndex
CREATE INDEX "CoffeeRedemption_merchantId_institutionId_day_idx" ON "CoffeeRedemption"("merchantId", "institutionId", "day");

-- CreateIndex
CREATE INDEX "CoffeeRedemption_studentId_createdAt_idx" ON "CoffeeRedemption"("studentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CoffeeSettlement_merchantId_institutionId_day_key" ON "CoffeeSettlement"("merchantId", "institutionId", "day");

-- CreateIndex
CREATE INDEX "CoffeePayment_merchantId_institutionId_paidOn_idx" ON "CoffeePayment"("merchantId", "institutionId", "paidOn");

-- CreateIndex
CREATE INDEX "CoffeeAudit_merchantId_createdAt_idx" ON "CoffeeAudit"("merchantId", "createdAt");

-- AddForeignKey
ALTER TABLE "CoffeeProduct" ADD CONSTRAINT "CoffeeProduct_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeSponsor" ADD CONSTRAINT "CoffeeSponsor_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeSponsor" ADD CONSTRAINT "CoffeeSponsor_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CouponImport" ADD CONSTRAINT "CouponImport_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_importId_fkey" FOREIGN KEY ("importId") REFERENCES "CouponImport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_productId_fkey" FOREIGN KEY ("productId") REFERENCES "CoffeeProduct"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "StudentProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CouponQrToken" ADD CONSTRAINT "CouponQrToken_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeRedemption" ADD CONSTRAINT "CoffeeRedemption_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeRedemption" ADD CONSTRAINT "CoffeeRedemption_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeRedemption" ADD CONSTRAINT "CoffeeRedemption_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeRedemption" ADD CONSTRAINT "CoffeeRedemption_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeRedemption" ADD CONSTRAINT "CoffeeRedemption_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "MerchantLocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeRedemption" ADD CONSTRAINT "CoffeeRedemption_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "CoffeeSettlement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeSettlement" ADD CONSTRAINT "CoffeeSettlement_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeSettlement" ADD CONSTRAINT "CoffeeSettlement_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeePayment" ADD CONSTRAINT "CoffeePayment_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeePayment" ADD CONSTRAINT "CoffeePayment_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoffeeAdjustment" ADD CONSTRAINT "CoffeeAdjustment_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "CoffeeSettlement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CoffeeProduct" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CoffeeSponsor" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CouponImport" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Coupon" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CouponQrToken" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CoffeeRedemption" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CoffeeSettlement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CoffeePayment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CoffeeAdjustment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CoffeeAudit" ENABLE ROW LEVEL SECURITY;
