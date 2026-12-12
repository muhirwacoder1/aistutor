// Each WebAssembly instance belongs to one audio thread. JS only writes the
// fixed input buffers between calls. No heap allocation in the audio loop.
use std::cell::RefCell;
thread_local! {
    static INPUT: RefCell<[f32;1024]> = const { RefCell::new([0.;1024]) };
    static PCM: RefCell<[i16;2048]> = const { RefCell::new([0;2048]) };
    static FILTER: RefCell<Filter> = const { RefCell::new(Filter{phase:0,sum:0.,count:0,dc:0.}) };
    static GATE: RefCell<Gate> = const { RefCell::new(Gate{floor:0.003,startup:0,onset:0,quiet:0,volume:0.}) };
}
#[no_mangle]
pub fn input() -> *mut f32 {
    INPUT.with(|a| a.as_ptr().cast())
}
#[no_mangle]
pub fn pcm() -> *mut i16 {
    PCM.with(|a| a.as_ptr().cast())
}

struct Filter {
    phase: u32,
    sum: f64,
    count: u32,
    dc: f64,
}

#[no_mangle]
pub fn convert(len: usize, rate: u32) -> usize {
    if len > 1024 || !(8000..=384000).contains(&rate) {
        return 0;
    }
    INPUT.with_borrow(|input| {
        PCM.with_borrow_mut(|out| {
            FILTER.with_borrow_mut(|f| {
                let mut used = 0;
                for &x in &input[..len] {
                    f.sum += if x.is_finite() { x as f64 } else { 0. };
                    f.count += 1;
                    f.phase += 16000;
                    if f.phase < rate {
                        continue;
                    }
                    let v = f.sum / f.count as f64;
                    f.sum = 0.;
                    f.count = 0;
                    while f.phase >= rate {
                        f.phase -= rate;
                        // One-pole high pass at ~70 Hz on the 16 kHz signal.
                        f.dc += 0.027 * (v - f.dc);
                        let y = (v - f.dc).clamp(-1., 1.);
                        out[used] = (y * if y < 0. { 32768. } else { 32767. }).round() as i16;
                        used += 1;
                    }
                }
                used
            })
        })
    })
}

struct Gate {
    floor: f64,
    startup: u32,
    onset: u32,
    quiet: u32,
    volume: f64,
}
#[no_mangle]
pub fn reset() {
    GATE.with_borrow_mut(|g| {
        g.onset = 0;
        g.quiet = 0;
    });
}
#[no_mangle]
pub fn volume() -> f64 {
    GATE.with_borrow(|g| g.volume)
}

// One 20 ms packet. 0 = waiting, 1 = onset, 2 = active, 3 = end.
// The caller owns pre-roll, the utterance and trimming of quiet frames.
#[no_mangle]
pub fn detect(reply: bool, recorded: u32) -> u32 {
    let energy = PCM.with_borrow(|pcm| pcm[..320].iter().map(|&s| (s as f64).powi(2)).sum::<f64>());
    let rms = (energy / 320.).sqrt() / 32768.;
    GATE.with_borrow_mut(|g| {
        g.volume = (rms * 8.).min(1.);
        if g.startup < 8 && rms < 0.022 {
            g.floor += (rms - g.floor) * 0.4;
        }
        g.startup = g.startup.saturating_add(1);
        let threshold = if reply {
            (g.floor * 4.).max(0.046)
        } else {
            (g.floor * 2.8).max(0.016)
        };
        if recorded == 0 {
            if rms >= threshold {
                g.onset += 1;
            } else {
                g.floor += 0.035 * (rms.min(0.025) - g.floor);
                g.onset = g.onset.saturating_sub(2);
            }
            return (g.onset >= if reply { 11 } else { 5 }) as u32;
        }
        g.quiet = if rms >= threshold * 0.66 {
            0
        } else {
            g.quiet + 1
        };
        let count = recorded + 1;
        let pause = if count > 225 { 31 } else { 23 };
        if g.quiet >= pause || count >= 2150 {
            3
        } else {
            2
        }
    })
}
#[no_mangle]
pub fn quiet() -> u32 {
    GATE.with_borrow(|g| g.quiet)
}
