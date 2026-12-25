
-- SPILLR PHASE 1
-- Permissions for authenticated creator inbox operations.
--
-- These grants are for the trusted service_role only.
-- Anonymous visitors do not receive direct table access.

GRANT SELECT, UPDATE, DELETE
ON public.messages
TO service_role;

-- Inbox SELECT was already granted by the previous
-- message submission permissions migration.
-- No additional inbox permissions are needed here.
