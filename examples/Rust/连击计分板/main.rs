fn reward(combo: i32) -> i32 {
    100 + 10 * combo.min(10)
}

fn main() {
    let n: i32 = std::env::args().nth(1)
        .and_then(|s| s.parse().ok()).unwrap_or(8);
    let mut total = 0;
    for i in 1..=n {
        let points = reward(i);
        total += points;
        println!("{} {}", points, total);
    }
}
