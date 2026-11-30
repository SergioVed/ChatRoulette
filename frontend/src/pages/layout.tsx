import { NavLink, Outlet } from 'react-router-dom'
import { useLogout } from '../features/auth/hooks/useLogout.tsx'
import { useUserContext } from '../features/shared/hooks/useUserContext.ts'
import styles from './Layout.module.css'

export const Layout = () => {
  const { logout } = useLogout()
  const { user } = useUserContext()

  return (
    <div className={styles.page}>
      <header className={styles.sidebar}>
        <p className={styles.brand}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M5 4h10a3 3 0 0 1 3 3v2l4-3v12l-4-3v2a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" />
            <circle cx="10" cy="12" r="2.4" fill="var(--sidebar-background)" />
          </svg>
          TeacherStudent
        </p>
        <nav className={styles.navigation} aria-label="Main navigation">
          <NavLink className={styles.navLink} to="/" end>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="2" y="5" width="14" height="14" rx="2" />
              <path d="m16 10 6-4v12l-6-4" />
            </svg>
            Random Chat
          </NavLink>
          <NavLink className={styles.navLink} to="/summaries">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" />
              <path d="M14 2v5h5M8 12h7m-7 4h7" />
            </svg>
            AI Summaries
          </NavLink>
        </nav>
        <div className={styles.account}>
          <span className={styles.accountName}>{user?.name}</span>
          <button className={styles.logout} type="button" onClick={logout}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M11 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6m-2-9h12m-5-5 5 5-5 5" />
            </svg>
            Log out
          </button>
        </div>
      </header>
      <div className={styles.content}>
        <Outlet />
      </div>
    </div>
  )
}
