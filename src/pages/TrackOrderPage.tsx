import React, { useState } from 'react'
import { apiUrl, currency } from '../lib/api'
type NavigateFn = (path: string) => void
export default function TrackOrderPage({ navigate }: { navigate: NavigateFn }) {
    const [orderId, setOrderId] = useState(''); const [identity, setIdentity] = useState('')
    const [status, setStatus] = useState<'idle'|'loading'|'success'|'error'>('idle')
    const [message, setMessage] = useState(''); const [order, setOrder] = useState<Record<string,unknown>|null>(null)
    const [timeline, setTimeline] = useState<Record<string,unknown>[]>([])
    async function submit(e: React.FormEvent) {
        e.preventDefault()
        if (!orderId.trim() || !identity.trim()) { setStatus('error'); setMessage('Order ID and name/phone are required'); return }
        setStatus('loading'); setMessage('Checking order status…')
        try {
            const q = new URLSearchParams({ order_id: orderId.trim(), identity: identity.trim() })
            const res = await fetch(`${apiUrl('/order_status_api.php')}?${q}`, { credentials:'include' })
            const data = await res.json()
            if (!data.success) throw new Error(data.message || 'Order not found')
            setOrder(data.order || null); setTimeline(Array.isArray(data.timeline) ? data.timeline : [])
            setStatus('success'); setMessage('Order found!')
        } catch(err) { setOrder(null); setTimeline([]); setStatus('error'); setMessage(err instanceof Error ? err.message : 'Unable to find order') }
    }
    return (
        <div className="auth-page">
            <div className="signup-shell row g-0">
                <div className="col-md-6 signup-left d-flex flex-column justify-content-center">
                    <span className="brand-chip"><span className="brand-dot" />KLINT'S CAFE</span>
                    <h2>Track Your<br />Order Status</h2>
                    <p>Enter your order ID and your name or phone to see live updates.</p>
                </div>
                <div className="col-md-6 signup-right">
                    <form onSubmit={submit}>
                        <h1 className="signup-title h3">Track Order</h1>
                        {message && <div className={`alert ${status==='error'?'alert-danger':'alert-success'}`}>{message}</div>}
                        <label htmlFor="trackId" className="form-label">Order ID</label>
                        <input id="trackId" className="form-control mb-3" value={orderId} onChange={e=>setOrderId(e.target.value)} placeholder="e.g. 25" disabled={status==='loading'} />
                        <label htmlFor="trackIdent" className="form-label">Name or Phone</label>
                        <input id="trackIdent" className="form-control mb-3" value={identity} onChange={e=>setIdentity(e.target.value)} placeholder="Juan Dela Cruz or 09xxxxxxxxx" disabled={status==='loading'} />
                        <button className="btn btn-primary w-100 mt-2" type="submit" disabled={status==='loading'}>{status==='loading'?'Checking…':'Track Now'}</button>
                        <p className="text-center signup-footer">Back to menu? <button type="button" className="text-link-btn" onClick={()=>navigate('/cafe')}>Open Cafe</button></p>
                    </form>
                    {order && (
                        <div className="alert alert-info mt-3">
                            <div><strong>Status:</strong> {String(order.status ?? 'unknown')}</div>
                            <div><strong>Total:</strong> {currency(Number(order.total ?? 0))}</div>
                            <div><strong>Type:</strong> {String(order.order_type ?? 'pickup')}</div>
                            {timeline.length > 0 && <ul className="mb-0 mt-2">{timeline.map((t,i) => <li key={i}>{String(t.status??'')} — {String(t.note??'')}</li>)}</ul>}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
