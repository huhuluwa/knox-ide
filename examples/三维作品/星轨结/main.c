#include <stdio.h>
#include <stdlib.h>
#include <math.h>

int main(int argc, char **argv) {
    int n = argc > 1 ? atoi(argv[1]) : 8;
    for (int i = 0; i < n; ++i) {
        double t = 2.0 * acos(-1.0) * (double)i / (double)n;
        double r = 1.0 + 0.24 * cos(3.0 * t);
        double x = r * cos(2.0 * t);
        double y = r * sin(2.0 * t);
        double z = 0.24 * sin(3.0 * t);
        printf("%.7f %.7f %.7f\n", x, y, z);
    }
    return 0;
}
