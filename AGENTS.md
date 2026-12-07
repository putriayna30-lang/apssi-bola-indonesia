<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Mobile-first shell: `src/components/AppShell.tsx` (max-w-md, bottom tab nav) wraps every route from `__root.tsx`. Why: baseline requires mobile-first PWA.
- PWA is manifest-only (`public/manifest.webmanifest`), no service worker. Why: installability without breaking previews; add offline only on request.
- Signed-in pages live under `src/routes/_authenticated/` (ssr:false) and query Cloud directly via RLS; shared identity query in `src/lib/me.ts`. Why: session lives in browser storage.
- Public Football ID verification goes only through the `verify_football_id` SECURITY DEFINER function returning minimum fields. Why: no personal data on public endpoints.
- Football IDs and profiles are created by the `handle_new_user` trigger on signup; status changes to active only via authorized admins (not yet built).

## External Supabase workflow (Copilot / external agents)
This project's owner continues development with GitHub Copilot against their OWN external Supabase project. For that workflow these rules override the "Database" line in the Lovable block above. Full guide: `docs/supabase-external.md`.
- Agents MAY create, edit and push migrations in `supabase/migrations/` (Supabase CLI, `YYYYMMDDHHMMSS_name.sql`) and run `supabase link`, `supabase db push`, `supabase gen types` without asking. Why: owner manages schema directly via external Supabase.
- Never edit `drizzle/` (Lovable Cloud history) and never reuse a migration timestamp; schema changes are additive (no DROP/rename without explicit owner approval). Why: keeps both databases recoverable.
- Every new public table: CREATE → GRANT → ENABLE RLS → policies with `(select auth.uid())`, `TO authenticated`; SECURITY DEFINER functions set `search_path = public`. Why: baseline ch.11 RLS-first.
- Roles only in `public.user_roles` checked via `public.has_role()`; never on profiles. Minors' data readable only by verified guardian or authorized scope. Why: baseline ch.10/12.
- Keys come from `.env.local` (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`); never commit secrets or service_role key to browser code.
- Gap analysis and phase plan: `docs/audit-gap.md`; update its checklist when a phase lands.
