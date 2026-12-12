import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { Search, X, Volume2, VolumeX, CircleHelp, Heart } from 'lucide-react'
import { catalogue, warm, type Edition } from './archives'
import { enableSound, flip, welcome } from './sound'
import { Reader } from './Reader'
import './fonts.css'
import './style.css'
import { Slot, Charms, useShelfColumns, TravelingCover, journey, type Trip } from './Library'

function About({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [issue, select] = useState(catalogue[0])
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      aria-label="About girlymags"
    >
      <article>
        <button className="pill round hide" aria-label="Close about" onClick={close}>
          <X />
        </button>
        <h1>girlymags</h1>
        <p>
          Browse {catalogue.length - 1} print selections and one original One Direction photo special. A
          selection can start with a pinup or an interior page. Numbers follow the pages available here.
        </p>
        <h2>Pick an issue</h2>
        <p>Tap a cover or pull it up from the shelf. Save a favourite with the heart under its cover.</p>
        <h2>Turn the pages</h2>
        <p>
          Tap the cover to open it. Pull a page across, tap the outer edges or use the arrow keys. Drag back
          to cancel. Choose Scroll to read straight through.
        </p>
        <h2>See the details</h2>
        <p>
          Tap the middle of a page to enlarge that spot. Drag to look around. Pinch, scroll or use the slider
          to zoom. Tap again to return.
        </p>
        <h2>Sources</h2>
        <p>
          <a href="/originals.html?mag=">Browse the source directory</a> or see{' '}
          <a href="/originals.html?q=hotpinkvintage">five covers from @hotpinkvintage</a>.
        </p>
        <p>
          Issues marked Excerpt contain only part of the original magazine.{' '}
          <a href="/issue-audit.csv" download>
            Download the 23-issue page audit
          </a>
          .
        </p>
        <details>
          <summary>Find a page source</summary>
          <select
            aria-label="Issue sources"
            value={issue.id}
            onChange={(e) => select(catalogue.find((a) => a.id === e.target.value)!)}
          >
            {catalogue.map((a) => (
              <option value={a.id} key={a.id}>
                {a.title} · {a.date} · {a.cover}
              </option>
            ))}
          </select>
          <p>
            {issue.feature ? 'Original girlymags layout using the Teen Vogue photo gallery.' : issue.credit}
          </p>
          {issue.coverage && <p>{issue.description}</p>}
          <ol>
            {issue.pages.map((p, i) => (
              <li key={i}>
                <a href={p.archive} target="_blank" rel="noreferrer">
                  {p.title}
                </a>
              </li>
            ))}
          </ol>
        </details>
        <p className="thanks">
          Scans and photographs belong to their respective creators. Thanks to @cliperry, @fantastickkay,
          @nostalgiainpages, Internet Archive and Selena Gomez Pictures.
        </p>
      </article>
    </dialog>
  )
}
function useMedia(query: string) {
  const [match, set] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const m = matchMedia(query)
    const sync = () => set(m.matches)
    sync()
    m.addEventListener('change', sync)
    return () => m.removeEventListener('change', sync)
  }, [query])
  return match
}

function selected() {
  const params = new URLSearchParams(location.search)
  const id = params.get('issue')
  const issue = catalogue.find((a) => a.id === (id === 'justin-bieber' ? 'seventeen' : id))
  if (!issue) return null
  const page = Number(params.get('page')) || (id === 'justin-bieber' ? 12 : 1)
  return { issue, index: Math.max(0, Math.min(issue.pages.length - 1, Math.floor(page) - 1)) }
}
function normalize(q: string) {
  return q
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}
function App() {
  const [sound, setSound] = useState(() => {
    try {
      return localStorage.getItem('press-muted') !== 'yes'
    } catch {
      return true
    }
  })
  useEffect(() => {
    if (!sound) return
    welcome()
    const start = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('.sound-switch')) return
      welcome()
      window.removeEventListener('pointerdown', start, true)
      window.removeEventListener('keydown', start, true)
    }
    window.addEventListener('pointerdown', start, true)
    window.addEventListener('keydown', start, true)
    return () => {
      window.removeEventListener('pointerdown', start, true)
      window.removeEventListener('keydown', start, true)
    }
  }, [sound])
  const [about, setAbout] = useState(false)

  const [opened, setOpened] = useState(selected)
  const [query, search] = useState('')
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const picked = useRef<HTMLButtonElement | null>(null)
  const shelf = useRef<HTMLDivElement>(null)
  const [trip, travel] = useState<Trip | null>(null)
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const list = JSON.parse(localStorage.getItem('bedroom-saved') || '[]')
      return catalogue.map((a) => a.id).filter((id) => Array.isArray(list) && list.includes(id))
    } catch {
      return []
    }
  })
  const [onlySaved, showSaved] = useState(false)
  const columns = useShelfColumns()
  function save(id: string) {
    const list = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id]
    setSaved(list)
    try {
      localStorage.setItem('bedroom-saved', JSON.stringify(list))
    } catch {}
  }
  function reset() {
    showSaved(false)
    filter('')
  }
  useLayoutEffect(() => {
    if (!trip) return
    function finish() {
      travel(null)
    }
    const fallback = window.setTimeout(finish, trip.returning ? 515 : 690)
    window.addEventListener('resize', finish)
    return () => {
      clearTimeout(fallback)
      window.removeEventListener('resize', finish)
    }
  }, [trip])
  const terms = query.split(/\s+/).map(normalize).filter(Boolean)
  const searching = terms.length > 0
  const results = catalogue.filter((a) => {
    if (onlySaved && !saved.includes(a.id)) return false
    if (!searching) return true
    if (query.trim().toLowerCase() === 'm') return a.magazine === 'M'
    const description = normalize(
      [
        a.cover,
        a.title,
        a.date,
        a.description,
        a.id,
        a.search ?? '',
        a.credit ?? '',
        ...a.pages.map((p) => p.title),
        a.feature ? '1D Harry Styles Zayn Malik Louis Tomlinson Niall Horan Liam Payne 2013' : '',
        a.id === 'tiger-beat' || a.id === 'seventeen' ? 'JB' : '',
      ].join(' '),
    )
    return terms.every((term) => description.includes(term))
  })
  useEffect(() => {
    const sync = () => setOpened(selected())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  useLayoutEffect(() => {
    if (!opened && picked.current) {
      const issue = catalogue.find(
        (a) => a.id === picked.current?.closest<HTMLElement>('.mag')?.dataset.issue,
      )
      if (issue && !reduced) {
        const back = journey(issue, picked.current, true)
        travel(back)
        if (back && sound) flip(0.56, 465)
      }
      picked.current.focus({ preventScroll: true })
      picked.current = null
    }
  }, [opened])
  function pick(issue: Edition, el: HTMLButtonElement, index = 0) {
    if (trip) return
    picked.current = el
    if (!reduced) travel(journey(issue, el))
    const url = new URL(location.href)
    url.searchParams.delete('shelf')
    url.searchParams.set('issue', issue.id)
    url.searchParams.set('page', String(index + 1))
    history.pushState({ picked: true }, '', url)
    warm(issue, index, 3)
    if (sound) flip(0.22, reduced ? 260 : 550)
    setOpened({ issue, index })
  }
  function close() {
    if (history.state?.picked) {
      history.back()
      return
    }
    const url = new URL(location.href)
    for (const name of ['issue', 'page', 'shelf']) url.searchParams.delete(name)
    history.replaceState(null, '', url)
    setOpened(null)
  }
  function filter(value: string) {
    search(value)
    if (shelf.current) shelf.current.scrollTop = 0
  }
  const soundButton = (
    <button
      className="pill round sound-switch"
      onClick={() => {
        enableSound(!sound)
        if (!sound) {
          welcome()
          flip(0.2, 295)
        }
        try {
          localStorage.setItem('press-muted', sound ? 'yes' : 'no')
        } catch {}
        setSound(!sound)
      }}
      aria-pressed={sound}
      aria-label="Sound"
      title={sound ? 'Mute sounds' : 'Enable sounds'}
    >
      {sound ? <Volume2 /> : <VolumeX />}
    </button>
  )

  return (
    <main className={trip ? (trip.returning ? 'reshelving' : 'withdrawing') : ''}>
      <div className={'room ' + (opened ? 'reading' : '')} />
      <div className={'collection' + (opened ? ' away' : '')} inert={!!opened || !!trip}>
        <header className="mast">
          <Charms />
          <button className="wordmark" aria-label="Show all magazines" onClick={reset}>
            <span className="brand">
              girly<em>mags</em>
            </span>
            <span className="caption">Magazine library</span>
          </button>
          <label className="finder pill">
            <Search />
            <input
              aria-label="Search magazines"
              placeholder={columns < 4 ? 'Search…' : onlySaved ? 'Search saved…' : 'Search the library…'}
              title="Search by magazine, star or year"
              value={query}
              onChange={(e) => filter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') filter('')
              }}
            />
            {query && (
              <button aria-label="Clear search" onClick={() => filter('')}>
                <X />
              </button>
            )}
          </label>
          <div className="controls">
            <button
              className="saved-list pill"
              aria-label="Saved magazines"
              title="Saved magazines"
              aria-pressed={onlySaved}
              onClick={() => {
                showSaved(!onlySaved)
                filter('')
              }}
            >
              <Heart fill={onlySaved ? 'currentColor' : 'none'} />
              <span>Saved</span>
              {saved.length > 0 && <b>{saved.length}</b>}
            </button>
            {!opened && soundButton}
            <button
              className="pill round"
              aria-label="About girlymags"
              title="Help &amp; sources"
              onClick={() => setAbout(true)}
            >
              <CircleHelp />
            </button>
          </div>
        </header>
        <div className="rack" ref={shelf} role="region" aria-label="Magazine catalogue" tabIndex={0}>
          <div className="case">
            {(onlySaved || searching) && (
              <div className="result-head">
                <b aria-live="polite">
                  {onlySaved ? 'Saved magazines' : 'Search results'} ({results.length})
                </b>
                <button onClick={reset}>Show all</button>
              </div>
            )}
            <div className="stacks" style={{ '--cols': columns } as React.CSSProperties}>
              {Array.from({ length: Math.ceil(results.length / columns) }, (_, r) => (
                <div className="display-shelf" key={r}>
                  <div className="ledge" aria-hidden />
                  {results.slice(r * columns, (r + 1) * columns).map((item, i) => (
                    <div className={'slot' + (trip?.issue.id === item.id ? ' taken' : '')} key={item.id}>
                      <Slot
                        issue={item}
                        position={r * columns + i}
                        saved={saved.includes(item.id)}
                        favorite={() => save(item.id)}
                        pick={pick}
                        sound={sound}
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
            {!results.length && (
              <div className="empty">
                <Heart />
                <b>
                  {onlySaved && !searching
                    ? 'Save an issue with the heart on its label.'
                    : 'Try another star, magazine or year.'}
                </b>
              </div>
            )}
          </div>
          {results.length > columns && (
            <button
              className="pill top"
              onClick={() => shelf.current?.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' })}
            >
              Back to the top
            </button>
          )}
        </div>
      </div>
      {opened && (
        <Reader
          key={opened.issue.id}
          issue={opened.issue}
          start={opened.index}
          close={close}
          sound={sound}
          soundButton={soundButton}
          reduced={reduced}
        />
      )}
      {trip && <TravelingCover trip={trip} />}
      {about && <About close={() => setAbout(false)} />}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
