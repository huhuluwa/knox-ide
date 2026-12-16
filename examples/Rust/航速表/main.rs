fn main() {
    let n: i32 = std::env::args().nth(1)
        .and_then(|s| s.parse().ok()).unwrap_or(8);
    for speed in 0..=n {
        let kph = speed as f64 * 3.6;
        println!("{:.1}", kph);
    }
}
