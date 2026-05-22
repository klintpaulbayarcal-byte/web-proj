import React, { useCallback, useEffect, useState } from 'react'
import { apiUrl, currency } from '../lib/api'

type NavigateFn = (path: string) => void
type Order = { id:number; customer_name:string; customer_phone:string; order_type:string; payment_method:string; total:number; status:string; note:string; created_at:string; items_summary:string }
type LowStock = { id:number; name:string; stock_quantity:number }
type Summary = { pending_orders:number; today_orders:number; total_orders:number; today_revenue:number; month_revenue:number; year_revenue:number; in_progress:number; pickup_count:number; delivery_count:number }
type StaffInfo = { username:string; fullname:string; role:string; user_id:number }

const STATUSES = ['received','processing','out_for_delivery','completed','cancelled']

function StatusBadge({ status }: { status: string }) {
    const map: Record<string,string> = { received:'warning',processing:'info',out_for_delivery:'primary',completed:'success',cancelled:'danger' }
    return <span className={`badge bg-${map[status]||'secondary'}`}>{status.replace(/_/g,' ')}</span>
}

async function staffApi(payload: Record<string,unknown>) {
    const res = await fetch(apiUrl('/staff_api.php'), {
        method:'POST', headers:{'Content-Type':'application/json'}, credentials:'include', body:JSON.stringify(payload)
    })
    return res.json()
}

export default function StaffPanel({ navigate }: { navigate: NavigateFn }) {
    const [view, setView] = useState<'dashboard'|'report'>('dashboard')
    const [staffInfo, setStaffInfo]   = useState<StaffInfo|null>(null)
    const [summary, setSummary]       = useState<Summary|null>(null)
    const [lowStocks, setLowStocks]   = useState<LowStock[]>([])
    const [orders, setOrders]         = useState<Order[]>([])
    const [loading, setLoading]       = useState(false)
    const [msg, setMsg]               = useState(''); const [msgType, setMsgType] = useState<'success'|'error'>('success')

    // Filters
    const [filterSearch, setFilterSearch]   = useState('')
    const [filterStatus, setFilterStatus]   = useState('')
    const [filterType, setFilterType]       = useState('')
    const [filterDate, setFilterDate]       = useState('')
    const [reportFilter, setReportFilter]   = useState<'all'|'today'|'month'|'year'>('all')

    // Sales Report form
    const today = new Date().toISOString().split('T')[0]
    const [reportForm, setReportForm] = useState({ report_date:today, shift_label:'full_day', total_sales:'', total_orders:'', cash_on_hand:'', notes:'' })
    const [reportLoading, setReportLoading] = useState(false)

    function flash(text:string, type:'success'|'error'='success') { setMsg(text); setMsgType(type); setTimeout(()=>setMsg(''),3500) }

    const loadDashboard = useCallback(async () => {
        setLoading(true)
        try {
            const [meRes, summaryRes, ordersRes] = await Promise.all([
                staffApi({action:'me'}),
                staffApi({action:'get_summary'}),
                staffApi({action:'get_orders'}),
            ])
            if (meRes.success)      setStaffInfo(meRes)
            if (summaryRes.success) { setSummary(summaryRes.summary); setLowStocks(summaryRes.low_stocks||[]) }
            if (ordersRes.success)  setOrders(ordersRes.orders||[])
        } finally { setLoading(false) }
    }, [])

    useEffect(() => { loadDashboard() }, [loadDashboard])

    // Auto-refresh every 10s
    useEffect(() => {
        const interval = setInterval(() => loadDashboard(), 10000)
        return () => clearInterval(interval)
    }, [loadDashboard])

    async function updateStatus(order_id:number, status:string) {
        const d = await staffApi({action:'update_order_status',order_id,status})
        if (d.success) { flash('Order updated'); loadDashboard() }
        else flash('Failed to update order','error')
    }

    async function submitReport(e:React.FormEvent) {
        e.preventDefault()
        if (!reportForm.total_sales) return flash('Total sales is required','error'), undefined
        setReportLoading(true)
        try {
            const d = await staffApi({
                action:'submit_report',
                ...reportForm,
                total_sales: parseFloat(reportForm.total_sales)||0,
                total_orders: parseInt(reportForm.total_orders)||0,
                cash_on_hand: parseFloat(reportForm.cash_on_hand)||0,
            })
            if (d.success) {
                flash('Sales report submitted to admin!'); setView('dashboard')
                setReportForm({report_date:today,shift_label:'full_day',total_sales:'',total_orders:'',cash_on_hand:'',notes:''})
            } else flash(d.message||'Failed to submit report','error')
        } finally { setReportLoading(false) }
    }

    async function logout() {
        await fetch(apiUrl('/auth_api.php'), {method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({action:'logout'})})
        navigate('/')
    }

    // Filter orders
    const filteredOrders = orders.filter(o => {
        const matchSearch = `${o.customer_name} ${o.id} ${o.customer_phone||''}`.toLowerCase().includes(filterSearch.toLowerCase())
        const matchStatus = !filterStatus || o.status===filterStatus
        const matchType   = !filterType   || o.order_type===filterType
        const matchDate   = !filterDate   || o.created_at?.startsWith(filterDate)
        let matchReport = true
        if (reportFilter==='today') matchReport = o.created_at?.startsWith(today)||false
        else if (reportFilter==='month') matchReport = o.created_at?.startsWith(today.slice(0,7))||false
        else if (reportFilter==='year')  matchReport = o.created_at?.startsWith(today.slice(0,4))||false
        return matchSearch && matchStatus && matchType && matchDate && matchReport
    })

    return (
        <div style={{display:'flex',minHeight:'100vh',background:'#f4f6fa'}}>
            {/* ── SIDEBAR ── */}
            <aside style={{width:220,background:'#1a1f2f',color:'#f8f4f0',display:'flex',flexDirection:'column',padding:'24px 0',flexShrink:0}}>
                <div style={{padding:'0 20px 24px'}}>
                    <div style={{fontFamily:'Playfair Display,serif',fontSize:'1.2rem',color:'#ddb883',marginBottom:4}}>Klint's Cafe</div>
                    <small style={{color:'#9ba3b5'}}>Staff Operations</small>
                </div>

                <div style={{padding:'0 12px',marginBottom:8,fontSize:'0.7rem',textTransform:'uppercase',letterSpacing:1,color:'#6b7a99'}}>Main Menu</div>
                {[{id:'dashboard',label:'Dashboard'},{id:'report',label:'Submit Sales Report'}].map(item => (
                    <button key={item.id} type="button" onClick={()=>setView(item.id as typeof view)} style={{
                        display:'block',width:'100%',textAlign:'left',padding:'10px 20px',border:'none',
                        background:view===item.id?'rgba(188,123,69,0.2)':'transparent',
                        color:view===item.id?'#ddb883':'#c5cce0',
                        borderLeft:view===item.id?'3px solid #bc7b45':'3px solid transparent',
                        cursor:'pointer',fontSize:'0.95rem',transition:'0.15s'
                    }}>{item.label}</button>
                ))}

                <div style={{padding:'12px 12px 8px',marginTop:8,fontSize:'0.7rem',textTransform:'uppercase',letterSpacing:1,color:'#6b7a99'}}>Reports</div>
                {[{id:'all',label:'All Orders'},{id:'today',label:"Today's Sales"},{id:'month',label:"This Month"},{id:'year',label:"This Year"}].map(r=>(
                    <button key={r.id} type="button" onClick={()=>{setReportFilter(r.id as typeof reportFilter);setView('dashboard')}} style={{
                        display:'block',width:'100%',textAlign:'left',padding:'8px 20px',border:'none',
                        background:reportFilter===r.id&&view==='dashboard'?'rgba(188,123,69,0.1)':'transparent',
                        color:reportFilter===r.id&&view==='dashboard'?'#ddb883':'#9ba3b5',
                        borderLeft:reportFilter===r.id&&view==='dashboard'?'3px solid #bc7b45':'3px solid transparent',
                        cursor:'pointer',fontSize:'0.875rem',transition:'0.15s'
                    }}>{r.label}</button>
                ))}

                <div style={{padding:'12px 12px 8px',marginTop:8,fontSize:'0.7rem',textTransform:'uppercase',letterSpacing:1,color:'#6b7a99'}}>Filters</div>
                <div style={{padding:'0 12px'}}>
                    <input className="form-control form-control-sm mb-2" style={{background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',color:'#f8f4f0'}} placeholder="Search order/customer" value={filterSearch} onChange={e=>setFilterSearch(e.target.value)} />
                    <select className="form-select form-select-sm mb-2" style={{background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',color:'#f8f4f0'}} value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}>
                        <option value=''>All Statuses</option>{STATUSES.map(s=><option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
                    </select>
                    <select className="form-select form-select-sm mb-2" style={{background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',color:'#f8f4f0'}} value={filterType} onChange={e=>setFilterType(e.target.value)}>
                        <option value=''>All Types</option><option value='pickup'>Pickup</option><option value='delivery'>Delivery</option>
                    </select>
                    <input type="date" className="form-control form-control-sm mb-2" style={{background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',color:'#f8f4f0'}} value={filterDate} onChange={e=>setFilterDate(e.target.value)} />
                    <button type="button" className="btn btn-sm btn-outline-light w-100" onClick={()=>{setFilterSearch('');setFilterStatus('');setFilterType('');setFilterDate('');setReportFilter('all')}}>Reset Filters</button>
                </div>

                <div style={{marginTop:'auto',padding:'20px'}}>
                    <small style={{color:'#6b7a99',display:'block',marginBottom:8}}>{staffInfo?.fullname||staffInfo?.username||'Staff'}</small>
                    <button type="button" onClick={logout} style={{background:'none',border:'1px solid #444',color:'#aaa',padding:'7px 16px',borderRadius:8,cursor:'pointer',width:'100%',fontSize:'0.9rem'}}>Logout</button>
                </div>
            </aside>

            {/* ── MAIN ── */}
            <main style={{flex:1,padding:28,overflowY:'auto'}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20}}>
                    <div>
                        <h2 style={{margin:0,color:'#1a1f2f'}}>{view==='dashboard'?'Dashboard':'Submit Sales Report'}</h2>
                        <small style={{color:'#888'}}>Welcome back, {staffInfo?.fullname||staffInfo?.username||'Staff'} · Auto-refresh every 10s</small>
                    </div>
                    <button type="button" onClick={loadDashboard} style={{background:'#1a1f2f',color:'#fff',border:'none',padding:'7px 16px',borderRadius:8,cursor:'pointer'}}>↻ Refresh</button>
                </div>

                {msg && <div className={`alert ${msgType==='error'?'alert-danger':'alert-success'} mb-3`}>{msg}</div>}

                {/* ── DASHBOARD VIEW ── */}
                {view==='dashboard' && (
                    <>
                        {/* KPI Cards */}
                        {summary && (
                            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(150px,1fr))',gap:12,marginBottom:20}}>
                                {[
                                    {label:'Pending',value:summary.pending_orders,color:'#f39c12'},
                                    {label:"Today's Orders",value:summary.today_orders,color:'#3498db'},
                                    {label:'Total Orders',value:summary.total_orders,color:'#9b59b6'},
                                    {label:"Today's Revenue",value:currency(summary.today_revenue),color:'#27ae60'},
                                    {label:'This Month',value:currency(summary.month_revenue),color:'#16a085'},
                                    {label:'This Year',value:currency(summary.year_revenue),color:'#2980b9'},
                                    {label:'In Progress',value:summary.in_progress,color:'#e67e22'},
                                    {label:'Pickup / Delivery',value:`${summary.pickup_count} / ${summary.delivery_count}`,color:'#34495e'},
                                ].map(kpi => (
                                    <div key={kpi.label} style={{background:'#fff',borderRadius:10,padding:'14px 16px',boxShadow:'0 2px 8px rgba(0,0,0,0.07)',borderTop:`3px solid ${kpi.color}`}}>
                                        <small style={{color:'#888',fontSize:'0.75rem'}}>{kpi.label}</small>
                                        <div style={{fontSize:'1.3rem',fontWeight:700,color:kpi.color,marginTop:4}}>{kpi.value}</div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Low Stock */}
                        {lowStocks.length > 0 && (
                            <div style={{background:'#fff8e1',border:'1px solid #ffe082',borderRadius:10,padding:16,marginBottom:20}}>
                                <strong style={{color:'#e65100'}}>⚠️ Low Stock Alerts</strong>
                                <ul style={{margin:'8px 0 0',paddingLeft:20}}>
                                    {lowStocks.map(s => <li key={s.id}>{s.name} — <strong>{s.stock_quantity}</strong> left</li>)}
                                </ul>
                            </div>
                        )}

                        {/* Orders Table */}
                        {loading
                            ? <div style={{textAlign:'center',padding:40,color:'#888'}}>Loading…</div>
                            : (
                                <div style={{background:'#fff',borderRadius:12,boxShadow:'0 2px 8px rgba(0,0,0,0.07)',overflow:'hidden'}}>
                                    <div style={{padding:'14px 20px',background:'#f8fafc',borderBottom:'1px solid #e2e8f0',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                                        <strong>All Orders</strong>
                                        <small style={{color:'#888'}}>{filteredOrders.length} showing</small>
                                    </div>
                                    <div style={{overflowX:'auto'}}>
                                        <table className="table mb-0">
                                            <thead style={{background:'#f8fafc'}}><tr><th>#</th><th>Customer</th><th>Items</th><th>Total</th><th>Type</th><th>Status</th><th>Update</th></tr></thead>
                                            <tbody>
                                                {filteredOrders.map(o => (
                                                    <tr key={o.id}>
                                                        <td><strong>#{o.id}</strong><br/><small style={{color:'#aaa'}}>{o.created_at?.slice(0,10)}</small></td>
                                                        <td>{o.customer_name}<br/><small style={{color:'#888'}}>{o.customer_phone||'—'}</small></td>
                                                        <td><small>{o.items_summary||'—'}</small></td>
                                                        <td><strong>{currency(Number(o.total))}</strong><br/><small style={{color:'#888'}}>{o.payment_method}</small></td>
                                                        <td><span className="badge bg-secondary">{o.order_type}</span></td>
                                                        <td><StatusBadge status={o.status} /></td>
                                                        <td>
                                                            <select className="form-select form-select-sm" style={{minWidth:155}} value={o.status} onChange={e=>updateStatus(o.id,e.target.value)}>
                                                                {STATUSES.map(s=><option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
                                                            </select>
                                                        </td>
                                                    </tr>
                                                ))}
                                                {filteredOrders.length===0&&<tr><td colSpan={7} style={{textAlign:'center',color:'#888',padding:32}}>No orders found</td></tr>}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )
                        }
                    </>
                )}

                {/* ── SALES REPORT VIEW ── */}
                {view==='report' && (
                    <div style={{maxWidth:560,background:'#fff',borderRadius:12,padding:28,boxShadow:'0 2px 12px rgba(0,0,0,0.09)'}}>
                        <h5 style={{marginBottom:20}}>Submit Sales Report to Admin</h5>
                        <form onSubmit={submitReport}>
                            <label className="form-label">Report Date *</label>
                            <input type="date" className="form-control mb-3" value={reportForm.report_date} onChange={e=>setReportForm(f=>({...f,report_date:e.target.value}))} required />
                            <label className="form-label">Shift</label>
                            <select className="form-select mb-3" value={reportForm.shift_label} onChange={e=>setReportForm(f=>({...f,shift_label:e.target.value}))}>
                                <option value="morning">Morning</option>
                                <option value="afternoon">Afternoon</option>
                                <option value="full_day">Full Day</option>
                            </select>
                            <label className="form-label">Total Sales (PHP) *</label>
                            <input type="number" step="0.01" min="0" className="form-control mb-3" placeholder="0.00" value={reportForm.total_sales} onChange={e=>setReportForm(f=>({...f,total_sales:e.target.value}))} required />
                            <label className="form-label">Total Orders</label>
                            <input type="number" min="0" className="form-control mb-3" placeholder="0" value={reportForm.total_orders} onChange={e=>setReportForm(f=>({...f,total_orders:e.target.value}))} />
                            <label className="form-label">Cash on Hand (PHP)</label>
                            <input type="number" step="0.01" min="0" className="form-control mb-3" placeholder="0.00" value={reportForm.cash_on_hand} onChange={e=>setReportForm(f=>({...f,cash_on_hand:e.target.value}))} />
                            <label className="form-label">Notes</label>
                            <textarea className="form-control mb-4" rows={3} placeholder="Any notes for admin…" value={reportForm.notes} onChange={e=>setReportForm(f=>({...f,notes:e.target.value}))} />
                            <div style={{display:'flex',gap:10}}>
                                <button type="submit" className="btn btn-primary" disabled={reportLoading}>{reportLoading?'Submitting…':'Submit Report'}</button>
                                <button type="button" className="btn btn-secondary" onClick={()=>setView('dashboard')}>Cancel</button>
                            </div>
                        </form>
                    </div>
                )}
            </main>
        </div>
    )
}
