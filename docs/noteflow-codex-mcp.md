# Using NoteFlow from Codex through MCP

1. Open the NoteFlow desktop app.
2. Open Settings -> MCP.
3. Select a production vault folder if NoteFlow is still in Preview storage.
4. Click Start MCP.
5. Set the generated token in your shell as `NOTEFLOW_MCP_TOKEN`.
6. Add the generated `[mcp_servers.noteflow]` block to `C:\Users\svcha\.codex\config.toml`.
7. Restart Codex, or reload MCP servers.
8. Ask Codex to list NoteFlow notes.

NoteFlow exposes only these MCP tools:

- `noteflow_list_notes`
- `noteflow_search_notes`
- `noteflow_read_note`
- `noteflow_create_note`
- `noteflow_update_note`

The NoteFlow MCP server listens only on `127.0.0.1`. Do not expose it through a public tunnel.

MCP starts only when you explicitly click Start MCP in Settings. Stopping MCP or locking the vault closes the local server.
