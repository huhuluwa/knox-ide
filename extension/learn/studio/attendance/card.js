'use strict'
const form = document.querySelector('form')
const ticket = document.querySelector('#ticket')
const printButton = document.querySelector('#print')

form.addEventListener('submit', event => {
  event.preventDefault()
  const data = new FormData(form)
  ticket.textContent = [
    '海岸观星夜　/　' + data.get('nickname').trim(),
    data.get('date') + '　19:30 · 灯塔旁',
    data.get('count') + ' 人 · 寻找' + data.get('star')
  ].join('\n')
  printButton.hidden = false
})
form.addEventListener('input', () => {
  ticket.textContent = ''
  printButton.hidden = true
})
printButton.onclick = () => window.print()
