# Security notes

- Do not store passwords, database URLs, or session secrets in source files.
- Set `ADMIN_PASSWORD`, `SESSION_SECRET`, and `DATABASE_URL` only in Vercel Environment Variables or a local ignored `.env.local` file.
- Use a new administrator password that has not been shared in chat or published elsewhere.
- The admin session is an HTTP-only, SameSite=Strict cookie signed with HMAC-SHA256 and expires after 8 hours.
- This starter does not yet include rate limiting, audit logs, server-side attempt deadline enforcement, or a full threat-model review. Add these before a high-stakes public competition.
