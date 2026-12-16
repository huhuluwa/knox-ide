fn main() {
    let original = String::from("hello");
    let copy1 = original.clone();
    let c1 = count_chars(copy1);
    println!("count = {}", c1);

    let copy2 = original.clone();
    let c2 = count_chars(copy2);
    println!("count = {}", c2);

    println!("original still valid: {}", original);
}

fn count_chars(input: String) -> usize {
    input.chars().count()
}
