-- Supabase PostgreSQL: reference schema, run once as a migration.
-- Local working demo uses SQLite tables in src/data/database.ts.
-- Auth + trusted sync/RPC service must be implemented before enabling cloud writes.
begin;
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  time_zone text not null default 'Europe/Warsaw',
  birth_year smallint,
  weight_kg numeric(6,2) check(weight_kg > 0 and weight_kg <= 500),
  height_cm numeric(5,1) check(height_cm > 0 and height_cm <= 300),
  target_kcal integer check(target_kcal >= 0),
  target_protein_g integer check(target_protein_g >= 0),
  target_fat_g integer check(target_fat_g >= 0),
  target_carbs_g integer check(target_carbs_g >= 0),
  target_water_ml integer check(target_water_ml >= 0),
  target_steps integer check(target_steps >= 0),
  revision bigint not null default 0,
  updated_at timestamptz not null default now()
);
create table public.exercises (
  id text primary key,
  name text not null,
  load_mode text not null check(load_mode in ('external','bodyweight','assisted')),
  equipment text not null,
  bodyweight_fraction numeric not null check(bodyweight_fraction > 0 and bodyweight_fraction <= 1),
  difficulty numeric not null check(difficulty between 0.5 and 2),
  increment_kg numeric not null check(increment_kg > 0)
);
insert into public.exercises values
 ('bench','Жим лёжа','external','barbell',1,1,2.5),
 ('squat','Приседание','external','barbell',1,1.15,2.5),
 ('row','Тяга штанги','external','barbell',1,1,2.5);
create table public.workouts (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  local_day date not null,
  time_zone text not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  session_rpe numeric check(session_rpe between 1 and 10),
  status text not null check(status in ('active','completed')),
  revision bigint not null default 0,
  deleted_at timestamptz,
  unique(id,user_id),
  check(ended_at is null or ended_at >= started_at),
  check((status='active' and ended_at is null) or (status='completed' and ended_at is not null))
);
create index workouts_by_day on public.workouts(user_id,local_day);
create table public.workout_sets (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  workout_id uuid not null,
  exercise_id text not null references public.exercises(id),
  ordinal integer not null check(ordinal > 0),
  load_kg numeric not null check(load_kg between 0 and 1000),
  reps integer not null check(reps between 1 and 100),
  rpe numeric check(rpe between 1 and 10),
  kind text not null check(kind in ('working','warmup')),
  technique_ok boolean not null,
  pain boolean not null,
  estimated_1rm_kg numeric check(estimated_1rm_kg >= 0),
  completed_at timestamptz not null,
  revision bigint not null default 0,
  deleted_at timestamptz,
  foreign key(workout_id,user_id) references public.workouts(id,user_id) on delete cascade,
  unique(workout_id,ordinal)
);
create index sets_by_user on public.workout_sets(user_id,workout_id);
create table public.daily_logs (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  local_day date not null,
  time_zone text not null,
  steps integer check(steps >= 0),
  sleep_minutes integer check(sleep_minutes between 0 and 1440),
  water_ml integer not null default 0 check(water_ml >= 0),
  active_kcal numeric check(active_kcal >= 0),
  total_kcal numeric check(total_kcal >= 0),
  intake_kcal numeric not null default 0 check(intake_kcal >= 0),
  protein_g numeric not null default 0 check(protein_g >= 0),
  fat_g numeric not null default 0 check(fat_g >= 0),
  carbs_g numeric not null default 0 check(carbs_g >= 0),
  health_source text check(health_source in ('healthkit','healthconnect','manual')),
  imported_at timestamptz,
  revision bigint not null default 0,
  unique(user_id,local_day)
);
create table public.recovery_assessments (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  local_day date not null,
  fatigue integer check(fatigue between 0 and 100),
  recommendation text not null check(recommendation in ('check-in','usual','lighter','recovery')),
  confidence text not null check(confidence in ('insufficient','limited')),
  model_version text not null,
  reasons jsonb not null,
  unique(user_id,local_day,model_version)
);
create table public.game_progress (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  xp bigint not null default 0 check(xp >= 0),
  level integer not null default 1 check(level > 0),
  matter bigint not null default 0 check(matter >= 0),
  energy bigint not null default 0 check(energy >= 0),
  weather text not null default 'clear' check(weather in ('clear','storm')),
  skills jsonb not null default '[]',
  revision bigint not null default 0
);
create table public.buildings (
  id uuid primary key,
  user_id uuid not null references public.game_progress(user_id) on delete cascade,
  kind text not null check(kind in ('forge','walls','observatory','sanctuary')),
  level integer not null check(level > 0),
  unique(user_id,kind)
);
create table public.quests (
  id uuid primary key,
  user_id uuid not null references public.game_progress(user_id) on delete cascade,
  kind text not null check(kind in ('steps','training','recovery')),
  target numeric not null check(target > 0),
  progress numeric not null default 0 check(progress >= 0),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  period_key text not null,
  unique(user_id,kind,period_key)
);
create table public.inventory (
  id uuid primary key,
  user_id uuid not null references public.game_progress(user_id) on delete cascade,
  kind text not null,
  rarity text not null check(rarity in ('common','rare','epic')),
  quantity integer not null check(quantity >= 0),
  unique(user_id,kind,rarity)
);
create table public.reward_events (
  id uuid primary key,
  user_id uuid not null references public.game_progress(user_id) on delete cascade,
  source_id text not null,
  local_day date not null,
  matter_delta integer not null,
  energy_delta integer not null,
  rules_version text not null,
  created_at timestamptz not null default now(),
  unique(user_id,source_id) -- idempotency, including corrections/claims
);
create table public.sync_inbox (
  user_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid not null,
  payload_hash text not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key(user_id,operation_id)
);
-- All cloud writes are denied to clients until a validated sync RPC is installed.
-- Server uses authenticated subject; never trusts user_id from JSON payload.
alter table public.profiles enable row level security;
create policy profile_read on public.profiles for select to authenticated using(id=auth.uid());
grant select on public.profiles to authenticated;
revoke insert,update,delete on public.profiles from anon,authenticated;
alter table public.exercises enable row level security;
create policy catalog_read on public.exercises for select to authenticated using(true);
grant select on public.exercises to authenticated;
revoke insert,update,delete on public.exercises from anon,authenticated;
do $$ declare t text; begin
  foreach t in array array['workouts','workout_sets','daily_logs','recovery_assessments','game_progress','buildings','quests','inventory','reward_events','sync_inbox'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy owner_read on public.%I for select to authenticated using(user_id=auth.uid())',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('revoke insert,update,delete on public.%I from anon,authenticated',t);
  end loop;
end $$;
commit;
