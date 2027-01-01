//! Monotonic high-resolution QPC clock in milliseconds, sharing the exact same
//! timebase as `src-tauri/src/tablet_input.rs` for accurate input-to-present telemetry.

#[cfg(target_os = "windows")]
pub fn now_ms() -> f64 {
    use windows_sys::Win32::System::Performance::QueryPerformanceCounter;

    unsafe {
        let mut now = 0i64;
        QueryPerformanceCounter(&mut now);
        qpc_to_ms(now)
    }
}

/// A raw `QueryPerformanceCounter` value (e.g. from DXGI statistics) in [`now_ms`] time.
#[cfg(target_os = "windows")]
pub(crate) fn qpc_to_ms(ticks: i64) -> f64 {
    use std::sync::LazyLock;
    use windows_sys::Win32::System::Performance::QueryPerformanceFrequency;

    static FREQ_PER_MS: LazyLock<f64> = LazyLock::new(|| unsafe {
        let mut f = 0i64;
        QueryPerformanceFrequency(&mut f);
        if f > 0 {
            f as f64 / 1000.0
        } else {
            1.0
        }
    });

    ticks as f64 / *FREQ_PER_MS
}

#[cfg(not(target_os = "windows"))]
pub fn now_ms() -> f64 {
    use std::sync::LazyLock;
    use std::time::Instant;

    static EPOCH: LazyLock<Instant> = LazyLock::new(Instant::now);
    EPOCH.elapsed().as_secs_f64() * 1000.0
}
