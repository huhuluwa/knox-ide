fn main() {
    let n: i32 = std::env::args().nth(1)
        .and_then(|s| s.parse().ok()).unwrap_or(8);
    for i in 0..n {
        let t = 2.0 * std::f64::consts::PI * (i as f64) / (n as f64);
        let r = 1.0 + 0.24 * (3.0 * t).cos();
        let x = r * (2.0 * t).cos();
        let y = r * (2.0 * t).sin();
        let z = 0.24 * (3.0 * t).sin();
        println!("{} {} {}", x, y, z);
    }
}
