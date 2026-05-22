import { useEffect, useState } from 'react'
import LoginPage       from './pages/LoginPage'
import SignupPage      from './pages/SignupPage'
import CafePage        from './pages/CafePage'
import TrackOrderPage  from './pages/TrackOrderPage'
import AdminDashboard  from './pages/AdminDashboard'
import StaffPanel      from './pages/StaffPanel'

type PageName = 'login' | 'signup' | 'cafe' | 'track' | 'admin' | 'staff'

function getPage(hash: string): PageName {
    const h = hash.replace(/^#\/?/, '').toLowerCase()
    if (h === 'signup') return 'signup'
    if (h === 'track')  return 'track'
    if (h === 'cafe' || h === 'menu') return 'cafe'
    if (h === 'admin')  return 'admin'
    if (h === 'staff')  return 'staff'
    return 'login'
}

export default function App() {
    const [page, setPage] = useState<PageName>(() => getPage(window.location.hash))

    useEffect(() => {
        const onHash = () => setPage(getPage(window.location.hash))
        window.addEventListener('hashchange', onHash)
        return () => window.removeEventListener('hashchange', onHash)
    }, [])

    function navigate(path: string) {
        const hash = path.startsWith('/') ? '#' + path : path
        window.location.hash = hash
        setPage(getPage(hash))
    }

    if (page === 'signup') return <SignupPage      navigate={navigate} />
    if (page === 'track')  return <TrackOrderPage  navigate={navigate} />
    if (page === 'cafe')   return <CafePage         navigate={navigate} />
    if (page === 'admin')  return <AdminDashboard   navigate={navigate} />
    if (page === 'staff')  return <StaffPanel       navigate={navigate} />
    return                        <LoginPage        navigate={navigate} />
}
