'use strict'
const books = [...document.querySelectorAll('nav button')]
const entries = [...document.querySelectorAll('article')]
const searchBox = document.querySelector('#search')
const kind = document.querySelector('#type')
const heading = document.querySelector('h2')
const count = document.querySelector('.count')
const empty = document.querySelector('#empty')
const section = document.querySelector('#guide')
const params = new URLSearchParams(location.search)
const canonical = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')
const texts = entries.map(el => canonical(el.textContent + ' ' + el.dataset.people))
let selected = params.has('q') ? '' : (params.get('mag') ?? 'Tiger Beat')
if (!books.some(b => b.dataset.mag === selected)) selected = ''
searchBox.value = params.get('q') || ''
if ([...kind.options].some(o => o.value === params.get('kind'))) kind.value = params.get('kind')
function update() {
  const terms = searchBox.value.trim().split(/\s+/).map(canonical).filter(Boolean)
  const types = kind.value.split('|')
  let shown = 0
  entries.forEach((el,i) => {
    el.hidden = Boolean((selected && el.dataset.mag !== selected) || (kind.value && !types.includes(el.dataset.kind)) || !terms.every(t => texts[i].includes(t)))
    if (!el.hidden) shown++
    const other = el.querySelector('.other')
    if (other) other.open = !el.hidden && terms.length > 0 && [...other.querySelectorAll('a')].some(a => terms.some(t => canonical(a.textContent).includes(t)))
  })
  for (const b of books) b.setAttribute('aria-pressed', String(b.dataset.mag === selected))
  heading.textContent = selected || (terms.length ? 'Search results' : 'All titles')
  count.textContent = shown + (shown === 1 ? ' entry' : ' entries')
  empty.hidden = Boolean(shown)
  const url = new URL(location.href)
  url.search = ''
  if (searchBox.value) url.searchParams.set('q', searchBox.value)
  else if (selected !== 'Tiger Beat') url.searchParams.set('mag', selected)
  if(kind.value) url.searchParams.set('kind',kind.value)
  try { history.replaceState(null,'',url) } catch {}
}
function choose(m) {
  selected = m
  searchBox.value = ''
  kind.value = ''
  update()
  if (section.getBoundingClientRect().top < 0) window.scrollTo(0,0)
}
books.forEach(b => b.addEventListener('click', () => choose(b.dataset.mag)))
searchBox.addEventListener('input', () => {selected = ''; update()})
kind.addEventListener('change', update)
empty.querySelector('button').addEventListener('click',() => choose(''))
update()
