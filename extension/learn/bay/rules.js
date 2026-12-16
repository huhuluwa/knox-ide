'use strict'
// 海湾实验室用的也是这组公式。s 是已经滑过的米数，dt 是一小步经过的秒数。
const Rules = {
  // 从曲线取点时，需要 0 到 1 的比例。
  fraction: (s, length) => s / length,
  // 木板中心均匀分布在每一段的中间。
  center: (i, step) => (i + 0.5) * step,
  // 板底与栈桥之间的空气垫。
  hover: t => 0.38 + 0.04 * Math.sin(4 * t),
  advance: (s, speed, dt) => s + speed * dt,
  // 镜头跟随平滑度随实际帧时长改变。
  follow: dt => 1 - Math.exp(-7 * dt),
  jump: (vy, dt) => vy - 21 * dt,
  // 在横向与高度组成的平面内，用平方距离检查是否进入光环。
  inRing: (x, y, radius) => x*x + y*y < radius*radius,
  // 增加视角能让冲刺时的视野更开阔。
  fov: power => 58 + 11 * power,
  wheel: (t, period) => Math.PI * 2 * t / period,
  train: (t, speed, span) => (t * speed) % span,
  leap: (u, height) => 4 * height * u * (1 - u),
  fade: age => (1 - age) * (1 - age),
  // 选择较小的像素密度，避免高分屏反复绘制过多像素。
  pixelRatio: (device, cap) => Math.min(device, cap),
  reward: streak => 100 + 10 * Math.min(streak, 10)
}
if (typeof module !== 'undefined') module.exports = Rules
