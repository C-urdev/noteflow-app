use noteflow_lib::mcp::{codex_config_snippet, handle_json_rpc, new_mcp_token};
use serde_json::json;

#[test]
fn codex_config_uses_loopback_and_env_token() {
    let snippet = codex_config_snippet(47832);
    assert!(snippet.contains("[mcp_servers.noteflow]"));
    assert!(snippet.contains("http://127.0.0.1:47832/mcp"));
    assert!(snippet.contains("bearer_token_env_var = \"NOTEFLOW_MCP_TOKEN\""));
    assert!(!snippet.contains("0.0.0.0"));
}

#[test]
fn generated_token_is_long_enough_for_local_auth() {
    let token = new_mcp_token();
    assert!(token.len() >= 32);
}

#[test]
fn initialize_returns_noteflow_server_info() {
    let response = handle_json_rpc(&json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {}
    }));

    assert_eq!(response["jsonrpc"], "2.0");
    assert_eq!(response["id"], 1);
    assert_eq!(response["result"]["serverInfo"]["name"], "NoteFlow");
}

#[test]
fn initialize_echoes_a_supported_client_protocol_version() {
    let response = handle_json_rpc(&json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": { "protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": { "name": "test", "version": "0.0.0" } }
    }));

    assert_eq!(response["result"]["protocolVersion"], "2025-06-18");
}

#[test]
fn ping_returns_an_empty_result() {
    let response = handle_json_rpc(&json!({
        "jsonrpc": "2.0",
        "id": 7,
        "method": "ping",
        "params": {}
    }));

    assert_eq!(response["result"], json!({}));
    assert_eq!(response["id"], 7);
}
