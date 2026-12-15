create table public.libraries (
 owner uuid primary key references auth.users(id) on delete cascade,
 items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)<=3000 and octet_length(items::text)<=5000000),
 revision bigint not null default 1
);
alter table public.libraries enable row level security;
revoke all on public.libraries from public, anon, authenticated;
grant select on public.libraries to authenticated;
create policy own_read on public.libraries for select to authenticated using (owner=(select auth.uid()));
alter publication supabase_realtime add table public.libraries;
create function public.save_library(expected bigint,payload jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); v bigint;
begin
 if who is null then raise exception 'Login required'; end if;
 if expected=0 then
 insert into public.libraries(owner,items) values(who,payload) on conflict do nothing returning revision into v;
 else
 update public.libraries set items=payload,revision=revision+1 where owner=who and revision=expected returning revision into v;
 end if;
 return coalesce(v,-1);
end $$;
revoke all on function public.save_library(bigint,jsonb) from public,anon;
grant execute on function public.save_library(bigint,jsonb) to authenticated;
create table public.limits (bucket text primary key, started timestamptz not null, hits int not null);
alter table public.limits enable row level security;
revoke all on public.limits from public,anon,authenticated;
create function public.admit(k text, maximum int) returns boolean language plpgsql security definer set search_path='' as $$
declare n int;
begin
 delete from public.limits where started < now()-interval '1 minute';
 insert into public.limits values(k,now(),1) on conflict(bucket) do update set hits=public.limits.hits+1 returning hits into n;
 return n<=maximum;
end $$;
revoke all on function public.admit(text,int) from public,anon,authenticated;
grant execute on function public.admit(text,int) to service_role;
