//! Late frame start: reads the pen as close to the next screen refresh as is safe.
//!
//! With a one-frame queue the swapchain frees its buffer right after a refresh. Drawing at once
//! leaves the finished frame waiting for the next refresh, and the line trails the pen by that
//! wait (about 10 ms at 60 Hz). [`FramePacer`] spends the wait BEFORE the last input drain
//! instead, leaving room for the measured CPU + GPU time of a frame and a safety margin. A late
//! frame costs a whole refresh, so every one of them widens the margin at once and it narrows
//! again only slowly.

/// Last refresh of the display the swapchain is on, in [`crate::clock::now_ms`] time.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct RefreshSample {
    pub at_ms: f64,
    /// Running number of that refresh.
    pub count: u32,
}

/// The swapchain had to be waited for at least this long, so frames follow each other.
const BLOCKED_MS: f64 = 0.5;
const MIN_PERIOD_MS: f64 = 2.0;
const MAX_PERIOD_MS: f64 = 50.0;
/// Refreshes older than this say nothing about the next one.
const MAX_SAMPLE_AGE_MS: f64 = 250.0;
const MIN_MARGIN_MS: f64 = 2.5;
const MAX_MARGIN_MS: f64 = 12.0;
const LATE_MARGIN_STEP_MS: f64 = 2.0;
/// Margin given back per frame that was on time.
const MARGIN_DECAY_MS: f64 = 0.004;
/// Waits shorter than this are not worth a sleep.
const MIN_DELAY_MS: f64 = 1.0;
/// The slowest of this many last measurements counts, so one hitch is soon forgotten.
const COST_HISTORY: usize = 8;
/// Frames between two GPU time measurements once the cost is known.
const MEASURE_EVERY: u32 = 6;

#[derive(Debug, Clone)]
pub struct FramePacer {
    last_refresh: Option<RefreshSample>,
    period_ms: f64,
    margin_ms: f64,
    costs_ms: [f64; COST_HISTORY],
    costs_known: usize,
    frames_since_measure: u32,
    /// When the buffer of the previous frame became free, if that frame was started late.
    delayed_from_ms: Option<f64>,
    late_frames: u64,
}

impl Default for FramePacer {
    fn default() -> Self {
        Self {
            last_refresh: None,
            period_ms: 0.0,
            margin_ms: MIN_MARGIN_MS,
            costs_ms: [0.0; COST_HISTORY],
            costs_known: 0,
            frames_since_measure: MEASURE_EVERY,
            delayed_from_ms: None,
            late_frames: 0,
        }
    }
}

impl FramePacer {
    /// How long to wait before reading the input of this frame. `blocked_ms` is the time the
    /// swapchain buffer was waited for, `refresh` the newest known refresh.
    pub fn delay_ms(&mut self, now_ms: f64, blocked_ms: f64, refresh: Option<RefreshSample>) -> f64 {
        let delayed_from = self.delayed_from_ms.take();
        if let Some(sample) = refresh {
            self.observe_refresh(sample);
        }
        if blocked_ms < BLOCKED_MS {
            return 0.0;
        }
        if let Some(from) = delayed_from {
            if self.period_ms > 0.0 && now_ms - from > self.period_ms * 1.5 {
                self.late_frames += 1;
                self.margin_ms = (self.margin_ms + LATE_MARGIN_STEP_MS).min(MAX_MARGIN_MS);
            } else {
                self.margin_ms = (self.margin_ms - MARGIN_DECAY_MS).max(MIN_MARGIN_MS);
            }
        }
        let Some(last) = refresh else { return 0.0 };
        let age = now_ms - last.at_ms;
        if self.period_ms <= 0.0 || self.costs_known < COST_HISTORY || !(0.0..MAX_SAMPLE_AGE_MS).contains(&age) {
            return 0.0;
        }
        let to_next = self.period_ms - age % self.period_ms;
        let cost_ms = self.costs_ms.iter().fold(0.0, |a: f64, &b| a.max(b));
        let delay = to_next - cost_ms * 1.25 - self.margin_ms;
        if delay < MIN_DELAY_MS {
            return 0.0;
        }
        self.delayed_from_ms = Some(now_ms);
        delay
    }

    fn observe_refresh(&mut self, sample: RefreshSample) {
        if let Some(prev) = self.last_refresh {
            let refreshes = sample.count.wrapping_sub(prev.count);
            if (1..=30).contains(&refreshes) {
                let period = (sample.at_ms - prev.at_ms) / f64::from(refreshes);
                if (MIN_PERIOD_MS..=MAX_PERIOD_MS).contains(&period) {
                    let moved = (period - self.period_ms).abs() > self.period_ms * 0.1;
                    // Another display or mode: take its rate at once.
                    self.period_ms = if moved { period } else { self.period_ms * 0.9 + period * 0.1 };
                }
            }
        }
        self.last_refresh = Some(sample);
    }

    /// Whether the GPU time of the frame just shown should be measured (the caller waits for it).
    pub fn wants_cost(&mut self, blocked_ms: f64) -> bool {
        // Without refresh times (Linux, macOS) no frame is delayed, so there is nothing to measure.
        if blocked_ms < BLOCKED_MS || self.last_refresh.is_none() {
            return false;
        }
        self.frames_since_measure += 1;
        self.frames_since_measure > MEASURE_EVERY || self.costs_known < COST_HISTORY
    }

    /// Time from the input drain of a frame until the GPU finished it.
    pub fn note_cost(&mut self, cost_ms: f64) {
        self.frames_since_measure = 0;
        if cost_ms.is_finite() && cost_ms > 0.0 {
            self.costs_ms.rotate_right(1);
            self.costs_ms[0] = cost_ms;
            self.costs_known = (self.costs_known + 1).min(COST_HISTORY);
        }
    }

    /// Frames that were started late and missed their refresh.
    pub fn late_frames(&self) -> u64 {
        self.late_frames
    }

    /// Forgets the display (new swapchain or device).
    pub fn reset(&mut self) {
        *self = Self { margin_ms: self.margin_ms, late_frames: self.late_frames, ..Self::default() };
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const P60: f64 = 1000.0 / 60.0;

    /// Runs `frames` back-to-back frames that take `cost` ms; returns the delays and the number
    /// of frames that missed their refresh.
    fn run(pacer: &mut FramePacer, period: f64, cost: impl Fn(u32) -> f64, frames: u32) -> (Vec<f64>, u32) {
        let (mut refresh, mut missed, mut delays) = (1000u32, 0, Vec::new());
        for i in 0..frames {
            let at = f64::from(refresh) * period;
            let now = at + 0.2;
            let delay = pacer.delay_ms(now, 5.0, Some(RefreshSample { at_ms: at, count: refresh }));
            let c = cost(i);
            if pacer.wants_cost(5.0) {
                pacer.note_cost(c);
            }
            let refreshes = ((0.2 + delay + c) / period).ceil().max(1.0) as u32;
            missed += u32::from(delay > 0.0 && refreshes > 1);
            refresh += refreshes;
            delays.push(delay);
        }
        (delays, missed)
    }

    #[test]
    fn light_frames_start_late_and_never_miss() {
        let (delays, missed) = run(&mut FramePacer::default(), P60, |_| 3.0, 300);
        assert_eq!(missed, 0);
        assert!(delays[299] > 9.0, "{}", delays[299]);
        assert_eq!(delays[0], 0.0, "nothing is known on the first frame");
    }

    #[test]
    fn heavy_frames_and_fast_displays_are_not_delayed() {
        let (delays, _) = run(&mut FramePacer::default(), P60, |_| 12.0, 50);
        assert!(delays.iter().all(|&d| d == 0.0));
        let (delays, _) = run(&mut FramePacer::default(), 1000.0 / 240.0, |_| 1.5, 50);
        assert!(delays.iter().all(|&d| d == 0.0));
    }

    #[test]
    fn misses_widen_the_margin_and_die_out() {
        // Every 5th frame is far heavier than the measured ones.
        let mut pacer = FramePacer::default();
        let (_, first) = run(&mut pacer, P60, |i| if i % 5 == 4 { 8.0 } else { 2.0 }, 200);
        let (_, later) = run(&mut pacer, P60, |i| if i % 5 == 4 { 8.0 } else { 2.0 }, 400);
        assert!(first <= 6, "{first}");
        assert!(later <= 3, "{later}");
    }

    #[test]
    fn one_hitch_is_soon_forgotten() {
        let mut pacer = FramePacer::default();
        let (delays, _) = run(&mut pacer, P60, |i| if i == 2 { 320.0 } else { 3.0 }, 90);
        assert_eq!(delays[10], 0.0);
        assert!(delays[89] > 9.0, "{}", delays[89]);
    }

    #[test]
    fn a_single_frame_after_a_pause_is_drawn_at_once() {
        let mut pacer = FramePacer::default();
        run(&mut pacer, P60, |_| 3.0, 60);
        let r = RefreshSample { at_ms: 1060.0 * P60, count: 1060 };
        assert_eq!(pacer.delay_ms(r.at_ms + 1.0, 0.0, Some(r)), 0.0);
        assert_eq!(pacer.delay_ms(r.at_ms + 900.0, 5.0, Some(r)), 0.0, "old refresh");
        assert_eq!(pacer.delay_ms(r.at_ms + 1.0, 5.0, None), 0.0, "no refresh known");
    }

    #[test]
    fn follows_the_window_to_another_display() {
        let mut pacer = FramePacer::default();
        run(&mut pacer, P60, |_| 3.0, 60);
        let (delays, missed) = run(&mut pacer, 1000.0 / 90.0, |_| 3.0, 60);
        assert!(missed <= 1, "{missed}");
        assert!(delays[59] > 2.0 && delays[59] < 6.0, "{}", delays[59]);
    }
}
