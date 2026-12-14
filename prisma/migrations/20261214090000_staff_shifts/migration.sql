-- AlterEnum
ALTER TYPE "StaffRole" ADD VALUE 'HR';

-- CreateTable
CREATE TABLE "StaffShift" (
    "userId" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "days" INTEGER[],
    "note" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "StaffShift_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "ShiftChange" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "staffName" TEXT NOT NULL,
    "changedById" TEXT,
    "changedByName" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShiftChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShiftChange_institutionId_createdAt_idx" ON "ShiftChange"("institutionId", "createdAt");

-- AddForeignKey
ALTER TABLE "StaffShift" ADD CONSTRAINT "StaffShift_userId_fkey" FOREIGN KEY ("userId") REFERENCES "InstitutionStaff"("userId") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "StaffShift" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ShiftChange" ENABLE ROW LEVEL SECURITY;
