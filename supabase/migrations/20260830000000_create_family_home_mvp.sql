create table public.elderly_user (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  created_at timestamptz not null default now()
);

create table public.conversation (
  id uuid primary key default gen_random_uuid(),
  elderly_user_id uuid not null references public.elderly_user(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  summary text not null default '',
  created_at timestamptz not null default now(),
  constraint conversation_time_order check (ended_at is null or ended_at >= started_at)
);

create table public.daily_state (
  id uuid primary key default gen_random_uuid(),
  elderly_user_id uuid not null references public.elderly_user(id) on delete cascade,
  conversation_id uuid not null references public.conversation(id) on delete cascade,
  observed_at timestamptz not null,
  overall_status text not null check (overall_status in ('normal', 'attention', 'review')),
  meal_status text not null default '',
  sleep_status text not null default '',
  outing_status text not null default '',
  mood_status text not null default '',
  ai_insight text not null default '',
  family_summary text not null default '',
  created_at timestamptz not null default now()
);

create index conversation_elderly_started_at_idx
  on public.conversation (elderly_user_id, started_at desc);

create index daily_state_elderly_observed_at_idx
  on public.daily_state (elderly_user_id, observed_at desc);

alter table public.elderly_user enable row level security;
alter table public.conversation enable row level security;
alter table public.daily_state enable row level security;

comment on table public.elderly_user is 'MVP care recipient profile for the family home screen';
comment on table public.conversation is 'Family-shareable conversation metadata and summary';
comment on table public.daily_state is 'Daily family-shareable observations derived from a conversation';
