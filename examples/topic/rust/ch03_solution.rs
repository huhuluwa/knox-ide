fn main() {
    let mut s = String::from("hi");

    let r1 = &s;
    println!("before: {}", r1);

    append_greeting(&mut s);

    let r2 = &s;
    println!("after: {}", r2);
}

fn append_greeting(s: &mut String) {
    s.push('!');
}
