import React, { useState } from 'react'
import { apiUrl, BACKEND } from '../lib/api'

type NavigateFn = (path: string) => void

export default function LoginPage({ navigate }: { navigate: NavigateFn }) {
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [showPw, setShowPw] = useState(false)
    const [message, setMessage] = useState('')
    const [msgType, setMsgType] = useState<'error'|'success'|''>('')
    const [loading, setLoading] = useState(false)

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        if (!username.trim()) return setMessage('Username is required'), setMsgType('error'), undefined
        if (!password.trim()) return setMessage('Password is required'), setMsgType('error'), undefined
        setLoading(true); setMessage('Signing in…'); setMsgType('')
        try {
            const res = await fetch(apiUrl('/auth_api.php'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ action: 'login', username, password }),
            })
            const data = await res.json()
            if (!data.success) throw new Error(data.message || 'Login failed')
            setMessage(data.message || 'Login successful!'); setMsgType('success')
            if (data.role === 'admin') { navigate('/admin'); return }
            if (data.role === 'staff') { navigate('/staff'); return }
            navigate('/cafe')
        } catch (err) {
            setMessage(err instanceof Error ? err.message : 'Unable to login'); setMsgType('error')
        } finally { setLoading(false) }
    }

    return (
        <div className="auth-page">
            <div className="signin-shell row g-0">
                <div className="col-md-6 signin-left d-flex flex-column justify-content-center">
                    <span className="brand-chip"><span className="brand-dot" />KLINT'S CAFE</span>
                    <h2>Your Premium<br />Cafe Experience</h2>
                    <p>Staff and admin access to manage Klint's Cafe orders, products, and reports.</p>
                    <ul className="feature-stack">
                        <li>Manage products, orders, and staff</li>
                        <li>Live order tracking and status updates</li>
                        <li>Guests can browse the menu without logging in</li>
                    </ul>
                </div>
                <div className="col-md-6 signin-right">
                    <form onSubmit={submit}>
                        <h1 className="signin-title h3">Sign In</h1>
                        <p className="signin-subtitle">Admin and Staff access</p>
                        {message && <div className={`alert ${msgType === 'error' ? 'alert-danger' : 'alert-success'}`}>{message}</div>}
                        <label htmlFor="lg-username" className="form-label">Username</label>
                        <input id="lg-username" className="form-control mb-3" value={username} onChange={e => setUsername(e.target.value)} placeholder="Enter username" autoComplete="username" disabled={loading} />
                        <label htmlFor="lg-password" className="form-label">Password</label>
                        <div className="input-group mb-3">
                            <input id="lg-password" type={showPw ? 'text' : 'password'} className="form-control" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter password" autoComplete="current-password" disabled={loading} />
                            <button className="btn password-toggle" type="button" onClick={() => setShowPw(v => !v)}>{showPw ? 'Hide' : 'Show'}</button>
                        </div>
                        <button className="btn btn-primary w-100" type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign In'}</button>
                        <div className="auth-link-box">
                            <p>Guest Customer?</p>
                            <button className="btn auth-outline-btn w-100" type="button" onClick={() => navigate('/cafe')}>Browse Menu &amp; Order</button>
                        </div>
                        <p className="text-center signin-footer">
                            New staff? <button type="button" className="text-link-btn" onClick={() => navigate('/signup')}>Request access</button>
                        </p>
                    </form>
                </div>
            </div>
        </div>
    )
}
