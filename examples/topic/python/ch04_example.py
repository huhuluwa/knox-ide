rows = [("餐饮", 800), ("交通", 500), ("餐饮", 2500)]
totals = {"餐饮": 0, "交通": 0}
for category, fen in rows:
    totals[category] += fen
for category, fen in totals.items():
    print(f"{category} {fen / 100:.2f} 元")
