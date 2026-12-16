fn main() {
    setup(320, 18, 3);
    tuning();
    gates();
}

fn setup(length: i32, speed: i32, light: i32) {
    println!("BAY {} {} {}", length, speed, light);
}

fn tuning() {
    println!("JUMP 9 47");
    print!("SCORE");
    for combo in 1..=10 {
        print!(" {}", 100 + 10 * combo);
    }
    println!();
}

fn gates() {
    let items = [
        ("bar", 66, 0),
        ("beam", 126, 0),
        ("wall", 232, -1),
        ("sweep", 278, 1),
    ];
    for (kind, s, x) in items {
        println!("{} {} {}", kind, s, x);
    }
}
