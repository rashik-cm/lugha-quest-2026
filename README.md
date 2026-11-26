# LUGHA QUEST 2026 — GitHub + Vercel + Neon

A Next.js starter portal for an Arabic Language Day competition. GitHub stores the source, Vercel hosts the site and API, and Neon PostgreSQL stores shared questions, settings, and participant results.

## Included

- Public participant page with Sub Junior, Junior, and Senior categories.
- Participant name, institution, and competition code registration.
- Timed quiz UI (15 / 20 / 25 minutes) with server-side answer scoring.
- Password-only administrator login (no email field).
- Admin dashboard for results, CSV export, question add/edit/delete, site title/subtitle/colour, competition code, and Draft / Active / Closed status.
- Neon SQL schema and 15 starter questions (5 per category).

## Before you start

You need accounts at GitHub, Vercel, and Neon. The ZIP does not create those accounts or deploy the project automatically.

## 1. Create the Neon database

1. Sign in at https://neon.tech and create a project.
2. Copy the PostgreSQL connection string from the Neon dashboard.
3. Open the Neon SQL Editor.
4. Open `database/schema.sql` from this project, copy its full contents, paste into the SQL Editor, and run it.

This creates the tables and inserts 5 starter questions per category. Add and review enough questions for your actual event before opening the competition (20 Sub Junior, 25 Junior, and 30 Senior are the target counts in the UI).

## 2. Upload the project to GitHub

1. Open your repository `lugha-quest-2026`.
2. Choose **Add file → Upload files**.
3. Open the extracted project folder on your computer.
4. Upload the *contents* of `LUGHA_QUEST_2026_Vercel` (the `app`, `lib`, `database` folders and files such as `package.json`). Do not upload the ZIP file itself and do not put everything inside an extra nested folder.
5. Commit the upload to the `main` branch.

## 3. Deploy with Vercel

1. Sign in at https://vercel.com using GitHub.
2. Click **Add New → Project** and import `lugha-quest-2026`.
3. Before or during deployment, open **Environment Variables** and add:

| Name | Value |
|---|---|
| `DATABASE_URL` | Your Neon PostgreSQL connection string |
| `ADMIN_PASSWORD` | A new, strong admin password (not a password already shared in chat) |
| `SESSION_SECRET` | A random secret with at least 32 characters |

4. Select Production (and Preview if you need it) for each variable.
5. Click **Deploy**. After changing environment variables, redeploy the project.

Generate a session secret locally with one of these commands:

- Windows PowerShell: `-join ((1..48) | ForEach-Object { [char](Get-Random -Minimum 33 -Maximum 127) })`
- macOS/Linux: `openssl rand -base64 48`

Never put `.env` secrets in GitHub or frontend code. `.env.example` is only a template.

## 4. Open and configure the site

- Public website: your Vercel deployment URL.
- Admin page: append `/admin` to that URL.
- Sign in with the `ADMIN_PASSWORD` value set in Vercel.
- In Admin → Settings, set the competition title, subtitle, accent colour, competition code, and status.
- Add and verify your full question bank in Admin → Questions.
- Set status to **Active** only when the competition is ready. Set it to **Closed** after the event.

## Important production notes

This is a starter implementation, not a certified high-stakes exam platform. Before using it in a live competition:

- Add rate limiting and monitoring to login and participant endpoints.
- Test simultaneous participants from multiple computers and networks.
- Have a reliable backup/network plan and test the complete flow.
- Review every question and answer; the included sample bank is only for testing.
- The quiz countdown is currently enforced in the browser UI; a production exam should also validate attempt deadlines server-side and should add stronger anti-abuse controls.
- Consider using a private GitHub repository if you do not want the source code publicly visible. Never commit environment secrets.

## Local development (optional)

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local` and fill in the values.
3. Run `npm install`.
4. Run `npm run dev` and open http://localhost:3000.

## Troubleshooting

- **Database connection error:** check `DATABASE_URL` and confirm the SQL schema ran successfully.
- **Admin login fails:** confirm `ADMIN_PASSWORD` and `SESSION_SECRET` are set in Vercel, then redeploy.
- **No questions available:** run `database/schema.sql` or add questions from Admin → Questions.
- **Competition not open:** Admin → Settings → Status must be `Active`.
