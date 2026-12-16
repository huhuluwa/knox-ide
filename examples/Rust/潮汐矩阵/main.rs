fn main() {
    let n: i32 = std::env::args().nth(1)
        .and_then(|s| s.parse().ok()).unwrap_or(8);
    for j in 0..n {
        let z = 2.0 * (j as f64) / ((n - 1) as f64) - 1.0;
        for i in 0..n {
            let x = 2.0 * (i as f64) / ((n - 1) as f64) - 1.0;
            let d = (x * x + z * z).sqrt();
            let y = 0.28 * (8.0 * d).sin();
            println!("{} {} {}", x, y, z);
        }
    }
}
