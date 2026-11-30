-- Sponsor giveaway submissions from getmadloot.com/submit.
-- Anonymous visitors can INSERT only. Nobody but the service role can read.
create table if not exists public.sponsor_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  company_name text not null check (char_length(btrim(company_name)) between 1 and 200),
  contact_name text not null check (char_length(btrim(contact_name)) between 1 and 200),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  giveaway_title text not null check (char_length(btrim(giveaway_title)) between 1 and 300),
  giveaway_url text not null check (char_length(giveaway_url) <= 2000 and giveaway_url ~* '^https?://[^[:space:]]+$'),
  prize text not null check (char_length(btrim(prize)) between 1 and 1000),
  prize_value_usd numeric(14,2) check (prize_value_usd is null or (prize_value_usd >= 0 and prize_value_usd < 1000000000)),
  end_date date not null,
  us_eligibility text not null check (us_eligibility in ('all_us', 'some_states')),
  eligibility_details text check (eligibility_details is null or char_length(eligibility_details) <= 2000),
  status text not null default 'pending_review' check (status in ('pending_review', 'approved', 'declined', 'spam')),
  review_notes text
);

comment on table public.sponsor_submissions is 'Giveaways submitted by companies on getmadloot.com/submit. Anonymous insert only; reviewed by the Mad Loot team.';

create index if not exists sponsor_submissions_status_created_idx
  on public.sponsor_submissions (status, created_at desc);

alter table public.sponsor_submissions enable row level security;

revoke all on table public.sponsor_submissions from anon, authenticated;
-- Column-level insert: visitors cannot set id, created_at, status or review_notes.
grant insert (company_name, contact_name, email, giveaway_title, giveaway_url, prize,
              prize_value_usd, end_date, us_eligibility, eligibility_details)
  on table public.sponsor_submissions to anon, authenticated;

drop policy if exists sponsor_submissions_insert_public on public.sponsor_submissions;
create policy sponsor_submissions_insert_public
  on public.sponsor_submissions
  for insert
  to anon, authenticated
  with check (status = 'pending_review' and review_notes is null);
-- No SELECT / UPDATE / DELETE policies: public reads and edits are denied.
