do $roster$
declare
  routine regprocedure;
  original_definition text;
  new_definition text;
  deleted_count integer;
begin
  perform 1 from private.egg_bot_control where id for update;
  if not found or (select count(*) from private.egg_bots) <> 140
    or (select count(*) from private.egg_bots where id between 1 and 140) <> 140
    or (select count(*) from private.egg_bots where id between 71 and 140 and next_login_at = 'infinity' and not is_online) <> 70 then
    raise exception 'Roster changed before pruning';
  end if;

  -- The worker takes the same control-row lock before claiming or committing a batch.
  foreach routine in array array[
    'public.box_bot_tick(text,text,uuid,text,jsonb)'::regprocedure,
    'private.egg_bot_sessions(timestamptz,timestamptz)'::regprocedure,
    'private.egg_bot_push_snapshot(timestamptz)'::regprocedure,
    'public.box_egg_bot_push(uuid,integer,uuid)'::regprocedure
  ] loop
    original_definition := pg_get_functiondef(routine);
    new_definition := replace(original_definition, 'between 1 and 70', 'between 1 and 35');
    if routine = 'public.box_bot_tick(text,text,uuid,text,jsonb)'::regprocedure then
      if position('sharded-v1' in original_definition) = 0 or position('jsonb_array_length(p_results)<>70' in original_definition) = 0 then
        raise exception 'Unknown worker batch protocol';
      end if;
      new_definition := replace(new_definition, '<>70', '<>35');
    elsif routine = 'public.box_egg_bot_push(uuid,integer,uuid)'::regprocedure then
      new_definition := replace(original_definition, 'p_bot not between 1 and 140', 'p_bot not between 1 and 35');
    end if;
    if original_definition = new_definition or new_definition ~ '\m(70|140)\M' then
      raise exception 'Unexpected roster limit in %', routine;
    end if;
    execute new_definition;
  end loop;
  update private.egg_bot_control set lease = null, lease_until = null where id;
  delete from private.egg_bot_ledger where bot_id between 36 and 140;
  delete from private.egg_bot_balance_adjustments where bot_id between 36 and 140;
  -- Deleting the characters also deletes their per-game checkpoints through the existing FK.
  delete from private.egg_bots where id between 36 and 140;
  get diagnostics deleted_count = row_count;
  if deleted_count <> 105 or (select count(*) from private.egg_bots where id between 1 and 35) <> 35 then
    raise exception 'Unexpected roster after pruning';
  end if;
end $roster$;
