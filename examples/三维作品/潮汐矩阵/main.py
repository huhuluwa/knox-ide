import sys, math

n = int(sys.argv[1]) if len(sys.argv) > 1 else 8
for j in range(n):
    z = 2.0 * j / (n - 1) - 1.0
    for i in range(n):
        x = 2.0 * i / (n - 1) - 1.0
        d = math.sqrt(x * x + z * z)
        y = 0.28 * math.sin(8.0 * d)
        print(x, y, z)
