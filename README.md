# The Volunteer Club

Next.js app with a Supabase database, Google sign-in through Firebase, and hosting on Vercel.

## Run it on this computer

```powershell
npm install
npm run dev
```

Open http://localhost:3000. No accounts are needed: it uses a built-in database in `.data` and shows sign-up codes on screen.

## Put it online

1. **Supabase.** Create a project in the Mumbai region. Open Connect and copy the *Transaction pooler* address (port 6543). Copy `.env.example` to `.env.local`, which lists every setting, then run this. It asks for the address and password, tests them and saves them.
   ```powershell
   npm run db:password
   ```
2. **Create the tables.** Leave out `-- --samples` if you don't want the sample listings.
   ```powershell
   npm run db:setup -- --samples
   ```
3. **Email.** Set `SMTP_USER` and `SMTP_PASS`. Without them, nobody can sign up by email on the live site.
4. **Vercel.** Import the repository, add the same settings under Environment Variables, and deploy. Then set `APP_URL` to the site's address and deploy again.
5. **Google sign-in.** In Firebase, turn on Google under Authentication, add your site's domain under Authorised domains, and add the four `NEXT_PUBLIC_FIREBASE_…` settings. Deploy again, because these are built into the pages.
6. **Team desk.** Put your email in `ADMIN_EMAILS`, then open `/admin` to check badges and reports.

Remove the sample listings before launch. Real accounts and posts stay.

```powershell
npm run db:clear-samples
```

If your Supabase project isn't in Mumbai, change `regions` in `vercel.json` to the nearest Vercel region.

## Check it

`npm test` runs every flow on desktop and mobile. It needs Google Chrome and a build (`npm run build`), and uses its own temporary database.
