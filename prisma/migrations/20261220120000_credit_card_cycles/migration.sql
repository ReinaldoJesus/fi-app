-- Credit cards: statement closing and payment days; purchases in installments.
ALTER TABLE "fin_accounts" ADD COLUMN "closingDay" INTEGER;
ALTER TABLE "fin_accounts" ADD COLUMN "dueDay" INTEGER;
ALTER TABLE "transactions" ADD COLUMN "installments" INTEGER;
