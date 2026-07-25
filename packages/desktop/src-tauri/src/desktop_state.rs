#[derive(Debug)]
pub struct DesktopState {
    pub unlocked: bool,
    pub mcp_running: bool,
}

impl Default for DesktopState {
    fn default() -> Self {
        Self {
            unlocked: true,
            mcp_running: false,
        }
    }
}

pub fn lock_vault_state(state: &mut DesktopState) {
    state.unlocked = false;
    state.mcp_running = false;
}
