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

fn main() {
    gates();
}
