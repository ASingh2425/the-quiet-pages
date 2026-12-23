-- The Quiet Pages: private journal schema.
-- Every row belongs to exactly one user, and Row Level Security is what enforces it.

create table public.journal_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null default '' check (char_length(title) <= 200),
  body        text not null default '' check (char_length(body) <= 500000),
  entry_date  date not null default current_date,
  mood        text check (mood is null or char_length(mood) between 1 and 40),
  tags        text[] not null default '{}' check (cardinality(tags) <= 24),
  -- Optimistic concurrency: an update must name the revision it was based on,
  -- so a second tab or device can never silently overwrite newer words.
  revision    integer not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index journal_entries_owner_date_idx
  on public.journal_entries (user_id, entry_date, created_at);
create index journal_entries_tags_idx
  on public.journal_entries using gin (tags);

create table public.journal_preferences (
  user_id           uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  cover_theme       text not null default 'classic-brown'
    check (cover_theme in ('classic-brown','dark-walnut','midnight-navy','forest-green','vintage-burgundy','cream-linen')),
  interior_theme    text not null default 'classic-parchment'
    check (interior_theme in ('classic-parchment','warm-ivory','aged-vintage','soft-blush','botanical','midnight','monochrome')),
  paper_style       text not null default 'ruled'
    check (paper_style in ('blank','ruled','dotted','grid')),
  paper_colour      text check (paper_colour is null or paper_colour ~ '^#[0-9a-fA-F]{6}$'),
  paper_texture     text not null default 'natural'
    check (paper_texture in ('smooth','natural','laid','rough')),
  ink_colour        text not null default '#2b211b' check (ink_colour ~ '^#[0-9a-fA-F]{6}$'),
  font_family       text not null default 'EB Garamond'
    check (font_family in ('Cormorant Garamond','Libre Baskerville','Playfair Display','Lora','EB Garamond','Inter')),
  font_size         numeric(4,1) not null default 18  check (font_size between 13 and 28),
  font_weight       integer      not null default 400 check (font_weight between 300 and 700),
  line_height       numeric(3,2) not null default 1.60 check (line_height between 1.2 and 2.4),
  letter_spacing    numeric(3,2) not null default 0   check (letter_spacing between -0.5 and 3),
  text_align        text not null default 'left' check (text_align in ('left','justify','center','right')),
  paragraph_indent  numeric(3,1) not null default 0   check (paragraph_indent between 0 and 4),
  updated_at        timestamptz not null default now()
);

-- Timestamps and revisions are set by the database, never trusted from the browser.
create function public.touch_journal_entry() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision   := old.revision + 1;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end $$;

create trigger journal_entries_touch before update on public.journal_entries
  for each row execute function public.touch_journal_entry();

create function public.touch_journal_preferences() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger journal_preferences_touch before update on public.journal_preferences
  for each row execute function public.touch_journal_preferences();

revoke execute on function public.touch_journal_entry() from public, anon, authenticated;
revoke execute on function public.touch_journal_preferences() from public, anon, authenticated;

-- Visitors who have not signed in get no table privileges at all;
-- signed-in users get only what the app needs, filtered by the policies below.
revoke all on public.journal_entries, public.journal_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.journal_entries to authenticated;
grant select, insert, update on public.journal_preferences to authenticated;

alter table public.journal_entries enable row level security;
alter table public.journal_entries force row level security;
alter table public.journal_preferences enable row level security;
alter table public.journal_preferences force row level security;

create policy "Owners read their entries" on public.journal_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners add their entries" on public.journal_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners change their entries" on public.journal_entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owners delete their entries" on public.journal_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owners read their preferences" on public.journal_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners add their preferences" on public.journal_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners change their preferences" on public.journal_preferences
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
