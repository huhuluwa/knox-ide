fn main() {
    let n: i32 = std::env::args().nth(1)
        .and_then(|s| s.parse().ok()).unwrap_or(8);
    for i in 0..n {
        let u = (i as f64) / ((n - 1) as f64);
        let t = 8.0 * std::f64::consts::PI * u;
        let x = 0.78 * (t).cos();
        let y = 2.0 * u - 1.0;
        let z = 0.78 * (t).sin();
        println!("{} {} {}", x, y, z);
    }
}
