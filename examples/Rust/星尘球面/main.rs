fn main() {
    let n: i32 = std::env::args().nth(1)
        .and_then(|s| s.parse().ok()).unwrap_or(8);
    for i in 0..n {
        let y = 1.0 - 2.0 * ((i as f64) + 0.5) / (n as f64);
        let r = (1.0 - y * y).sqrt();
        let a = (i as f64) * std::f64::consts::PI * (3.0 - (5.0_f64).sqrt());
        let x = r * (a).cos();
        let z = r * (a).sin();
        println!("{} {} {}", x, y, z);
    }
}
