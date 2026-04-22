This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.



  -- ==========================================                                                      
  -- DROP                                                                                            
  -- ==========================================                                                      
  drop trigger if exists on_auth_user_created on auth.users;                                         
  drop function if exists public.handle_new_user();         
  drop table if exists public.comments cascade;
  drop table if exists public.tickets cascade;
  drop table if exists public.profiles cascade;

  -- ==========================================
  -- profiles
  -- ==========================================
  create table public.profiles (
    id    uuid primary key references auth.users(id) on delete cascade,
    email text not null
  );

  alter table public.profiles enable row level security;

  create policy "profiles: 認証済みユーザーは読み取り可"
    on public.profiles for select
    to authenticated using (true);

  -- ==========================================
  -- tickets
  -- ==========================================
  create table public.tickets (
    id          uuid primary key default gen_random_uuid(),
    title       text not null,
    description text,
    status      text not null default 'todo',
    due_date    date,
    creator_id  uuid not null references auth.users(id) on delete cascade,
    assignee_id uuid references auth.users(id) on delete set null,
    created_at  timestamptz not null default now()
  );

  alter table public.tickets enable row level security;

  create policy "tickets: 認証済みユーザーは読み取り可"
    on public.tickets for select
    to authenticated using (true);

  create policy "tickets: 認証済みユーザーは作成可"
    on public.tickets for insert
    to authenticated with check (auth.uid() = creator_id);

  create policy "tickets: 作成者は更新可"
    on public.tickets for update
    to authenticated using (auth.uid() = creator_id);

  create policy "tickets: 作成者は削除可"
    on public.tickets for delete
    to authenticated using (auth.uid() = creator_id);

  -- ==========================================
  -- comments
  -- ==========================================
  create table public.comments (
    id         uuid primary key default gen_random_uuid(),
    ticket_id  uuid not null references public.tickets(id) on delete cascade,
    user_id    uuid not null references auth.users(id) on delete cascade,
    content    text not null,
    created_at timestamptz not null default now()
  );

  alter table public.comments enable row level security;

  create policy "comments: 認証済みユーザーは読み取り可"
    on public.comments for select
    to authenticated using (true);

  create policy "comments: 認証済みユーザーは作成可"
    on public.comments for insert
    to authenticated with check (auth.uid() = user_id);

  create policy "comments: 作成者は削除可"
    on public.comments for delete
    to authenticated using (auth.uid() = user_id);

  -- ==========================================
  -- サインアップ時に profiles へ自動挿入するトリガー
  -- ==========================================
  create or replace function public.handle_new_user()
  returns trigger language plpgsql security definer as $$
  begin
    insert into public.profiles (id, email)
    values (new.id, new.email);
    return new;
  end;
  $$;

  create trigger on_auth_user_created
    after insert on auth.users
    for each row execute procedure public.handle_new_user();

  -- ==========================================
  -- 既存ユーザーのバックフィル
  -- ==========================================
  insert into public.profiles (id, email)
  select id, email from auth.users
  on conflict (id) do nothing;