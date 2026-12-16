fn main() {
    let s1 = String::from("hello");
    let s2 = give_back(s1);
    println!("s2 = {}", s2);

    let s3 = String::from("world");
    let s4 = show_and_return(s3.clone());
    println!("s3 still alive: {}", s3);
    println!("s4 = {}", s4);
}

fn give_back(s: String) -> String { s }

fn show_and_return(s: String) -> String {
    println!("inside function: {}", s);
    s
}
