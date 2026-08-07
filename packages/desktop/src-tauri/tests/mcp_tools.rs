use serde_json::{json, Value};
use tempfile::TempDir;

use noteflow_lib::{mcp, vault_store};

fn sample_vault_json() -> String {
    json!({
        "id": "vault-test",
        "name": "Test vault",
        "notes": [
            {
                "id": "note-alpha",
                "title": "Alpha note",
                "body": "The first searchable body.",
                "path": "Notes/Alpha note.md",
                "tags": ["project", "alpha"],
                "attachments": [],
                "checklist": [],
                "flow": null,
                "createdAt": "2026-07-25T00:00:00.000Z",
                "updatedAt": "2026-07-25T00:00:00.000Z",
                "archivedAt": null
            },
            {
                "id": "note-archived",
                "title": "Hidden note",
                "body": "Archived content",
                "path": "Archive/Hidden note.md",
                "tags": [],
                "attachments": [],
                "checklist": [],
                "flow": null,
                "createdAt": "2026-07-25T00:00:00.000Z",
                "updatedAt": "2026-07-25T00:00:00.000Z",
                "archivedAt": "2026-07-25T00:00:00.000Z"
            }
        ],
        "boards": [],
        "activeBoardId": "default",
        "createdAt": "2026-07-25T00:00:00.000Z",
        "updatedAt": "2026-07-25T00:00:00.000Z"
    })
    .to_string()
}

fn tool_text(response: &Value) -> String {
    response["result"]["content"][0]["text"]
        .as_str()
        .expect("tool call should return text content")
        .to_string()
}

#[test]
fn exposes_only_approved_noteflow_tools() {
    assert_eq!(
        mcp::tool_names(),
        vec![
            "noteflow_list_notes",
            "noteflow_search_notes",
            "noteflow_read_note",
            "noteflow_create_note",
            "noteflow_update_note",
        ]
    );
}

#[test]
fn tools_list_returns_approved_noteflow_tools() {
    let response = mcp::handle_json_rpc(&json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/list"
    }));
    let tools = response["result"]["tools"]
        .as_array()
        .expect("tools/list should return an array");

    assert_eq!(tools.len(), 5);
    assert_eq!(tools[0]["name"], "noteflow_list_notes");
    assert_eq!(tools[4]["name"], "noteflow_update_note");
}

#[test]
fn tool_call_requires_a_connected_vault_folder() {
    let response = mcp::handle_json_rpc_with_vault(
        &json!({
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {
                "name": "noteflow_list_notes",
                "arguments": {}
            }
        }),
        None,
    );

    assert_eq!(
        response["error"]["message"],
        "Connect a NoteFlow vault folder before using MCP tools."
    );
}

#[test]
fn read_note_returns_note_body_from_vault_file() {
    let temp = TempDir::new().expect("temp vault folder");
    let folder = temp.path().to_string_lossy().to_string();
    vault_store::write_vault_file(&folder, &sample_vault_json()).expect("write vault");

    let response = mcp::handle_json_rpc_with_vault(
        &json!({
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {
                "name": "noteflow_read_note",
                "arguments": {
                    "noteId": "note-alpha"
                }
            }
        }),
        Some(&folder),
    );

    let json_response = serde_json::to_string_pretty(&response).unwrap_or_else(|_| response.to_string());
    assert!(json_response.contains("Alpha note"));
    assert!(json_response.contains("The first searchable body."));
}

#[test]
fn create_note_persists_note_to_vault_file() {
    let temp = TempDir::new().expect("temp vault folder");
    let folder = temp.path().to_string_lossy().to_string();
    vault_store::write_vault_file(&folder, &sample_vault_json()).expect("write vault");

    let response = mcp::handle_json_rpc_with_vault(
        &json!({
            "jsonrpc": "2.0",
            "id": 4,
            "method": "tools/call",
            "params": {
                "name": "noteflow_create_note",
                "arguments": {
                    "title": "Created from Codex",
                    "body": "Created through the MCP bridge.",
                    "tags": ["codex"]
                }
            }
        }),
        Some(&folder),
    );

    let json_response = serde_json::to_string_pretty(&response).unwrap_or_else(|_| response.to_string());
    assert!(json_response.contains("Created from Codex"));
    let stored = vault_store::read_vault_file(&folder)
        .expect("read vault")
        .expect("vault contents");
    assert!(stored.contains("Created through the MCP bridge."));
}

#[test]
fn create_note_starts_in_active_board_inbox() {
    let temp = TempDir::new().expect("temp vault folder");
    let folder = temp.path().to_string_lossy().to_string();
    let mut vault: Value = serde_json::from_str(&sample_vault_json()).expect("sample vault");
    vault["boards"] = json!([{
        "id": "default",
        "name": "Product flow",
        "columns": [
            { "id": "inbox", "name": "Inbox", "color": "blue", "archived": false },
            { "id": "doing", "name": "Doing", "color": "orange", "archived": false },
            { "id": "review", "name": "Review", "color": "purple", "archived": false },
            { "id": "done", "name": "Done", "color": "green", "archived": false }
        ]
    }]);
    vault_store::write_vault_file(&folder, &vault.to_string()).expect("write vault");

    let response = mcp::handle_json_rpc_with_vault(
        &json!({
            "jsonrpc": "2.0",
            "id": 6,
            "method": "tools/call",
            "params": {
                "name": "noteflow_create_note",
                "arguments": { "title": "Queued AI work" }
            }
        }),
        Some(&folder),
    );

    let created: Value = tool_text(&response).parse().expect("created note JSON");
    assert_eq!(created["flow"]["boardId"], "default");
    assert_eq!(created["flow"]["columnId"], "inbox");
}

#[test]
fn update_note_rejects_unknown_status_without_writing() {
    let temp = TempDir::new().expect("temp vault folder");
    let folder = temp.path().to_string_lossy().to_string();
    vault_store::write_vault_file(&folder, &sample_vault_json()).expect("write vault");
    let before = vault_store::read_vault_file(&folder).expect("read vault").expect("contents");

    let response = mcp::handle_json_rpc_with_vault(
        &json!({
            "jsonrpc": "2.0",
            "id": 7,
            "method": "tools/call",
            "params": {
                "name": "noteflow_update_note",
                "arguments": { "noteId": "note-alpha", "status": "shipping" }
            }
        }),
        Some(&folder),
    );

    assert!(response["error"]["message"]
        .as_str()
        .unwrap_or_default()
        .contains("Unknown Flow status"));
    let after = vault_store::read_vault_file(&folder).expect("read vault").expect("contents");
    assert_eq!(before, after);
}

#[test]
fn update_note_persists_note_changes_to_vault_file() {
    let temp = TempDir::new().expect("temp vault folder");
    let folder = temp.path().to_string_lossy().to_string();
    vault_store::write_vault_file(&folder, &sample_vault_json()).expect("write vault");

    let response = mcp::handle_json_rpc_with_vault(
        &json!({
            "jsonrpc": "2.0",
            "id": 5,
            "method": "tools/call",
            "params": {
                "name": "noteflow_update_note",
                "arguments": {
                    "noteId": "note-alpha",
                    "title": "Alpha renamed",
                    "body": "Updated by Codex."
                }
            }
        }),
        Some(&folder),
    );

    let json_response = serde_json::to_string_pretty(&response).unwrap_or_else(|_| response.to_string());
    assert!(json_response.contains("Alpha renamed"));
    let stored = vault_store::read_vault_file(&folder)
        .expect("read vault")
        .expect("vault contents");
    assert!(stored.contains("Updated by Codex."));
}
