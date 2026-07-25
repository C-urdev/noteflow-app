use std::{
    collections::HashMap,
    io::{BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    thread::{self, JoinHandle},
    time::Duration,
};

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use rand::{rngs::OsRng, RngCore};
use serde::Serialize;
use serde_json::{json, Value};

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

pub fn handle_json_rpc(request: &Value) -> Value {
    let id = request.get("id").cloned().unwrap_or(Value::Null);
    match request.get("method").and_then(Value::as_str) {
        Some("initialize") => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "protocolVersion": "2025-11-25",
                "capabilities": {
                    "tools": {}
                },
                "serverInfo": {
                    "name": "NoteFlow",
                    "version": env!("CARGO_PKG_VERSION")
                }
            }
        }),
        Some("tools/list") => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "tools": []
            }
        }),
        Some("tools/call") => json!({
            "jsonrpc": "2.0",
            "id": id,
            "error": {
                "code": -32601,
                "message": "NoteFlow MCP tools are not registered yet."
            }
        }),
        _ => json!({
            "jsonrpc": "2.0",
            "id": id,
            "error": {
                "code": -32601,
                "message": "Unsupported NoteFlow MCP method."
            }
        }),
    }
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

    pub fn start(&mut self, requested_port: u16) -> Result<McpStartResult, String> {
        if let Some(runtime) = &self.runtime {
            return Ok(McpStartResult {
                status: self.status(),
                token: runtime.token.clone(),
            });
        }

        let token = new_mcp_token();
        let runtime = spawn_mcp_server(requested_port, token.clone())?;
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

fn spawn_mcp_server(requested_port: u16, token: String) -> Result<McpRuntime, String> {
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
    let handle = thread::spawn(move || serve_loop(listener, thread_stop, thread_token));

    Ok(McpRuntime {
        port,
        token,
        stop,
        handle,
    })
}

fn serve_loop(listener: TcpListener, stop: Arc<AtomicBool>, token: String) {
    while !stop.load(Ordering::SeqCst) {
        match listener.accept() {
            Ok((stream, _)) => handle_stream(stream, &token),
            Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(25));
            }
            Err(_) => break,
        }
    }
}

fn handle_stream(mut stream: TcpStream, token: &str) {
    let response = match read_http_request(&stream) {
        Ok(request) => route_http_request(request, token),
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

fn route_http_request(request: HttpRequest, token: &str) -> String {
    if !request.request_line.starts_with("POST /mcp ") {
        return http_response(404, "application/json", r#"{"error":"Not found"}"#);
    }
    let expected_authorization = format!("Bearer {token}");
    if request.headers.get("authorization") != Some(&expected_authorization) {
        return http_response(401, "application/json", r#"{"error":"Unauthorized"}"#);
    }

    let Ok(value) = serde_json::from_str::<Value>(&request.body) else {
        return http_response(400, "application/json", r#"{"error":"Invalid JSON"}"#);
    };
    http_response(200, "application/json", &handle_json_rpc(&value).to_string())
}

fn http_response(status: u16, content_type: &str, body: &str) -> String {
    let reason = match status {
        200 => "OK",
        400 => "Bad Request",
        401 => "Unauthorized",
        404 => "Not Found",
        _ => "Internal Server Error",
    };
    format!(
        "HTTP/1.1 {status} {reason}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.as_bytes().len()
    )
}
