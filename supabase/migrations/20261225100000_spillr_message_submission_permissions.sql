
-- Allow the trusted Edge Function service role
-- to resolve inboxes and save anonymous messages.

GRANT SELECT ON public.inboxes
TO service_role;

GRANT INSERT ON public.messages
TO service_role;
