INSERT INTO festa_lucilene.art (id, label, beer)
VALUES ('redmix', 'Red Mix', false)
ON CONFLICT (id) DO NOTHING;

UPDATE festa_lucilene.drinks
SET art = 'redmix'
WHERE lower(trim(name)) = 'red mix' AND art = 'fusion';
