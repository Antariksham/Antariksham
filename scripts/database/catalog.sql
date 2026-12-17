-- Only metadata. Never log these rows (function bodies can contain secrets).
with relations as (
  select * from pg_class where relnamespace = 'public'::regnamespace
    and relkind in ('r','p','v','m','f','S','i','I','c')
)
select 'relation', relname::text, jsonb_build_array(
    relkind, relowner, relacl, relrowsecurity, relforcerowsecurity, reloptions,
    case when relkind in ('v','m') then pg_get_viewdef(oid)
         when relkind in ('i','I') then pg_get_indexdef(oid) end
)::text from relations
union all
select 'column', format('%I.%I', r.relname, a.attname), jsonb_build_array(
    attnum, format_type(atttypid, atttypmod), attnotnull, attidentity,
    attgenerated, attcollation, attacl, pg_get_expr(d.adbin, d.adrelid)
)::text from relations r join pg_attribute a on a.attrelid = r.oid
left join pg_attrdef d on d.adrelid = r.oid and d.adnum = a.attnum
where a.attnum > 0 and not a.attisdropped
union all
select 'constraint', format('%s.%I', conrelid::regclass, conname),
       pg_get_constraintdef(oid)
from pg_constraint where connamespace = 'public'::regnamespace
union all
select 'routine', oid::regprocedure::text,
       jsonb_build_array(proowner, proacl, pg_get_functiondef(oid))::text
from pg_proc where pronamespace = 'public'::regnamespace and prokind <> 'a'
union all
select 'trigger', format('%s.%I', tgrelid::regclass, tgname),
       jsonb_build_array(tgenabled, pg_get_triggerdef(oid))::text
from pg_trigger where tgrelid in (select oid from relations) and not tgisinternal
union all
select 'policy', format('%s.%I', polrelid::regclass, polname),
       jsonb_build_array(polcmd, polpermissive, polroles,
           pg_get_expr(polqual, polrelid), pg_get_expr(polwithcheck, polrelid))::text
from pg_policy where polrelid in (select oid from relations)
union all
select 'enum', t.typname, jsonb_agg(e.enumlabel order by e.enumsortorder)::text
from pg_enum e join pg_type t on t.oid = e.enumtypid
where t.typnamespace = 'public'::regnamespace group by t.typname
