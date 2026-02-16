-- Run this in Supabase Dashboard -> SQL Editor

create table if not exists payment_methods (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  brand text not null,
  last4 text not null,
  exp_month int not null,
  exp_year int not null,
  is_default boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table payment_methods enable row level security;

-- Policies
create policy "Users can view their own payment methods"
  on payment_methods for select
  using ( auth.uid() = user_id );

create policy "Users can insert their own payment methods"
  on payment_methods for insert
  with check ( auth.uid() = user_id );

create policy "Users can update their own payment methods"
  on payment_methods for update
  using ( auth.uid() = user_id );

create policy "Users can delete their own payment methods"
  on payment_methods for delete
  using ( auth.uid() = user_id );
