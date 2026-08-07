use noteflow_lib::mcp::McpServerState;
use std::io::{Read, Write};
use std::net::TcpStream;

fn request(port: u16, raw: &str) -> (String, String) {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
    stream.write_all(raw.as_bytes()).unwrap();
    let mut buf = String::new();
    stream.read_to_string(&mut buf).unwrap();
    let mut parts = buf.splitn(2, "\r\n\r\n");
    let head = parts.next().unwrap_or_default().to_string();
    let body = parts.next().unwrap_or_default().to_string();
    (head, body)
}

fn raw(method: &str, path: &str, token: &str, body: &str) -> String {
    let auth = if token.is_empty() {
        String::new()
    } else {
        format!("Authorization: Bearer {token}\r\n")
    };
    format!(
        "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\n{auth}Content-Length: {}\r\n\r\n{body}",
        body.len()
    )
}

#[test]
fn live_http_server_complies_with_streamable_http() {
    let dir = std::env::temp_dir().join(format!("noteflow-e2e-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let vault = r#"{
        "notes": [
            {
                "id": "note-1",
                "title": "Hello",
                "body": "world",
                "path": "Notes/Hello.md",
                "tags": ["test"],
                "attachments": [],
                "createdAt": 1700000000000,
                "updatedAt": 1700000000000,
                "deleted": false
            }
        ]
    }"#;
    std::fs::write(dir.join("noteflow.vault.json"), vault).unwrap();

    let mut state = McpServerState::default();
    let started = state
        .start(0, Some(dir.to_str().unwrap().to_string()))
        .unwrap();
    let port = started.status.port.unwrap();
    let token = &started.token;

    let (head, _) = request(port, "GET /mcp HTTP/1.1\r\nHost: x\r\n\r\n");
    assert!(head.starts_with("HTTP/1.1 405"), "GET should be 405, got {head}");

    let (head, _) = request(port, &raw("POST", "/mcp", "", r#"{"jsonrpc":"2.0","id":1,"method":"ping"}"#));
    assert!(head.starts_with("HTTP/1.1 401"), "missing token should be 401, got {head}");

    let init_body = r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}"#;
    let (head, body) = request(port, &raw("POST", "/mcp", token, init_body));
    assert!(head.starts_with("HTTP/1.1 200"), "initialize should be 200, got {head}");
    let init: serde_json::Value = serde_json::from_str(&body).unwrap();
    assert_eq!(init["result"]["protocolVersion"], "2025-11-25");
    assert_eq!(init["result"]["serverInfo"]["name"], "NoteFlow");
    assert_eq!(init["id"], 1);

    let notif = r#"{"jsonrpc":"2.0","method":"notifications/initialized","params":{}}"#;
    let (head, body) = request(port, &raw("POST", "/mcp", token, notif));
    assert!(head.starts_with("HTTP/1.1 202"), "notification should be 202, got {head}");
    assert!(body.trim().is_empty(), "notification body should be empty, got {body}");

    let list_tools_body = r#"{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}"#;
    let (head, body) = request(port, &raw("POST", "/mcp", token, list_tools_body));
    assert!(head.starts_with("HTTP/1.1 200"), "tools/list should be 200, got {head}");
    let listed: serde_json::Value = serde_json::from_str(&body).unwrap();
    let names: Vec<&str> = listed["result"]["tools"]
        .as_array()
        .unwrap()
        .iter()
        .filter_map(|t| t["name"].as_str())
        .collect();
    assert!(names.contains(&"noteflow_list_notes"));
    assert!(names.contains(&"noteflow_read_note"));
    assert!(names.contains(&"noteflow_create_note"));
    assert_eq!(names.len(), 5);

    let read_body = r#"{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"noteflow_read_note","arguments":{"noteId":"note-1"}}}"#;
    let (head, body) = request(port, &raw("POST", "/mcp", token, read_body));
    assert!(head.starts_with("HTTP/1.1 200"), "tools/call should be 200, got {head}");
    let read: serde_json::Value = serde_json::from_str(&body).unwrap();
    assert!(body.contains("Hello"), "note body missing: {body}");
    assert!(read["result"]["content"].is_array());

    let create_body = r#"{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"noteflow_create_note","arguments":{"title":"Second","body":"note"}}}"#;
    let (head, create_resp) = request(port, &raw("POST", "/mcp", token, create_body));
    assert!(head.starts_with("HTTP/1.1 200"), "create should be 200, got {head}");
    eprintln!("CREATE RESPONSE: {create_resp}");

    let call_list_body = r#"{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"noteflow_list_notes","arguments":{}}}"#;
    let (_, list_resp) = request(port, &raw("POST", "/mcp", token, call_list_body));
    eprintln!("LIST NOTES RESPONSE: {list_resp}");
    let listed: serde_json::Value = serde_json::from_str(&list_resp).unwrap();
    let count = listed["result"]["content"][0]["text"]
        .as_str()
        .map(|json_str| serde_json::from_str::<serde_json::Value>(json_str))
        .and_then(|v| v.ok())
        .and_then(|v| v.get("notes")
            .and_then(|notes| notes.as_array())
            .map(|a| a.len()))
        .unwrap_or(0);
    assert_eq!(count, 2, "expected 2 notes after create");

    state.stop();
    let _ = std::fs::remove_dir_all(&dir);
}
