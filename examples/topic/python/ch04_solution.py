import csv

totals = {"餐饮": 0, "交通": 0}
category = input("餐饮或交通，留空查看 > ").strip()
with open("账本.csv", "a+", encoding="utf-8", newline="") as f:
    if category:
        raw = input("金额，单位为分 > ").strip()
        valid = raw.isascii() and raw.isdecimal() and len(raw) <= 8
        if category in totals and valid and int(raw) > 0:
            csv.writer(f).writerow([category, int(raw)])
        else:
            print("输入有误，本次未记入")
    f.seek(0)
    for kind, fen in csv.reader(f):
        totals[kind] += int(fen)
for kind, fen in totals.items():
    print(f"{kind} {fen / 100:.2f} 元")
