use std::collections::HashMap;

fn main() {
    let text = "the quick brown fox jumps over the lazy dog the end";
    let index = build_index(text);
    let total: u32 = index.values().sum();
    println!("total words: {}", total);
    let mut pairs: Vec<(&str, u32)> = index.into_iter().collect();
    pairs.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    for (word, count) in &pairs {
        println!("{:<8} {}", word, count);
    }
}

fn build_index<'a>(text: &'a str) -> HashMap<&'a str, u32> {
    let mut map = HashMap::new();
    for word in text.split_whitespace() {
        *map.entry(word).or_insert(0) += 1;
    }
    map
}
