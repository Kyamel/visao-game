-- Turns `auth_sessions` into the refresh-token table.
--
-- `revoked_at` alone cannot tell a rotation apart from a deliberate logout, and
-- the refresh flow has to: a rotated token replayed by a racing request is
-- harmless, while a rotated token replayed later means it leaked.
-- `replaced_by_id` is that discriminator — it is set only by rotation.
ALTER TABLE `auth_sessions` ADD `revoked_at` text;--> statement-breakpoint
ALTER TABLE `auth_sessions` ADD `replaced_by_id` text;--> statement-breakpoint

-- Existing rows hold opaque session tokens, which the new flow never presents
-- as refresh tokens. They would linger unusable until their 30-day expiry.
-- Everyone signs in again once.
DELETE FROM `auth_sessions`;
