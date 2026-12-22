-- Accounts that receive a temporary password must set their own on first login.
-- Existing accounts are not affected.
ALTER TABLE "User" ADD COLUMN "debeCambiarClave" BOOLEAN NOT NULL DEFAULT false;
