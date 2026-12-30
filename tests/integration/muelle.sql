\set ON_ERROR_STOP on
-- Checks de «Matrículas»: solo administración y cada uno los suyos.
reset role;
insert into public.visura_muelle_checks(usuario_id,codigo) select id,'LP26-60009' from auth.users where id='00000000-0000-0000-0000-000000000002';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
insert into public.visura_muelle_checks(codigo) values('LP26-60001'),('LP26-60002') on conflict do nothing;
insert into public.visura_muelle_checks(codigo) values('LP26-60001') on conflict do nothing;
select test.assert((select count(*)=2 from public.visura_muelle_checks),'marca sin duplicar y no ve los de otro');
delete from public.visura_muelle_checks where codigo in('LP26-60001','LP26-60009');
select test.assert((select count(*)=1 from public.visura_muelle_checks),'desmarca');
do $$begin insert into public.visura_muelle_checks(usuario_id,codigo) values('00000000-0000-0000-0000-000000000002','LP26-60003');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
do $$begin insert into public.visura_muelle_checks(codigo) values('malo');raise exception 'debía fallar';exception when check_violation then null;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select test.assert((select count(*)=0 from public.visura_muelle_checks),'quien no es administrador no ve nada');
do $$begin insert into public.visura_muelle_checks(codigo) values('LP26-60004');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
reset role;
select test.assert((select count(*)=1 from public.visura_muelle_checks where codigo='LP26-60009'),'lo de otro sigue intacto');
select 'VISURA_MUELLE_OK';
