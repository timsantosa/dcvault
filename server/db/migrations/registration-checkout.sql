-- Server startup calls schema.sync(). That creates registrationCheckouts when
-- the table is missing, including flow and a nullable userId. It does not
-- alter a table that already exists, and it does not add an index to purchases.
--
-- registrationCheckouts
-- Skip these two statements when the table is created by the new code.
-- Run them only if an older copy of the table is already there without flow.
-- Adding flow again fails with "Duplicate column name 'flow'".
--
-- ALTER TABLE registrationCheckouts
--   ADD COLUMN flow VARCHAR(255) NOT NULL DEFAULT 'registration';
--
-- ALTER TABLE registrationCheckouts
--   MODIFY COLUMN userId INT NULL;
--
-- purchases
-- Run this once. Sync will not add it. Multiple NULL paymentId values are
-- allowed. If it fails because two rows already share a payment id, leave the
-- index off. A retry of one payment still finds the existing row before inserting.

ALTER TABLE purchases
  ADD UNIQUE INDEX purchases_payment_id_unique (paymentId);
