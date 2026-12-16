//! 在相同的内存文本上比较扫描与索引。只使用标准库。
use std::collections::HashMap;
use std::fmt::Write as _;
use std::hint::black_box;
use std::io::{self, BufWriter, Write};
use std::time::{Duration, Instant};

fn dataset(rows: usize) -> String {
    let mut data = String::with_capacity(rows * 40);
    for i in 0..rows {
        writeln!(data, "{i}\t第{i}节 海风与灯塔").unwrap();
    }
    data
}

fn scan<'a>(text: &'a str, keys: &[String]) -> Vec<Option<&'a str>> {
    keys.iter().map(|key| {
        text.lines().filter_map(|s| s.split_once('\t'))
            .find(|(id, _)| id == key).map(|(_, name)| name)
    }).collect()
}

fn indexed<'a>(text: &'a str, keys: &[String]) -> Vec<Option<&'a str>> {
    let mut book = HashMap::new();
    for (id, name) in text.lines().filter_map(|s| s.split_once('\t')) {
        book.entry(id).or_insert(name); // 与 scan 一样保留第一条
    }
    keys.iter().map(|k| book.get(k.as_str()).copied()).collect()
}

fn middle<T>(mut run: impl FnMut() -> T) -> Duration {
    black_box(run()); // 先预热一次
    let mut times = Vec::new();
    for _ in 0..7 {
        let start = Instant::now();
        black_box(run());
        times.push(start.elapsed());
    }
    times.sort_unstable();
    times[3]
}

fn report<W: Write>(out: W, hits: &[Option<&str>]) -> io::Result<()> {
    let mut writer = BufWriter::new(out);
    for name in hits {
        writeln!(writer, "{}", name.unwrap_or("未找到"))?;
    }
    writer.flush()
}

fn main() -> io::Result<()> {
    let text = dataset(8000);
    let keys: Vec<_> = (0..256).map(|n| ((n * 941 + 4151) % 8200).to_string()).collect();
    let mut out = io::stdout().lock();
    for count in [1, 8, 64, 256] {
        let batch = &keys[..count];
        let a = scan(&text, batch);
        let b = indexed(&text, batch);
        assert_eq!(a, b);
        let first = middle(|| scan(black_box(&text), black_box(batch)));
        let second = middle(|| indexed(black_box(&text), black_box(batch)));
        writeln!(out, "查询 {count:>3} 次   扫描 {:>10.2} µs   建表与查询 {:>9.2} µs   比值 {:.2}   结果一致",
            first.as_secs_f64() * 1e6, second.as_secs_f64() * 1e6,
            first.as_secs_f64() / second.as_secs_f64().max(1e-12))?;
    }
    let mut sample = Vec::new();
    report(&mut sample, &indexed(&text, &["0".into(), "9000".into()]))?;
    out.write_all(&sample)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn duplicates_and_missing() {
        let rows = "1\t海\n损坏\n1\t风\n3\t灯塔\t夜\n";
        let ids = vec!["1".to_string(), "2".to_string(), "3".to_string()];
        let expected = vec![Some("海"), None, Some("灯塔\t夜")];
        assert_eq!(scan(rows,&ids), expected);
        assert_eq!(indexed(rows,&ids), expected);
        assert_eq!(indexed("",&ids), vec![None; 3]);
        assert!(indexed(rows,&[]).is_empty());
    }
    #[test]
    fn output_order() {
        let mut data = Vec::new();
        report(&mut data, &[Some("海"), None, Some("风")]).unwrap();
        assert_eq!(data,"海\n未找到\n风\n".as_bytes());
    }
}
