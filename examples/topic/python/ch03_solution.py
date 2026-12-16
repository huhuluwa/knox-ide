import csv

with open("交通.csv", "a", encoding="utf-8", newline="") as f:
    csv.writer(f).writerow(["交通", 500])
total = 0
with open("交通.csv", "r", encoding="utf-8", newline="") as f:
    for category, fen in csv.reader(f):
        total += int(fen)
print(f"交通 {total / 100:.2f} 元")
