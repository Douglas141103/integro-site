-- Bar 56 was closed and its live event data were authorized for removal.
-- RESTRICT prevents implicit deletion of any objects outside this event.
DROP FUNCTION IF EXISTS public.festa_lucilene_api(text, text, jsonb) RESTRICT;
DROP FUNCTION IF EXISTS festa_lucilene.api(text, text, jsonb) RESTRICT;
DROP TABLE IF EXISTS festa_lucilene.orders RESTRICT;
DROP TABLE IF EXISTS festa_lucilene.stations, festa_lucilene.guests, festa_lucilene.drinks RESTRICT;
DROP TABLE IF EXISTS festa_lucilene.art RESTRICT;
DROP SCHEMA IF EXISTS festa_lucilene RESTRICT;
NOTIFY pgrst, 'reload schema';
