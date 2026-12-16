const label = '我自己的清单'
function completed(items) {
  return items.filter(item => item.done).length + 1
}
module.exports = { label, completed }
