rows = [("餐饮", 2550), ("交通", 500), ("餐饮", 3800)]
total = 0
for category, fen in rows:
    total += fen
print(f"总支出 {total / 100:.2f} 元")
