# Mökki OS

A cottage management platform for owners, managers, and guests.

## Stack

- **Next.js 14** (App Router, TypeScript)
- **Supabase** (Postgres, Auth, Realtime)
- **Tailwind CSS**
- **Vercel** (deployment)

## Project structure

```
src/
  app/
    (auth)/login/       → Magic link login
    auth/callback/      → Supabase auth callback
    auth/signout/       → Sign out handler
    dashboard/          → Owner dashboard (protected)
      page.tsx          → Overview + metrics
      calendar/         → Reservation calendar
      tasks/            → Task management
      notifications/    → Notification feed
      settings/         → Cottage info + tips editor
    c/[slug]/           → Public guest page
      page.tsx          → Server component (fetches data)
      GuestCheckinFlow  → Client check-in + guest home
  lib/
    supabase/client.ts  → Browser Supabase client
    supabase/server.ts  → Server Supabase client
    utils.ts            → Shared utilities
  middleware.ts         → Session refresh + route protection
  types/index.ts        → All TypeScript types
supabase/
  migrations/001_*.sql  → Full database schema + RLS
```

## Setup

### 1. Clone and install

```bash
git clone <your-repo>
cd mokkios
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Copy your project URL and anon key from **Settings → API**

### 3. Configure environment

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Run the database migration

In your Supabase dashboard, go to **SQL Editor** and paste the contents of:
```
supabase/migrations/001_initial_schema.sql
supabase/migrations/002_checklist_templates.sql
supabase/migrations/003_full_cottage_model.sql
```

Click **Run**. This creates all tables, indexes, and Row Level Security policies.

### 5. Configure Supabase Auth

In **Authentication → URL Configuration**:
- Site URL: `http://localhost:3000`
- Redirect URLs: `http://localhost:3000/auth/callback`

### 6. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — you'll be redirected to login.

---

## Key flows

### Owner flow
1. Sign in with magic link
2. Go to **Settings** → add cottage name, address, door code, tips
3. Go to **Calendar** → add reservations, copy guest check-in links
4. Share the link with guests (e.g. in your booking confirmation email)

### Guest flow
1. Guest receives a link: `yourdomain.com/c/villa-lakeview?code=X4K9PZ`
2. They enter their email + the booking code
3. Owner is notified of check-in
4. Guest sees: door code, important tips, activities, checkout tasks, chat

### Public cottage page
Each cottage has a public URL at `/c/[slug]` — no login needed.
Share this as your "cottage info page" for anyone to view.

---

## Deployment to Vercel

```bash
npm install -g vercel
vercel
```

Set environment variables in the Vercel dashboard (**Settings → Environment Variables**), then update:
- Supabase **Site URL** to your production domain
- Supabase **Redirect URLs** to `https://yourdomain.com/auth/callback`
- `NEXT_PUBLIC_APP_URL` to `https://yourdomain.com`

---

## Next features to build

- [ ] QR code generator for cottage door (uses the booking code URL)
- [ ] Real-time chat using Supabase Realtime
- [ ] Email notifications via Supabase Edge Functions + Resend
- [ ] Cottage photo upload to Supabase Storage
- [ ] Family member access (invite by email, limited role)
- [ ] Rental pricing + inquiry form
- [ ] Mobile app (React Native + same Supabase backend)
