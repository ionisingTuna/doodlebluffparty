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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Each party game lives in `src/games/<id>/`: pure rules in `logic.ts` (a `GameLogic`), its screen as a component. Register it in `src/games/registry.ts` (server logic), `catalog.ts` (home screen) and `ui.tsx` (screen). Why: rooms, joining, turns sync and scores are shared; a new game only adds its rules and screen.
- Client code imports only types from `registry.ts` and `*/logic.ts`. Why: logic modules hold secret word lists.
- All room state is one JSON document in `rooms.state`, written only by server functions through `mutateRoom` (optimistic lock on `version`). Phones never read `rooms`; they listen for a data-free realtime broadcast on topic `room:<room id>` (sent by a trigger on `rooms`) and refetch their own redacted view; no table is readable from the browser. Why: keeps the secret word and liar off other players' phones and the room list private.
