fn main() {
    let n: i32 = std::env::args().nth(1)
        .and_then(|s| s.parse().ok()).unwrap_or(8);
    let mut h: f64 = 0.0;
    let mut vy = 0.0;
    for i in 0..=120 {
        if i > 8 {
            if i <= 17 {
                vy += n as f64 / 9.0;
            } else {
                let g = if vy > 0.0 { 21.0 } else { 47.0 };
                vy -= g / 120.0;
            }
            h = (h + vy / 120.0).max(0.0);
        }
        println!("{}", (h * 1000.0).round() as i32);
    }
}
