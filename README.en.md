# Navi

Navi is a lightweight personal start page for developers and internet users. It brings together a curated website directory, search, bookmarks, a calendar, daily lines, and feedback tools in one responsive homepage.

![Navi homepage](public/share.png)

[![GitHub stars](https://img.shields.io/github/stars/lsimply/nav?style=flat-square)](https://github.com/lsimply/nav/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/lsimply/nav?style=flat-square)](https://github.com/lsimply/nav/network/members)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

[中文文档](README.md)

Live demo: [nav.lyhub.de](https://nav.lyhub.de)

If Navi is useful to you, please consider starring the repository, following the author, and sharing your suggestions. The project will continue to receive feature updates, bug fixes, and usability improvements.

You can use the hosted version directly at **[nav.lyhub.de](https://nav.lyhub.de)**. To run your own copy, follow the Fork, Supabase/Notion, and deployment instructions below.

## Features

- Searchable website directory with categories, tags, featured links, and broken-link feedback.
- Guest bookmarks stored in IndexedDB, with JSON import and export.
- GitHub or email-code sign-in through Supabase.
- Cross-device bookmark synchronization with Supabase Realtime.
- Notion-backed website catalog, submissions, and feedback management.
- Calendar, mainland China holiday data, daily lines, theme switching, and responsive layouts.
- Built-in demo data, so the project runs locally without a backend configuration.

## Run locally

Requires Node.js 24.

```bash
git clone https://github.com/your-name/nav.git
cd nav
npm ci
npm run dev
```

Useful commands:

```bash
npm run dev       # start the development server
npm run check     # run Astro checks
npm test          # run tests
npm run build     # create a production build
npm run preview   # preview the production build
```

With no environment variables, Navi uses its built-in demo catalog. Press `/` to focus search, use arrow keys to select a result, and press Enter to open it.

## Fork and deploy your own copy

Fork this repository first, then clone your fork. Your copy should use its own Supabase project, Notion integration, secrets, and deployment environment.

The repository contains the frontend, database migration, and Supabase Edge Functions. You do not need access to the author's production services.

## Notion catalog

Notion stores the public catalog, website submissions, and feedback.

1. Create a Notion internal integration with read and insert permissions.
2. Create a private parent page and connect it to the integration.
3. Create a local environment file:

   ```bash
   cp .env.example .env
   ```

4. Set `NOTION_TOKEN` and `NOTION_PARENT_PAGE`.
5. Initialize the catalog:

   ```bash
   npm run notion:setup
   ```

Use `npm run notion:empty` for an empty database or `npm run notion:check` to inspect the data source. Keep `.env` local and never commit it.

Only Notion entries with `Status = 已发布` are shown publicly. User submissions are written to Notion with a pending-review status.

## Supabase and Edge Functions

Supabase provides authentication, private bookmarks, Realtime synchronization, rate limiting, and Edge Functions. Notion remains the source for the public catalog.

Run the migration once in Supabase SQL Editor:

```text
supabase/migrations/20261215000000_navi.sql
```

Set these frontend variables:

```env
PUBLIC_SUPABASE_URL=
PUBLIC_SUPABASE_KEY=
```

Never expose the `service_role` key to the browser.

Set Edge Function secrets such as `SITE_ORIGINS`, `NOTION_TOKEN`, and `NOTION_DATA_SOURCE_ID`, then deploy. Separate allowed origins with commas, for example `https://nav.lyhub.de,https://lsimply.github.io`. For GitHub Pages project sites, omit the repository path such as `/nav/` from the origin:

```bash
npx supabase functions deploy sites
npx supabase functions deploy submit
npx supabase functions deploy feedback
```

The functions read the published catalog, accept website submissions, and receive feedback. Website submissions go to Notion and are not sent to Telegram. Telegram is only a feedback notification channel when `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are configured.

Changing function code requires redeploying that function. Changing Supabase Secrets normally takes effect without a code redeploy. See [PROJECT.md](PROJECT.md) for the complete variable list and deployment notes.

## Publishing

The repository includes a GitHub Actions workflow for GitHub Pages. Configure the required repository secrets and variables, then push to `main`. Docker, Nginx, and Caddy configuration files are also included for self-hosted deployments.

## Contributing

Please search existing Issues before opening a new one.

- For a feature request, describe the use case and expected behavior.
- For a bug, include reproduction steps, browser, operating system, Node.js version, and relevant errors. Remove tokens and personal data from screenshots.
- For a code change, create a branch in your fork and open a focused Pull Request.
- Run `npm run check`, `npm test`, and `npm run build` before submitting.

Suggestions about the catalog, broken links, accessibility, mobile layouts, and deployment are welcome.

## License, original work, and third-party resources

The Navi code, page structure, interaction design, copy, and original visual assets are maintained by the author. Brand icons, site names, external website content, and dependencies remain subject to their respective owners' terms and licenses.

This project is released under the [GNU GPL-3.0-only](LICENSE). You may use, study, modify, and redistribute it. When distributing a modified version, you must keep the GPL-3.0 terms, provide the corresponding source code, and preserve copyright and license notices. Third-party dependencies and brand assets remain subject to their own licenses and terms.

## Documentation

- [Chinese README](README.md)
- [Project documentation](PROJECT.md)
- [Cloudflare deployment notes](CLOUDFLARE.md)
- [Supabase migration](supabase/migrations/20261215000000_navi.sql)
- [GNU GPL-3.0 license](LICENSE)

