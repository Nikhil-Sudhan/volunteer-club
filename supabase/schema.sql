-- The Volunteer Club: database schema (Postgres / Supabase).
-- Safe to run more than once.
--
-- The app talks to the database from the server only, through DATABASE_URL.
-- Row level security is switched on with no policies, so Supabase's public
-- Data API (the anon key) can't read or write anything here.

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique,
  name text not null,
  kind text not null check (kind in ('person','org','pro')),
  email text unique,
  email_verified boolean not null default false,
  password_hash text,
  google_uid text unique,
  dob date,
  parent_email text,
  city text not null default '',
  bio text not null default '',
  causes jsonb not null default '[]',
  org_type text,
  contact_name text,
  darpan text,
  field text,
  profession text,
  verified boolean not null default false,
  sample boolean not null default false,
  base_events int not null default 0,
  base_hours int not null default 0,
  base_crew int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user on sessions(user_id);

-- One-time codes and links: sign-up, parent approval, password reset, Google hand-over.
create table if not exists pending (
  id text primary key,
  purpose text not null,
  email text not null,
  code_hash text,
  payload jsonb not null default '{}',
  tries int not null default 0,
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists rate_hits (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists rate_hits_key on rate_hits(key, at);
create index if not exists rate_hits_at on rate_hits(at);

create table if not exists files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references users(id) on delete cascade,
  kind text not null check (kind in ('post','checkin','credential')),
  post_slug text,
  mime text not null,
  data bytea not null,
  created_at timestamptz not null default now()
);
create index if not exists files_owner on files(owner_id);

create table if not exists posts (
  slug text primary key,
  host_id uuid not null references users(id) on delete cascade,
  title text not null,
  summary text not null,
  tasks jsonb not null default '[]',
  bring jsonb not null default '[]',
  cause text not null,
  cause_other text,
  kind text not null check (kind in ('event','campaign')),
  mode text not null check (mode in ('venue','area','online')),
  skill text,
  skill_other text,
  place text not null default '',
  city text,
  country text,
  lat double precision,
  lng double precision,
  pinned boolean not null default false,
  area jsonb,
  when_text text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  duration text not null default '',
  hours double precision not null default 1,
  base_going int not null default 0,
  needed int not null,
  max int not null,
  age text not null check (age in ('all','guardian','16','18')),
  approval text not null check (approval in ('auto','manual')),
  image text,
  image_alt text,
  photo_id uuid references files(id) on delete set null,
  online_link text,
  status text not null default 'live' check (status in ('live','cancelled','wrapped','hidden')),
  featured boolean not null default false,
  sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists posts_live on posts(status, created_at desc);
create index if not exists posts_host on posts(host_id);

create table if not exists signups (
  post_slug text not null references posts(slug) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  status text not null check (status in ('parent','pending','going','waitlist','declined')),
  created_at timestamptz not null default now(),
  primary key (post_slug, user_id)
);
create index if not exists signups_user on signups(user_id);

create table if not exists checkins (
  id uuid primary key default gen_random_uuid(),
  post_slug text not null references posts(slug) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  day date not null,
  hours double precision not null,
  km double precision,
  photo_id uuid references files(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (post_slug, user_id, day)
);
create index if not exists checkins_user on checkins(user_id);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  post_slug text not null references posts(slug) on delete cascade,
  user_id uuid references users(id) on delete cascade,
  guest_handle text,
  body text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists comments_post on comments(post_slug, created_at);

create table if not exists messages (
  id bigint generated always as identity primary key,
  post_slug text not null references posts(slug) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists messages_post on messages(post_slug, id);

create table if not exists crew (
  target_id uuid not null references users(id) on delete cascade,
  member_id uuid not null references users(id) on delete cascade,
  status text not null check (status in ('requested','in')),
  created_at timestamptz not null default now(),
  primary key (target_id, member_id)
);
create index if not exists crew_member on crew(member_id);

create table if not exists teammates (
  org_id uuid not null references users(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists teammates_user on teammates(user_id);

-- Skills for a Cause
create table if not exists guidance (
  slug text primary key,
  pro_id uuid not null references users(id) on delete cascade,
  title text not null,
  field text not null,
  when_text text not null,
  length text not null,
  hours double precision not null default 0.5,
  slots int not null,
  base_taken int not null default 0,
  languages jsonb not null default '[]',
  status text not null default 'open' check (status in ('open','closed')),
  sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists guidance_pro on guidance(pro_id);

create table if not exists slot_requests (
  guidance_slug text not null references guidance(slug) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  need text not null default '',
  status text not null default 'requested' check (status in ('requested','confirmed','declined','done')),
  link text,
  thanks text,
  created_at timestamptz not null default now(),
  primary key (guidance_slug, user_id)
);
create index if not exists slot_requests_user on slot_requests(user_id);

create table if not exists verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  note text not null default '',
  file_id uuid references files(id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting','approved','declined')),
  created_at timestamptz not null default now()
);
create index if not exists verifications_user on verifications(user_id);

create table if not exists highlights (
  slug text primary key,
  post_slug text references posts(slug) on delete set null,
  host_id uuid not null references users(id) on delete cascade,
  line text not null,
  title text not null,
  summary text not null,
  achievements jsonb not null default '[]',
  cause text not null,
  city text not null default '',
  showed_up int not null,
  hours_given int not null,
  image text,
  photo_id uuid references files(id) on delete set null,
  sample_hours_ago int,
  wrapped_at timestamptz not null default now()
);

-- Names are copied in, so a certificate still verifies if the post or host account goes.
create table if not exists certificates (
  id text primary key,
  user_id uuid not null references users(id) on delete cascade,
  source text not null,
  kind text not null check (kind in ('event','skills')),
  holder text not null,
  title text not null,
  signed_by text not null,
  hours double precision not null,
  thanks jsonb not null default '[]',
  issued_at timestamptz not null default now(),
  unique (user_id, kind, source)
);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  post_slug text not null references posts(slug) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  reason text not null,
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  unique (post_slug, user_id)
);

create table if not exists notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references users(id) on delete cascade,
  body text not null,
  href text not null default '',
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notices_user on notices(user_id, id desc);

alter table users enable row level security;
alter table sessions enable row level security;
alter table pending enable row level security;
alter table rate_hits enable row level security;
alter table files enable row level security;
alter table posts enable row level security;
alter table signups enable row level security;
alter table checkins enable row level security;
alter table comments enable row level security;
alter table messages enable row level security;
alter table crew enable row level security;
alter table teammates enable row level security;
alter table guidance enable row level security;
alter table slot_requests enable row level security;
alter table verifications enable row level security;
alter table highlights enable row level security;
alter table certificates enable row level security;
alter table reports enable row level security;
alter table notices enable row level security;
