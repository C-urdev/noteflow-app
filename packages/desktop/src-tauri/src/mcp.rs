use std::{
    collections::HashMap,
    io::{BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    thread::{self, JoinHandle},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use rand::{rngs::OsRng, RngCore};
use serde::Serialize;
use serde_json::{json, Value};

use crate::vault_store;

const TOKEN_ENV_VAR: &str = "NOTEFLOW_MCP_TOKEN";

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpStatus {
    pub running: bool,
    pub port: Option<u16>,
    pub token_env_var: String,
    pub config_snippet: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpStartResult {
    pub status: McpStatus,
    pub token: String,
}

struct McpRuntime {
    port: u16,
    token: String,
    vault_path: Option<String>,
    stop: Arc<AtomicBool>,
    handle: JoinHandle<()>,
}

#[derive(Default)]
pub struct McpServerState {
    runtime: Option<McpRuntime>,
}

pub fn codex_config_snippet(port: u16) -> String {
    format!(
        "[mcp_servers.noteflow]\nurl = \"http://127.0.0.1:{port}/mcp\"\nbearer_token_env_var = \"{TOKEN_ENV_VAR}\""
    )
}

pub fn new_mcp_token() -> String {
    let mut bytes = [0_u8; 32];
    OsRng.fill_bytes(&mut bytes);
    URL_SAFE_NO_PAD.encode(bytes)
}

pub fn tool_names() -> Vec<&'static str> {
    vec![
        "noteflow_list_notes",
        "noteflow_search_notes",
        "noteflow_read_note",
        "noteflow_create_note",
        "noteflow_update_note",
    ]
}

pub fn handle_json_rpc(request: &Value) -> Value {
    handle_json_rpc_with_vault(request, None)
}

const SUPPORTED_PROTOCOL_VERSIONS: &[&str] = &[
    "2024-11-05",
    "2025-03-26",
    "2025-06-18",
    "2025-11-25",
];

fn negotiated_protocol_version(request: &Value) -> &str {
    let requested = request
        .get("params")
        .and_then(|params| params.get("protocolVersion"))
        .and_then(Value::as_str);
    if let Some(version) = requested {
        if SUPPORTED_PROTOCOL_VERSIONS.contains(&version) {
            return version;
        }
    }
    "2025-11-25"
}

pub fn handle_json_rpc_with_vault(request: &Value, vault_path: Option<&str>) -> Value {
    let id = request.get("id").cloned().unwrap_or(Value::Null);
    match request.get("method").and_then(Value::as_str) {
        Some("initialize") => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "protocolVersion": negotiated_protocol_version(request),
                "capabilities": {
                    "tools": {}
                },
                "serverInfo": {
                    "name": "NoteFlow",
                    "version": env!("CARGO_PKG_VERSION")
                }
            }
        }),
        Some("ping") => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {}
        }),
        Some("tools/list") => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "tools": tool_definitions()
            }
        }),
        Some("tools/call") => handle_tool_call(id, request.get("params"), vault_path),
        _ => rpc_error(id, -32601, "Unsupported NoteFlow MCP method."),
    }
}

fn tool_definitions() -> Vec<Value> {
    vec![
        json!({
            "name": "noteflow_list_notes",
            "description": "List active NoteFlow notes with id, title, path, tags, and updated time.",
            "inputSchema": {
                "type": "object",
                "properties": {},
                "additionalProperties": false
            }
        }),
        json!({
            "name": "noteflow_search_notes",
            "description": "Search active NoteFlow notes by title, body, path, or tag.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Case-insensitive search text."
                    }
                },
                "required": ["query"],
                "additionalProperties": false
            }
        }),
        json!({
            "name": "noteflow_read_note",
            "description": "Read one active NoteFlow note by id.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "noteId": {
                        "type": "string",
                        "description": "The NoteFlow note id."
                    }
                },
                "required": ["noteId"],
                "additionalProperties": false
            }
        }),
        json!({
            "name": "noteflow_create_note",
            "description": "Create a new NoteFlow note in the connected local vault.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "title": { "type": "string" },
                    "body": { "type": "string" },
                    "path": { "type": "string" },
                    "tags": {
                        "type": "array",
                        "items": { "type": "string" }
                    }
                },
                "required": ["title"],
                "additionalProperties": false
            }
        }),
        json!({
            "name": "noteflow_update_note",
            "description": "Update title, body, path, tags, or Flow status. AI work should move the note from inbox to doing when work starts, review while testing, and done when complete.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "noteId": { "type": "string" },
                    "title": { "type": "string" },
                    "body": { "type": "string" },
                    "path": { "type": "string" },
                    "status": {
                        "type": "string",
                        "description": "Flow column status: 'inbox', 'doing', 'review', or 'done'."
                    },
                    "tags": {
                        "type": "array",
                        "items": { "type": "string" }
                    }
                },
                "required": ["noteId"],
                "additionalProperties": false
            }
        }),
    ]
}

fn handle_tool_call(id: Value, params: Option<&Value>, vault_path: Option<&str>) -> Value {
    let Some(params) = params else {
        return rpc_error(id, -32602, "MCP tool call parameters are required.");
    };
    let Some(name) = params.get("name").and_then(Value::as_str) else {
        return rpc_error(id, -32602, "MCP tool name is required.");
    };
    if !tool_names().contains(&name) {
        return rpc_error(id, -32601, "Unsupported NoteFlow MCP tool.");
    }
    let Some(vault_path) = vault_path.filter(|path| !path.trim().is_empty()) else {
        return rpc_error(
            id,
            -32000,
            "Connect a NoteFlow vault folder before using MCP tools.",
        );
    };

    let arguments = params.get("arguments").unwrap_or(&Value::Null);
    match dispatch_tool(name, arguments, vault_path) {
        Ok(value) => text_result(id, value),
        Err(message) => rpc_error(id, -32000, message),
    }
}

fn dispatch_tool(name: &str, arguments: &Value, vault_path: &str) -> Result<Value, String> {
    match name {
        "noteflow_list_notes" => list_notes(vault_path),
        "noteflow_search_notes" => search_notes(vault_path, required_string(arguments, "query")?),
        "noteflow_read_note" => read_note(vault_path, required_string(arguments, "noteId")?),
        "noteflow_create_note" => create_note(vault_path, arguments),
        "noteflow_update_note" => update_note(vault_path, arguments),
        _ => Err("Unsupported NoteFlow MCP tool.".to_string()),
    }
}

fn list_notes(vault_path: &str) -> Result<Value, String> {
    let vault = load_vault(vault_path)?;
    Ok(json!({
        "notes": active_notes(&vault)
            .into_iter()
            .map(note_summary)
            .collect::<Vec<_>>()
    }))
}

fn search_notes(vault_path: &str, query: &str) -> Result<Value, String> {
    let query = query.trim().to_ascii_lowercase();
    if query.is_empty() {
        return Err("Search query is required.".to_string());
    }

    let vault = load_vault(vault_path)?;
    let matches = active_notes(&vault)
        .into_iter()
        .filter(|note| note_matches(note, &query))
        .map(note_summary)
        .collect::<Vec<_>>();
    Ok(json!({ "notes": matches }))
}

fn read_note(vault_path: &str, note_id: &str) -> Result<Value, String> {
    let vault = load_vault(vault_path)?;
    let note = active_notes(&vault)
        .into_iter()
        .find(|note| note.get("id").and_then(Value::as_str) == Some(note_id))
        .ok_or_else(|| format!("Note not found: {note_id}"))?;
    Ok(note.clone())
}

fn create_note(vault_path: &str, arguments: &Value) -> Result<Value, String> {
    let title = required_string(arguments, "title")?.trim().to_string();
    if title.is_empty() {
        return Err("Note title is required.".to_string());
    }

    let mut vault = load_vault(vault_path)?;
    let now = current_timestamp();
    let body = optional_string(arguments, "body").unwrap_or_default();
    let path = optional_string(arguments, "path")
        .map(str::to_string)
        .unwrap_or_else(|| format!("Notes/{}.md", safe_note_file_name(&title)));
    let flow = default_inbox_flow(&vault);
    let note = json!({
        "id": format!("note-{}", current_millis()),
        "title": title,
        "body": body,
        "path": path,
        "tags": optional_string_array(arguments, "tags")?,
        "attachments": [],
        "checklist": [],
        "flow": flow,
        "createdAt": now,
        "updatedAt": now,
        "archivedAt": null
    });

    notes_array_mut(&mut vault)?.push(note.clone());
    mark_vault_updated(&mut vault);
    save_vault(vault_path, &vault)?;
    Ok(note)
}

fn update_note(vault_path: &str, arguments: &Value) -> Result<Value, String> {
    let note_id = required_string(arguments, "noteId")?.to_string();
    let mut vault = load_vault(vault_path)?;
    let now = current_timestamp();
    if let Some(status) = optional_string(arguments, "status") {
        if !["inbox", "doing", "review", "done"].contains(&status) {
            return Err(format!("Unknown Flow status: {status}. Use inbox, doing, review, or done."));
        }
    }
    let updated_note = {
        let note = notes_array_mut(&mut vault)?
            .iter_mut()
            .find(|note| {
                note.get("id").and_then(Value::as_str) == Some(note_id.as_str())
                    && is_active_note(note)
            })
            .ok_or_else(|| format!("Note not found: {note_id}"))?;

        if let Some(title) = optional_string(arguments, "title") {
            note["title"] = Value::String(title.to_string());
        }
        if let Some(body) = optional_string(arguments, "body") {
            note["body"] = Value::String(body.to_string());
        }
        if let Some(path) = optional_string(arguments, "path") {
            note["path"] = Value::String(path.to_string());
        }
        if let Some(status) = optional_string(arguments, "status") {
            let board_id = note
                .get("flow")
                .and_then(|f| f.get("boardId"))
                .and_then(Value::as_str)
                .unwrap_or("default");
            let pinned = note
                .get("flow")
                .and_then(|f| f.get("pinned"))
                .and_then(Value::as_bool)
                .unwrap_or(false);
            let priority = note
                .get("flow")
                .and_then(|f| f.get("priority"))
                .and_then(Value::as_str)
                .unwrap_or("medium");
            let sort_order = note
                .get("flow")
                .and_then(|f| f.get("sortOrder"))
                .and_then(Value::as_i64)
                .unwrap_or(0);
            let due_date = note
                .get("flow")
                .and_then(|f| f.get("dueDate"))
                .cloned()
                .unwrap_or(Value::Null);
            note["flow"] = json!({
                "boardId": board_id,
                "columnId": status,
                "dueDate": due_date,
                "pinned": pinned,
                "priority": priority,
                "sortOrder": sort_order
            });
        }
        if arguments.get("tags").is_some() {
            note["tags"] = Value::Array(
                optional_string_array(arguments, "tags")?
                    .into_iter()
                    .map(Value::String)
                    .collect(),
            );
        }
        note["updatedAt"] = Value::String(now);
        note.clone()
    };

    mark_vault_updated(&mut vault);
    save_vault(vault_path, &vault)?;
    Ok(updated_note)
}

fn default_inbox_flow(vault: &Value) -> Value {
    let active_board_id = vault
        .get("activeBoardId")
        .and_then(Value::as_str)
        .unwrap_or("default");
    let Some(board) = vault
        .get("boards")
        .and_then(Value::as_array)
        .and_then(|boards| boards.iter().find(|board| {
            board.get("id").and_then(Value::as_str) == Some(active_board_id)
        }))
    else {
        return Value::Null;
    };
    let Some(inbox) = board
        .get("columns")
        .and_then(Value::as_array)
        .and_then(|columns| columns.iter().find(|column| {
            column.get("id").and_then(Value::as_str) == Some("inbox")
                && !column.get("archived").and_then(Value::as_bool).unwrap_or(false)
        }))
    else {
        return Value::Null;
    };
    let board_id = board.get("id").cloned().unwrap_or_else(|| json!(active_board_id));
    let column_id = inbox.get("id").cloned().unwrap_or_else(|| json!("inbox"));
    json!({
        "boardId": board_id,
        "columnId": column_id,
        "priority": "medium",
        "dueDate": null,
        "pinned": false,
        "sortOrder": 0
    })
}

fn load_vault(vault_path: &str) -> Result<Value, String> {
    let Some(contents) = vault_store::read_vault_file(vault_path)? else {
        return Err("No NoteFlow vault file exists in the connected folder.".to_string());
    };
    serde_json::from_str(&contents)
        .map_err(|error| format!("Unable to parse NoteFlow vault: {error}"))
}

fn save_vault(vault_path: &str, vault: &Value) -> Result<(), String> {
    let contents = serde_json::to_string_pretty(vault)
        .map_err(|error| format!("Unable to serialize NoteFlow vault: {error}"))?;
    vault_store::write_vault_file(vault_path, &contents)
}

fn notes_array_mut(vault: &mut Value) -> Result<&mut Vec<Value>, String> {
    vault
        .get_mut("notes")
        .and_then(Value::as_array_mut)
        .ok_or_else(|| "NoteFlow vault is missing its notes array.".to_string())
}

fn active_notes(vault: &Value) -> Vec<&Value> {
    vault
        .get("notes")
        .and_then(Value::as_array)
        .map(|notes| notes.iter().filter(|note| is_active_note(note)).collect())
        .unwrap_or_default()
}

fn is_active_note(note: &Value) -> bool {
    note.get("archivedAt").is_none_or(Value::is_null)
}

fn note_summary(note: &Value) -> Value {
    json!({
        "id": note.get("id").cloned().unwrap_or(Value::Null),
        "title": note.get("title").cloned().unwrap_or(Value::Null),
        "path": note.get("path").cloned().unwrap_or(Value::Null),
        "tags": note.get("tags").cloned().unwrap_or_else(|| json!([])),
        "updatedAt": note.get("updatedAt").cloned().unwrap_or(Value::Null)
    })
}

fn note_matches(note: &Value, query: &str) -> bool {
    searchable_note_fields(note)
        .into_iter()
        .any(|value| value.to_ascii_lowercase().contains(query))
}

fn searchable_note_fields(note: &Value) -> Vec<String> {
    let mut fields = Vec::new();
    for key in ["title", "body", "path"] {
        if let Some(value) = note.get(key).and_then(Value::as_str) {
            fields.push(value.to_string());
        }
    }
    if let Some(tags) = note.get("tags").and_then(Value::as_array) {
        fields.extend(tags.iter().filter_map(Value::as_str).map(str::to_string));
    }
    fields
}

fn required_string<'a>(arguments: &'a Value, key: &str) -> Result<&'a str, String> {
    arguments
        .get(key)
        .and_then(Value::as_str)
        .ok_or_else(|| format!("MCP argument `{key}` is required."))
}

fn optional_string<'a>(arguments: &'a Value, key: &str) -> Option<&'a str> {
    arguments.get(key).and_then(Value::as_str)
}

fn optional_string_array(arguments: &Value, key: &str) -> Result<Vec<String>, String> {
    let Some(value) = arguments.get(key) else {
        return Ok(Vec::new());
    };
    value
        .as_array()
        .ok_or_else(|| format!("MCP argument `{key}` must be an array of strings."))?
        .iter()
        .map(|item| {
            item.as_str()
                .map(str::to_string)
                .ok_or_else(|| format!("MCP argument `{key}` must be an array of strings."))
        })
        .collect()
}

fn mark_vault_updated(vault: &mut Value) {
    vault["updatedAt"] = Value::String(current_timestamp());
}

fn safe_note_file_name(title: &str) -> String {
    title
        .chars()
        .map(|character| match character {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '-',
            _ => character,
        })
        .collect()
}

fn current_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
}

fn current_timestamp() -> String {
    format!("{}", current_millis())
}

fn text_result(id: Value, value: Value) -> Value {
    json!({
        "jsonrpc": "2.0",
        "id": id,
        "result": {
            "content": [
                {
                    "type": "text",
                    "text": serde_json::to_string_pretty(&value).unwrap_or_else(|_| value.to_string())
                }
            ]
        }
    })
}

fn rpc_error(id: Value, code: i64, message: impl Into<String>) -> Value {
    json!({
        "jsonrpc": "2.0",
        "id": id,
        "error": {
            "code": code,
            "message": message.into()
        }
    })
}

impl McpServerState {
    pub fn status(&self) -> McpStatus {
        let port = self.runtime.as_ref().map(|runtime| runtime.port);
        McpStatus {
            running: self.runtime.is_some(),
            port,
            token_env_var: TOKEN_ENV_VAR.to_string(),
            config_snippet: port.map(codex_config_snippet),
        }
    }

    pub fn start(
        &mut self,
        requested_port: u16,
        vault_path: Option<String>,
    ) -> Result<McpStartResult, String> {
        if let Some(runtime) = &self.runtime {
            if runtime.vault_path != vault_path {
                return Err(
                    "Stop NoteFlow MCP before changing the connected vault folder.".to_string(),
                );
            }
            return Ok(McpStartResult {
                status: self.status(),
                token: runtime.token.clone(),
            });
        }

        let token = new_mcp_token();
        let runtime = spawn_mcp_server(requested_port, token.clone(), vault_path)?;
        self.runtime = Some(runtime);
        Ok(McpStartResult {
            status: self.status(),
            token,
        })
    }

    pub fn stop(&mut self) {
        let Some(runtime) = self.runtime.take() else {
            return;
        };
        runtime.stop.store(true, Ordering::SeqCst);
        let _ = TcpStream::connect(("127.0.0.1", runtime.port));
        let _ = runtime.handle.join();
    }
}

fn spawn_mcp_server(
    requested_port: u16,
    token: String,
    vault_path: Option<String>,
) -> Result<McpRuntime, String> {
    let listener = TcpListener::bind(("127.0.0.1", requested_port))
        .map_err(|error| format!("Unable to bind NoteFlow MCP server: {error}"))?;
    listener
        .set_nonblocking(true)
        .map_err(|error| format!("Unable to configure NoteFlow MCP server: {error}"))?;
    let port = listener
        .local_addr()
        .map_err(|error| format!("Unable to read NoteFlow MCP address: {error}"))?
        .port();
    let stop = Arc::new(AtomicBool::new(false));
    let thread_stop = Arc::clone(&stop);
    let thread_token = token.clone();
    let thread_vault_path = vault_path.clone();
    let handle =
        thread::spawn(move || serve_loop(listener, thread_stop, thread_token, thread_vault_path));

    Ok(McpRuntime {
        port,
        token,
        vault_path,
        stop,
        handle,
    })
}

fn serve_loop(
    listener: TcpListener,
    stop: Arc<AtomicBool>,
    token: String,
    vault_path: Option<String>,
) {
    while !stop.load(Ordering::SeqCst) {
        match listener.accept() {
            Ok((stream, _)) => handle_stream(stream, &token, vault_path.as_deref()),
            Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(25));
            }
            Err(_) => break,
        }
    }
}

fn handle_stream(mut stream: TcpStream, token: &str, vault_path: Option<&str>) {
    let response = match read_http_request(&stream) {
        Ok(request) => route_http_request(request, token, vault_path),
        Err(_) => http_response(400, "application/json", r#"{"error":"Bad request"}"#),
    };
    let _ = stream.write_all(response.as_bytes());
}

struct HttpRequest {
    request_line: String,
    headers: HashMap<String, String>,
    body: String,
}

fn read_http_request(stream: &TcpStream) -> Result<HttpRequest, String> {
    stream
        .set_read_timeout(Some(Duration::from_millis(750)))
        .map_err(|error| format!("Unable to set MCP read timeout: {error}"))?;
    let mut reader = BufReader::new(stream);
    let mut request_line = String::new();
    reader
        .read_line(&mut request_line)
        .map_err(|error| format!("Unable to read MCP request line: {error}"))?;

    let mut headers = HashMap::new();
    loop {
        let mut line = String::new();
        reader
            .read_line(&mut line)
            .map_err(|error| format!("Unable to read MCP header: {error}"))?;
        if line == "\r\n" || line == "\n" || line.is_empty() {
            break;
        }
        if let Some((name, value)) = line.split_once(':') {
            headers.insert(name.trim().to_ascii_lowercase(), value.trim().to_string());
        }
    }

    let content_length = headers
        .get("content-length")
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or(0);
    let mut body_bytes = vec![0_u8; content_length];
    if content_length > 0 {
        reader
            .read_exact(&mut body_bytes)
            .map_err(|error| format!("Unable to read MCP body: {error}"))?;
    }

    Ok(HttpRequest {
        request_line: request_line.trim().to_string(),
        headers,
        body: String::from_utf8(body_bytes).map_err(|_| "MCP body is not UTF-8.".to_string())?,
    })
}

fn route_http_request(request: HttpRequest, token: &str, vault_path: Option<&str>) -> String {
    if !request.request_line.starts_with("POST /mcp ") {
        let method = request
            .request_line
            .split_whitespace()
            .next()
            .unwrap_or("GET");
        if method == "GET" || method == "DELETE" {
            return http_response(405, "application/json", r#"{"error":"Method not allowed"}"#);
        }
        return http_response(404, "application/json", r#"{"error":"Not found"}"#);
    }
    let expected_authorization = format!("Bearer {token}");
    if request.headers.get("authorization") != Some(&expected_authorization) {
        return http_response(401, "application/json", r#"{"error":"Unauthorized"}"#);
    }

    let Ok(value) = serde_json::from_str::<Value>(&request.body) else {
        return http_response(400, "application/json", r#"{"error":"Invalid JSON"}"#);
    };
    let is_notification = match value.get("id") {
        None => true,
        Some(Value::Null) => true,
        Some(_) => false,
    };
    if is_notification {
        return http_response(202, "application/json", "");
    }
    http_response(
        200,
        "application/json",
        &handle_json_rpc_with_vault(&value, vault_path).to_string(),
    )
}

fn http_response(status: u16, content_type: &str, body: &str) -> String {
    let reason = match status {
        200 => "OK",
        202 => "Accepted",
        400 => "Bad Request",
        401 => "Unauthorized",
        404 => "Not Found",
        405 => "Method Not Allowed",
        _ => "Internal Server Error",
    };
    format!(
        "HTTP/1.1 {status} {reason}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.as_bytes().len()
    )
}
