import React, { useState } from 'react'
import { apiUrl } from '../lib/api'
type NavigateFn = (path: string) => void
export default function SignupPage({ navigate }: { navigate: NavigateFn }) {
    const [form, setForm] = useState({ fullname:'', email:'', username:'', password:'', confirmPassword:'' })
    const [message, setMessage] = useState(''); const [msgType, setMsgType] = useState<'error'|'success'|''>('')
    const [loading, setLoading] = useState(false)
    function set(field: string) { return (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({...f,[field]:e.target.value})) }
    async function submit(e: React.FormEvent) {
        e.preventDefault()
        if (!form.fullname.trim()) return setMessage('Full name required'), setMsgType('error'), undefined
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setMessage('Valid email required'), setMsgType('error'), undefined
        if (!form.username.trim()) return setMessage('Username required'), setMsgType('error'), undefined
        if (form.password.length < 6) return setMessage('Password min 6 chars'), setMsgType('error'), undefined
        if (form.password !== form.confirmPassword) return setMessage('Passwords do not match'), setMsgType('error'), undefined
        setLoading(true); setMessage('Creating account…'); setMsgType('')
        try {
            const res = await fetch(apiUrl('/auth_api.php'), { method:'POST', headers:{'Content-Type':'application/json'}, credentials:'include', body: JSON.stringify({action:'register', ...form}) })
            const data = await res.json()
            if (!data.success) throw new Error(data.message || 'Registration failed')
            setMessage('Account created! Redirecting…'); setMsgType('success')
            setTimeout(() => navigate('/'), 1200)
        } catch(err) { setMessage(err instanceof Error ? err.message : 'Unable to register'); setMsgType('error') }
        finally { setLoading(false) }
    }
    return (
        <div className="auth-page">
            <div className="signup-shell row g-0">
                <div className="col-md-6 signup-left d-flex flex-column justify-content-center">
                    <span className="brand-chip"><span className="brand-dot" />KLINT'S CAFE</span>
                    <h2>Create Your<br />Account</h2>
                    <p>Register to track your orders and enjoy a personalised cafe experience.</p>
                    <ul className="feature-stack">
                        <li>Instant registration with validation</li>
                        <li>Track your current and past orders</li>
                    </ul>
                </div>
                <div className="col-md-6 signup-right">
                    <form onSubmit={submit}>
                        <h1 className="signup-title h3">Create Account</h1>
                        <p className="signup-subtitle">Enter your details to register</p>
                        {message && <div className={`alert ${msgType==='error'?'alert-danger':'alert-success'}`}>{message}</div>}
                        {(['fullname','email','username','password','confirmPassword'] as const).map(field => (
                            <React.Fragment key={field}>
                                <label htmlFor={`su-${field}`} className="form-label">{field==='confirmPassword'?'Confirm Password':field.charAt(0).toUpperCase()+field.slice(1)}</label>
                                <input id={`su-${field}`} className="form-control mb-3" type={field.toLowerCase().includes('password')?'password':field==='email'?'email':'text'} value={form[field]} onChange={set(field)} placeholder={field==='confirmPassword'?'Repeat your password':''} disabled={loading} />
                            </React.Fragment>
                        ))}
                        <button className="btn btn-primary w-100 mt-2" type="submit" disabled={loading}>{loading?'Creating…':'Create Account'}</button>
                        <p className="text-center signup-footer">Already have an account? <button type="button" className="text-link-btn" onClick={() => navigate('/')}>Sign In</button></p>
                    </form>
                </div>
            </div>
        </div>
    )
}
