#[derive(Debug, Default)]
pub struct DesktopState {
    pub unlocked: bool,
    pub mcp_running: bool,
}

pub fn lock_vault_state(state: &mut DesktopState) {
    state.unlocked = false;
    state.mcp_running = false;
}
