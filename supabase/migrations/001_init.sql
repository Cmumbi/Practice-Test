create table profiles(id uuid primary key references auth.users on delete cascade, email text not null);
create table projects(id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references profiles,
  name text not null check(length(trim(name)) between 1 and 120), description text not null default '',
  status text not null default 'Not Started' check(status in('Not Started','Active','Completed')), created_at timestamptz not null default now());
create table project_members(project_id uuid not null references projects on delete cascade, user_id uuid not null references profiles on delete cascade,
  role text not null default 'member' check(role in('owner','member')), primary key(project_id,user_id));
create table tasks(id uuid primary key default gen_random_uuid(), project_id uuid not null references projects on delete cascade,
  created_by uuid not null default auth.uid() references profiles, assignee_id uuid,
  title text not null check(length(trim(title)) between 1 and 200),
  status text not null default 'To Do' check(status in('To Do','In Progress','Completed')),
  priority text not null default 'Medium' check(priority in('Low','Medium','High')), due_date date, created_at timestamptz not null default now(),
  foreign key(project_id,assignee_id) references project_members(project_id,user_id) on delete set null (assignee_id));
create table documents(id uuid primary key default gen_random_uuid(), project_id uuid not null references projects on delete cascade,
  uploaded_by uuid not null default auth.uid() references profiles, name text not null, path text not null unique,
  size int not null check(size between 1 and 10485760), mime text not null, created_at timestamptz not null default now());

create function is_member(p uuid) returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from project_members where project_id=p and user_id=auth.uid())$$;
create function is_owner(p uuid) returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from projects where id=p and owner_id=auth.uid())$$;

create function new_user() returns trigger language plpgsql security definer set search_path=public as
$$begin insert into profiles values(new.id,lower(new.email)); return new; end$$;
create trigger on_user after insert on auth.users for each row execute function new_user();
create function new_project() returns trigger language plpgsql security definer set search_path=public as
$$begin insert into project_members values(new.id,new.owner_id,'owner'); return new; end$$;
create trigger on_project after insert on projects for each row execute function new_project();

create function add_member(p uuid, member_email text) returns void language plpgsql security definer set search_path=public as
$$declare u uuid; begin
  if not is_owner(p) then raise exception 'not allowed' using errcode='42501'; end if;
  select id into u from profiles where email=lower(trim(member_email));
  if u is null then raise exception 'no such user' using errcode='P0002'; end if;
  insert into project_members values(p,u,'member');
end$$;
revoke execute on function add_member from public, anon;
grant execute on function add_member to authenticated;

alter table profiles enable row level security;
alter table projects enable row level security;
alter table project_members enable row level security;
alter table tasks enable row level security;
alter table documents enable row level security;
revoke all on profiles,projects,project_members,tasks,documents from anon,authenticated;
grant select on profiles,projects,project_members,tasks,documents to authenticated;
grant insert(name,description,status), update(name,description,status) on projects to authenticated;
grant delete on project_members,tasks,documents to authenticated;
grant insert(project_id,title,assignee_id,priority,status,due_date), update(title,assignee_id,priority,status,due_date) on tasks to authenticated;
grant insert(project_id,name,path,size,mime) on documents to authenticated;

create policy p_read on profiles for select using(id=auth.uid() or exists(select 1 from project_members m where m.user_id=profiles.id and is_member(m.project_id)));
create policy pr_read on projects for select using(owner_id=auth.uid() or is_member(id));
create policy pr_add on projects for insert with check(owner_id=auth.uid());
create policy pr_edit on projects for update using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy m_read on project_members for select using(is_member(project_id));
create policy m_del on project_members for delete using(is_owner(project_id) and role<>'owner');
create policy t_read on tasks for select using(is_member(project_id));
create policy t_add on tasks for insert with check(is_member(project_id) and created_by=auth.uid());
create policy t_edit on tasks for update using(is_member(project_id)) with check(is_member(project_id));
create policy t_del on tasks for delete using(is_member(project_id) and (created_by=auth.uid() or is_owner(project_id)));
create policy d_read on documents for select using(is_member(project_id));
create policy d_add on documents for insert with check(is_member(project_id) and uploaded_by=auth.uid() and path like project_id::text||'/%');
create policy d_del on documents for delete using(is_member(project_id) and (uploaded_by=auth.uid() or is_owner(project_id)));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('documents','documents',false,10485760,array[
 'application/pdf','image/png','image/jpeg',
 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
create policy s_read on storage.objects for select to authenticated using(bucket_id='documents' and is_member(((storage.foldername(name))[1])::uuid));
create policy s_add on storage.objects for insert to authenticated with check(bucket_id='documents' and is_member(((storage.foldername(name))[1])::uuid));
create policy s_del on storage.objects for delete to authenticated using(bucket_id='documents' and is_member(((storage.foldername(name))[1])::uuid)
  and (owner_id=auth.uid()::text or is_owner(((storage.foldername(name))[1])::uuid)));
