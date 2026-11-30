import type { SummaryRecord } from '../types.ts'
import styles from './Summary.module.css'

const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

export function Summary({ item }: { item: SummaryRecord }) {
  const startedAt = new Date(item.startedAt)
  const duration = item.endedAt === null ? null : Date.parse(item.endedAt) - startedAt.getTime()
  const minutes = duration !== null && duration >= 0 ? Math.floor(duration / 60_000) : null

  return (
    <details className={styles.card}>
      <summary className={styles.row}>
        <span className={styles.metadata}>
          <span className={styles.icon} aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M7 3h10a5 5 0 0 1 5 5v5a5 5 0 0 1-5 5H9l-5 3v-4a5 5 0 0 1-2-4V8a5 5 0 0 1 5-5Z" />
            </svg>
          </span>
          <span className={styles.timing}>
            <time dateTime={item.startedAt}>{dateFormat.format(startedAt)} · {timeFormat.format(startedAt)}</time>
            {minutes !== null && <span className={styles.duration}>{minutes === 0 ? '<1 min' : `${minutes} min`}</span>}
          </span>
        </span>
        <span className={styles.description}>
          <strong>Summary</strong>
          <span className={styles.preview} aria-hidden="true">{item.text}</span>
        </span>
        <svg className={styles.chevron} viewBox="0 0 24 24" aria-hidden="true">
          <path d="m5 9 7 7 7-7" />
        </svg>
      </summary>
      <div className={styles.fullText}>{item.text}</div>
    </details>
  )
}
