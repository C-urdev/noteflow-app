use noteflow_lib::desktop_state::{lock_vault_state, DesktopState};

#[test]
fn locking_vault_stops_mcp_state() {
    let mut state = DesktopState {
        unlocked: true,
        mcp_running: true,
    };

    lock_vault_state(&mut state);

    assert!(!state.unlocked);
    assert!(!state.mcp_running);
}
