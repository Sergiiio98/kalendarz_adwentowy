import { useState, useEffect, useMemo } from 'react'
import { TASKS } from './tasks'
import './App.css'

// ── Seeded PRNG (xorshift32 + FNV-1a hash) ──────────────────────────────────
class SeededRandom {
  constructor(seed) {
    this.state = this.fnv1a(seed) || 2463534242
  }
  fnv1a(str) {
    let h = 2166136261
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 16777619)
    }
    return h >>> 0
  }
  next() {
    let x = this.state
    x ^= x << 13
    x ^= x >> 17
    x ^= x << 5
    this.state = x >>> 0
    return this.state / 4294967296
  }
  shuffle(array) {
    const arr = [...array]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }
}

// ── Advent date calculation ──────────────────────────────────────────────────
function getAdventDates(year) {
  // 1st Sunday of Advent = 4th Sunday before Christmas (Dec 25)
  const christmas = new Date(year, 11, 25)
  const dow = christmas.getDay() // 0=Sun
  const daysToLastSundayBeforeXmas = dow === 0 ? 7 : dow
  const lastSunday = new Date(christmas)
  lastSunday.setDate(christmas.getDate() - daysToLastSundayBeforeXmas)
  const adventStart = new Date(lastSunday)
  adventStart.setDate(lastSunday.getDate() - 21)

  const adventEnd = new Date(year, 11, 24) // Dec 24
  const days = []
  const d = new Date(adventStart)
  d.setHours(0, 0, 0, 0)
  while (d <= adventEnd) {
    days.push(new Date(d))
    d.setDate(d.getDate() + 1)
  }
  return days
}

function formatDate(date) {
  return date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })
}

// ── Star field (stable — computed once) ─────────────────────────────────────
const STARS = Array.from({ length: 60 }, (_, i) => ({
  id: i,
  left: `${(i * 37.3 + 11.7) % 100}%`,
  top: `${(i * 61.8 + 7.3) % 100}%`,
  size: ((i * 13.7) % 2) + 1,
  delay: `${(i * 0.17) % 3}s`,
  duration: `${2 + (i * 0.11) % 2}s`,
}))

// ── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const today = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }, [])

  const adventYear = useMemo(() => {
    const y = today.getFullYear()
    return today > new Date(y, 11, 24) ? y + 1 : y
  }, [today])

  const [calendar, setCalendar] = useState([])
  const [openedDoors, setOpenedDoors] = useState({})
  const [selectedDay, setSelectedDay] = useState(null)
  const [animatingDoor, setAnimatingDoor] = useState(null)

  useEffect(() => {
    const storageKey = `adventSeed_${adventYear}`
    const openedKey = `adventOpened_${adventYear}`

    let seed = localStorage.getItem(storageKey)
    if (!seed) {
      seed = Math.random().toString(36).slice(2) + Date.now().toString(36)
      localStorage.setItem(storageKey, seed)
    }

    const rng = new SeededRandom(seed)
    const dates = getAdventDates(adventYear)
    const shuffled = rng.shuffle(TASKS)

    setCalendar(
      dates.map((date, i) => ({
        dayNum: i + 1,
        date,
        task: shuffled[i % shuffled.length],
      }))
    )

    const saved = localStorage.getItem(openedKey)
    if (saved) setOpenedDoors(JSON.parse(saved))
  }, [adventYear])

  function isAvailable(date) {
    const d = new Date(date)
    d.setHours(0, 0, 0, 0)
    return d <= today
  }

  function isToday(date) {
    const d = new Date(date)
    d.setHours(0, 0, 0, 0)
    return d.getTime() === today.getTime()
  }

  function handleDoorClick(dayNum, date) {
    if (!isAvailable(date)) return
    setAnimatingDoor(dayNum)
    setTimeout(() => {
      setAnimatingDoor(null)
      setSelectedDay(dayNum)
    }, 420)
  }

  function handleClose() {
    if (selectedDay !== null) {
      const newOpened = { ...openedDoors, [selectedDay]: true }
      setOpenedDoors(newOpened)
      localStorage.setItem(`adventOpened_${adventYear}`, JSON.stringify(newOpened))
    }
    setSelectedDay(null)
  }

  const selectedEntry = calendar.find((c) => c.dayNum === selectedDay)

  // stats
  const availableCount = calendar.filter((c) => isAvailable(c.date)).length
  const openedCount = Object.keys(openedDoors).length

  return (
    <div className="app">
      {/* Background stars */}
      <div className="stars" aria-hidden="true">
        {STARS.map((s) => (
          <span
            key={s.id}
            className="star"
            style={{
              left: s.left,
              top: s.top,
              width: s.size + 'px',
              height: s.size + 'px',
              animationDelay: s.delay,
              animationDuration: s.duration,
            }}
          />
        ))}
      </div>

      <header className="header">
        <h1 className="header-title">Mój Adwentowy<br />Kalendarz Wiary</h1>
        <p className="header-sub">
          Adwent {adventYear} · {openedCount}/{availableCount} wykonanych
        </p>
      </header>

      <main>
        <div className="grid">
          {calendar.map(({ dayNum, date, task }) => {
            const available = isAvailable(date)
            const opened = !!openedDoors[dayNum]
            const todayFlag = isToday(date)
            const animating = animatingDoor === dayNum

            return (
              <button
                key={dayNum}
                className={[
                  'door',
                  available ? 'door--available' : 'door--locked',
                  opened ? 'door--opened' : '',
                  todayFlag ? 'door--today' : '',
                  animating ? 'door--animating' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleDoorClick(dayNum, date)}
                disabled={!available}
                aria-label={
                  available
                    ? `Dzień ${dayNum}, ${formatDate(date)}${opened ? ', już otwarty' : ''}`
                    : `Dzień ${dayNum} – zablokowany do ${formatDate(date)}`
                }
                style={available ? { '--door-color': task.color } : undefined}
              >
                {todayFlag && <span className="door__badge">Dziś</span>}
                {opened && <span className="door__check" aria-hidden="true">✓</span>}

                <span className="door__number">{dayNum}</span>

                {available ? (
                  <span className="door__icon" aria-hidden="true">{task.icon}</span>
                ) : (
                  <span className="door__lock" aria-hidden="true">🔒</span>
                )}

                <span className="door__date">{formatDate(date)}</span>
              </button>
            )
          })}
        </div>
      </main>

      <footer className="footer">
        <p>
          Każdy dzień to nowy krok na drodze do Boga ✨
        </p>
      </footer>

      {selectedDay !== null && selectedEntry && (
        <Modal entry={selectedEntry} onClose={handleClose} />
      )}
    </div>
  )
}

// ── Modal ────────────────────────────────────────────────────────────────────
function Modal({ entry, onClose }) {
  const { dayNum, date, task } = entry

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    // Prevent body scroll
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const typeLabels = {
    gospel:  'Czytanie Pisma Świętego',
    rosary:  'Modlitwa różańcowa',
    chaplet: 'Koronka do Bożego Miłosierdzia',
    saint:   'Poznaj świętego',
    psalm:   'Modlitwa psalmem',
    charity: 'Uczynek miłosierdzia',
    other:   'Zadanie duchowe',
  }

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="modal"
        onClick={(e) => e.stopPropagation()}
        style={{ '--door-color': task.color }}
      >
        <button className="modal__close" onClick={onClose} aria-label="Zamknij">
          ×
        </button>

        <div className="modal__header">
          <div className="modal__day-badge">Dzień {dayNum}</div>
          <div className="modal__date">{formatDate(date)}</div>
        </div>

        <div className="modal__icon" aria-hidden="true">{task.icon}</div>

        <div className="modal__type-label">{typeLabels[task.type] || task.type}</div>
        <h2 className="modal__title" id="modal-title">{task.title}</h2>
        {task.reference && (
          <p className="modal__reference">{task.reference}</p>
        )}

        <p className="modal__description">{task.description}</p>

        <div className="modal__action">
          <div className="modal__action-label">Co zrobić dziś?</div>
          <p>{task.action}</p>
        </div>

        {task.quote && (
          <blockquote className="modal__quote">{task.quote}</blockquote>
        )}

        <button className="modal__done" onClick={onClose}>
          Wykonałem ✓
        </button>
      </div>
    </div>
  )
}
