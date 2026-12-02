-- Quillstrike portfolio tracker. Run once in Supabase -> SQL Editor (safe to run again).

-- Holdings: filled by broker sync (source 'broker') or typed/uploaded by the user (source 'manual').
create table if not exists public.portfolio_holdings (
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id text not null default 'manual',
  symbol text not null,
  name text,
  asset_type text not null default 'stock',        -- stock | etf | cash | other
  qty numeric not null default 0,
  avg_cost numeric,                                 -- per share, may be null
  broker_price numeric,                             -- last price the broker reported
  currency text default 'USD',
  source text not null default 'broker',            -- broker | manual
  updated_at timestamptz not null default now(),
  primary key (user_id, account_id, symbol)
);
alter table public.portfolio_holdings enable row level security;
drop policy if exists ph_select on public.portfolio_holdings;
drop policy if exists ph_ins on public.portfolio_holdings;
drop policy if exists ph_upd on public.portfolio_holdings;
drop policy if exists ph_del on public.portfolio_holdings;
create policy ph_select on public.portfolio_holdings for select using (auth.uid() = user_id);
create policy ph_ins on public.portfolio_holdings for insert with check (auth.uid() = user_id and source = 'manual');
create policy ph_upd on public.portfolio_holdings for update using (auth.uid() = user_id and source = 'manual') with check (auth.uid() = user_id and source = 'manual');
create policy ph_del on public.portfolio_holdings for delete using (auth.uid() = user_id and source = 'manual');

-- Dividends the broker reports as received.
create table if not exists public.portfolio_dividends (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  amount numeric not null,
  paid_at date not null,
  ref text not null,
  notified boolean not null default false,
  unique (user_id, ref)
);
create index if not exists pd_user_date on public.portfolio_dividends(user_id, paid_at desc);
alter table public.portfolio_dividends enable row level security;
drop policy if exists pd_select on public.portfolio_dividends;
create policy pd_select on public.portfolio_dividends for select using (auth.uid() = user_id);

-- Which dividend alerts each person wants.
create table if not exists public.dividend_alerts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  on_payout boolean not null default true,
  on_raise boolean not null default true,
  on_cut boolean not null default true,
  on_exdiv boolean not null default false,
  monthly_goal numeric,
  updated_at timestamptz not null default now()
);
alter table public.dividend_alerts enable row level security;
drop policy if exists da_all on public.dividend_alerts;
create policy da_all on public.dividend_alerts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Server-side bookkeeping for the alert job (no client access).
create table if not exists public.dividend_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  last_date date,
  last_amt numeric,
  exdiv_for date,
  primary key (user_id, symbol)
);
alter table public.dividend_state enable row level security;

-- Shared price cache (server only).
create table if not exists public.market_cache (
  key text primary key,
  data jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.market_cache enable row level security;

-- Famous investors and their latest 13F filing summary (public data from the SEC).
create table if not exists public.investors (
  slug text primary key,
  name text not null,
  manager text not null,
  cik text not null,
  sort int not null default 0
);
alter table public.investors enable row level security;
drop policy if exists inv_read on public.investors;
create policy inv_read on public.investors for select using (auth.role() = 'authenticated');
insert into public.investors (slug, name, manager, cik, sort) values
 ('berkshire','Berkshire Hathaway','Warren Buffett','0001067983',1),
 ('pershing','Pershing Square','Bill Ackman','0001336528',2),
 ('scion','Scion Asset Management','Michael Burry','0001649339',3),
 ('duquesne','Duquesne Family Office','Stanley Druckenmiller','0001536411',4),
 ('bridgewater','Bridgewater Associates','Ray Dalio','0001350694',5),
 ('appaloosa','Appaloosa Management','David Tepper','0001656456',6),
 ('thirdpoint','Third Point','Dan Loeb','0001040273',7),
 ('baupost','Baupost Group','Seth Klarman','0001061768',8),
 ('soros','Soros Fund Management','George Soros','0001029160',9),
 ('icahn','Icahn Enterprises','Carl Icahn','0000813762',10),
 ('renaissance','Renaissance Technologies','Jim Simons','0001037389',11)
on conflict (slug) do nothing;

create table if not exists public.investor_filings (
  slug text primary key references public.investors(slug) on delete cascade,
  period date,
  filed date,
  filer_name text,
  total_value numeric,
  positions int,
  holdings jsonb not null default '[]'::jsonb,       -- top positions: [{cusip,name,symbol,value,shares}]
  ret numeric,                                      -- return of mapped holdings since period end (percent)
  spy_ret numeric,                                  -- S&P 500 (SPY) over the same window (percent)
  coverage numeric,                                 -- share of reported value we could price (0-1)
  error text,
  updated_at timestamptz not null default now()
);
alter table public.investor_filings enable row level security;
drop policy if exists if_read on public.investor_filings;
create policy if_read on public.investor_filings for select using (auth.role() = 'authenticated');

create table if not exists public.cusip_map (
  cusip text primary key,
  symbol text,
  name text,
  updated_at timestamptz not null default now()
);
alter table public.cusip_map enable row level security;
