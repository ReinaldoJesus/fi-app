-- In-app release notes ("Novedades"): the newest one each person dismissed.
ALTER TABLE "User" ADD COLUMN "lastSeenRelease" TEXT;

-- "Reportar un problema"
CREATE TABLE "problem_reports" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "path" TEXT,
    "userAgent" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "problem_reports_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "problem_reports_status_createdAt_idx" ON "problem_reports"("status", "createdAt");
CREATE INDEX "problem_reports_userId_idx" ON "problem_reports"("userId");
ALTER TABLE "problem_reports" ADD CONSTRAINT "problem_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
