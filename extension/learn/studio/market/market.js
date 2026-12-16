'use strict'
// 统一以分存钱。课程和应用共用下列函数。
function yuan(cents) {
  return (cents / 100).toFixed(2)
}
function change(now, first) {
  if (first <= 0) return null
  return (now - first) / first * 100
}
function valid(size) {
  return Number.isSafeInteger(size) && size > 0
}
function nextPrice(last, move) {
  const value = Math.round(last * (1 + move / 10000))
  return Math.max(1, value)
}
function series(first, moves) {
  const prices = [first]
  for (const move of moves) {
    const last = prices[prices.length - 1]
    prices.push(nextPrice(last, move))
  }
  return prices
}
function bounds(prices) {
  return {low: Math.min(...prices), high: Math.max(...prices)}
}
function height(price, low, high) {
  if (low === high) return 0.5
  return (high - price) / (high - low)
}
function buy(cash, held, size, price) {
  if (!valid(size) || !valid(price)) return null
  const cost = size * price
  if (cost > cash) return null
  return {cash: cash - cost, held: held + size}
}
function sell(cash, held, size, price) {
  if (!valid(size) || !valid(price)) return null
  if (size > held) return null
  return {cash: cash + price * size, held: held - size}
}
function total(cash, positions, prices) {
  let sum = cash
  for (const code of Object.keys(positions)) {
    sum += positions[code] * prices[code]
  }
  return sum
}
function tick(seed) {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return {seed: next, move: next % 161 - 80}
}
function csv(rows) {
  const lines = ['时刻,代码,方向,单价(元),数量,剩余现金(元)']
  for (const row of rows) {
    lines.push([row.time, row.code, row.side,
      yuan(row.price), row.size, yuan(row.cash)].join(','))
  }
  return lines.join('\r\n')
}

const Market={yuan,change,valid,nextPrice,series,bounds,height,buy,sell,total,tick,csv}
if(typeof module!=='undefined')module.exports=Market
