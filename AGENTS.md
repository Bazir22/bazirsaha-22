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

- Match/roster rules (team caps, bench, auto-promotion) live in SQL functions (`_join`, `_rebalance`, `join_match`, `leave_match`, `admin_*`); `src/lib/lineup.ts` mirrors them for UI only. Why: concurrent joins from many phones must be atomic.
- No user accounts anywhere. Public tables are read-only; player writes go through security-definer RPCs (`join_match`, `submit_ratings`, `add_media`), admin writes through PIN-checked server functions in `src/lib/admin.functions.ts`. Why: zero-friction group use.
- Per-device random token (localStorage) proves ownership: only the joining device can leave, rate, set draft preferences, and view private Wrapped/participation stats; media upload capabilities are bound to the same device. Why: no login, but no impersonation or cross-device access to private player data.
- Admin access is a shared PIN in the `ADMIN_PIN` secret, re-checked inside every admin server function; the header always shows a "Yönetici" link to `/admin`; the panel content stays behind the PIN. Why: simple admin without accounts, easy to find.
- Payments (`signup_payments`, `match_finance`) and individual ratings (`ratings`) are private tables with no public policies; only admin server functions read money, and only aggregate RPCs (`match_rating_summary`, `rating_leaderboard`) expose ratings. Why: players must never see the cash box or who voted what.
- Pitch spots are formation slots: `signups.slot` indexes SQL `formation(capacity/2)` (mirrored by `formation()` in `src/lib/lineup.ts`, slot 0 = goalkeeper); joins book an exact slot or the first free slot of the required position, never the next free spot. Why: players pick their real position on the pitch.
- Rating, top-scorer and fair-split rules live as pure functions in `src/lib/stats.ts` with tests in `src/lib/stats.test.ts`. Why: keep scoring rules testable outside the UI.
- Uploaded clips go to the private `media` storage bucket and are served via signed URLs from `listMedia`/`getMatch`. Why: public buckets are blocked for this workspace.
- Public reads go through server functions with a publishable client (`src/lib/matches.functions.ts`) + route loaders; realtime subscriptions only invalidate React Query caches. Why: SSR-safe data with live updates.
- `signups` has no public read policy: rosters come from `match_signups(match_id)` and counts from `match_signup_counts()`; roster changes bump `matches.roster_updated_at` so realtime on `matches` drives live refresh. Why: the full sign-up table must not be dumpable through the public API.
- Live views subscribe only to data-free `live_refresh_signals` topics with debounced cache invalidation and reconnect refresh; statement triggers cover inserts, updates and deletes. Why: keep private ratings private and avoid broadcasting full rows or missing deletions.
- Admin scorer and rating screens use PIN-checked server functions; rating detail queries are ephemeral and mounted only inside `AdminGate`. Why: individual votes must not enter public page data.
- Featured-match weather uses a browser-only React Query fetch and pure rules in `src/lib/weather.ts`, with its coordinates centralized there. Why: cache public forecasts without server dependencies and never substitute current weather for an unavailable match-hour forecast.
- Manual roster edits use match-locked, service-only SQL RPCs with expected source/target checks; the UI mirrors exact moves in `manual-roster.ts` and disables concurrent edits until saved. A manually edited match keeps `manual_roster` enabled so `_rebalance` cannot auto-fill its vacancies. Why: swaps must be atomic and never move unrelated players.

- Draft screens read public draft state with realtime invalidation and a polling fallback; captain tokens stay out of public state and selection is committed through atomic SQL RPCs. Why: reconnecting spectators stay current without exposing captain credentials or trusting browser turn checks.
- Player photos belong to players.photo_url (private storage paths); reads resolve avatars by player_id, including draft signup identities. Only PIN-checked signed uploads may replace a photo, with browser square resizing and server dimension validation; deleting a signup never deletes its player's photo. Why: portraits persist across matches without anonymous photo writes.

- Shared visual tokens govern all screens; homepage responsive composition and the shared header/mobile navigation reuse existing queries and membership-free device identity. Why: redesigns must preserve match operations and PIN-only administration.
- The match location popover uses field_name as its short label, location as its full address, and the existing notes field as the location administrator note. Why: location settings persist without schema or server changes.
- Announcements use public bounded reads; sending and deletion require server-side PIN validation. FCM tokens remain private in push_devices with hashed per-device ownership and no anonymous table access. Why: account-free notifications must not expose device tokens or allow anonymous broadcasts.
- The dedicated Firebase messaging worker uses /push/ scope, independent of the offline worker; web permission requires a top-level user gesture and native Android uses Capacitor token events only when the plugin is available; unavailable APKs offer an external Chrome link rather than web registration inside a WebView. Why: preserve existing offline behavior and prevent preview permission failures.
- Public Firebase browser configuration is allowlisted in getWebPushConfig and loaded before the permission click; sending credentials never cross that boundary. Why: connector runtime values work without exposing private keys or delaying the permission gesture.
- PlayerAvatar tiers reuse the leaderboards query key and memoize by ratings result; stats owns percentile bands and CSS draws external frames. Why: all player views share one public fetch without changing portrait sizes or admin rating tools.
