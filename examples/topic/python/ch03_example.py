import csv

with open("练习.csv", "a", encoding="utf-8", newline="") as f:
    csv.writer(f).writerow(["餐饮", 800])
with open("练习.csv", "r", encoding="utf-8", newline="") as f:
    rows = list(csv.reader(f))
print(f"当前共 {len(rows)} 笔")
