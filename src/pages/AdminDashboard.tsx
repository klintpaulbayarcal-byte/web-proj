import React, { useCallback, useEffect, useState } from 'react'
import { apiUrl, currency } from '../lib/api'

type NavigateFn = (path: string) => void
type Tab = 'overview' | 'products' | 'orders' | 'staff' | 'reports' | 'reviews'

type Product = { id:number; name:string; category:string; description:string; price:number; stock_quantity:number; image_url:string; is_available:number }
type Order   = { id:number; customer_name:string; customer_phone:string; order_type:string; payment_method:string; total:number; status:string; note:string; created_at:string; items_summary:string }
type User    = { id:number; fullname:string; email:string; username:string; role:string }
type Report  = { id:number; staff_name:string; report_date:string; shift_label:string; total_sales:number; total_orders:number; cash_on_hand:number; notes:string; is_read:number; created_at:string }
type Review  = { id:number; rating:number; review_text:string; created_at:string; reviewer:string; product_name:string }
type Stats   = { total_orders:number; total_products:number; total_users:number; today_revenue:number; month_revenue:number; pending_orders:number; unread_reports:number }

const CATEGORIES = ['coffee','non-coffee','food','pastry']
const STATUSES   = ['received','processing','out_for_delivery','completed','cancelled']

const BLANK_PRODUCT: Partial<Product> = { name:'', category:'coffee', description:'', price:0, stock_quantity:20, image_url:'', is_available:1 }

function StatusBadge({ status }: { status: string }) {
    const map: Record<string,string> = { received:'warning', processing:'info', out_for_delivery:'primary', completed:'success', cancelled:'danger' }
    return <span className={`badge bg-${map[status]||'secondary'}`}>{status.replace(/_/g,' ')}</span>
}

async function adminApi(payload: Record<string,unknown>) {
    const res = await fetch(apiUrl('/admin_api.php'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
    })
    return res.json()
}

export default function AdminDashboard({ navigate }: { navigate: NavigateFn }) {
    const [tab, setTab] = useState<Tab>('overview')
    const [stats, setStats]     = useState<Stats|null>(null)
    const [products, setProducts] = useState<Product[]>([])
    const [orders, setOrders]   = useState<Order[]>([])
    const [users, setUsers]     = useState<User[]>([])
    const [reports, setReports] = useState<Report[]>([])
    const [reviews, setReviews] = useState<Review[]>([])
    const [loading, setLoading] = useState(false)
    const [msg, setMsg]         = useState('')
    const [msgType, setMsgType] = useState<'success'|'error'>('success')

    // Product form
    const [showProductForm, setShowProductForm] = useState(false)
    const [editingProduct, setEditingProduct]   = useState<Partial<Product>>(BLANK_PRODUCT)

    // Staff form
    const [showStaffForm, setShowStaffForm] = useState(false)
    const [staffForm, setStaffForm] = useState({ fullname:'', email:'', username:'', password:'' })

    // Filters
    const [orderSearch, setOrderSearch] = useState('')
    const [orderStatusFilter, setOrderStatusFilter] = useState('')

    function flash(text: string, type: 'success'|'error' = 'success') {
        setMsg(text); setMsgType(type)
        setTimeout(() => setMsg(''), 3500)
    }

    const loadTab = useCallback(async (t: Tab) => {
        setLoading(true)
        try {
            if (t === 'overview') { const d = await adminApi({action:'get_stats'}); if(d.success) setStats(d.stats) }
            else if (t === 'products') { const d = await adminApi({action:'get_products'}); if(d.success) setProducts(d.products) }
            else if (t === 'orders')   { const d = await adminApi({action:'get_orders'});   if(d.success) setOrders(d.orders) }
            else if (t === 'staff')    { const d = await adminApi({action:'get_users'});    if(d.success) setUsers(d.users) }
            else if (t === 'reports')  { const d = await adminApi({action:'get_reports'});  if(d.success) setReports(d.reports) }
            else if (t === 'reviews')  { const d = await adminApi({action:'get_reviews'});  if(d.success) setReviews(d.reviews) }
        } finally { setLoading(false) }
    }, [])

    useEffect(() => { loadTab(tab) }, [tab, loadTab])

    async function logout() {
        await fetch(apiUrl('/auth_api.php'), { method:'POST', headers:{'Content-Type':'application/json'}, credentials:'include', body: JSON.stringify({action:'logout'}) })
        navigate('/')
    }

    // ── Product actions ────────────────────────────────────────────────────────
    async function saveProduct(e: React.FormEvent) {
        e.preventDefault()
        const d = await adminApi({ action:'save_product', ...editingProduct })
        if (d.success) { flash('Product saved'); setShowProductForm(false); setEditingProduct(BLANK_PRODUCT); loadTab('products') }
        else flash(d.message || 'Failed to save product', 'error')
    }
    async function deleteProduct(id: number) {
        if (!confirm('Delete this product?')) return
        const d = await adminApi({ action:'delete_product', id })
        if (d.success) { flash('Product deleted'); loadTab('products') }
        else flash('Failed to delete', 'error')
    }

    // ── Order actions ──────────────────────────────────────────────────────────
    async function updateOrderStatus(order_id: number, status: string) {
        const d = await adminApi({ action:'update_order_status', order_id, status })
        if (d.success) { flash('Order updated'); loadTab('orders') }
        else flash('Failed to update order', 'error')
    }

    // ── Staff actions ──────────────────────────────────────────────────────────
    async function addStaff(e: React.FormEvent) {
        e.preventDefault()
        const d = await adminApi({ action:'add_staff', ...staffForm })
        if (d.success) { flash('Staff added'); setShowStaffForm(false); setStaffForm({fullname:'',email:'',username:'',password:''}); loadTab('staff') }
        else flash(d.message || 'Failed to add staff', 'error')
    }
    async function deleteUser(id: number) {
        if (!confirm('Remove this user?')) return
        const d = await adminApi({ action:'delete_user', id })
        if (d.success) { flash('User removed'); loadTab('staff') }
        else flash('Failed to remove user', 'error')
    }

    // ── Report actions ─────────────────────────────────────────────────────────
    async function markReportRead(id?: number) {
        const payload = id ? { action:'mark_report_read', id } : { action:'mark_report_read', all:true }
        const d = await adminApi(payload)
        if (d.success) loadTab('reports')
    }

    const filteredOrders = orders.filter(o => {
        const matchSearch = `${o.customer_name} ${o.id} ${o.customer_phone||''}`.toLowerCase().includes(orderSearch.toLowerCase())
        const matchStatus = !orderStatusFilter || o.status === orderStatusFilter
        return matchSearch && matchStatus
    })

    const sidebarItems: { id: Tab; label: string }[] = [
        { id:'overview', label:'Overview' },
        { id:'products', label:'Products' },
        { id:'orders',   label:'Orders' },
        { id:'staff',    label:'Staff / Users' },
        { id:'reports',  label:'Sales Reports' },
        { id:'reviews',  label:'Reviews' },
    ]

    return (
        <div style={{display:'flex',minHeight:'100vh',background:'#f4f6fa'}}>
            {/* ── SIDEBAR ── */}
            <aside style={{width:220,background:'#1a1f2f',color:'#f8f4f0',display:'flex',flexDirection:'column',padding:'24px 0',flexShrink:0}}>
                <div style={{padding:'0 20px 24px'}}>
                    <div style={{fontFamily:'Playfair Display,serif',fontSize:'1.2rem',color:'#ddb883',marginBottom:4}}>Klint's Cafe</div>
                    <small style={{color:'#9ba3b5'}}>Admin Dashboard</small>
                </div>
                {sidebarItems.map(item => (
                    <button key={item.id} type="button" onClick={() => setTab(item.id)} style={{
                        display:'block',width:'100%',textAlign:'left',padding:'10px 20px',border:'none',
                        background: tab===item.id ? 'rgba(188,123,69,0.2)' : 'transparent',
                        color: tab===item.id ? '#ddb883' : '#c5cce0',
                        borderLeft: tab===item.id ? '3px solid #bc7b45' : '3px solid transparent',
                        cursor:'pointer',fontSize:'0.95rem',transition:'0.15s'
                    }}>
                        {item.label}
                        {item.id==='reports' && reports.filter(r=>!r.is_read).length > 0 && (
                            <span style={{marginLeft:8,background:'#e74c3c',color:'#fff',borderRadius:10,padding:'1px 7px',fontSize:'0.75rem'}}>
                                {reports.filter(r=>!r.is_read).length}
                            </span>
                        )}
                    </button>
                ))}
                <div style={{marginTop:'auto',padding:'20px'}}>
                    <button type="button" onClick={logout} style={{background:'none',border:'1px solid #444',color:'#aaa',padding:'7px 16px',borderRadius:8,cursor:'pointer',width:'100%',fontSize:'0.9rem'}}>Logout</button>
                </div>
            </aside>

            {/* ── MAIN ── */}
            <main style={{flex:1,padding:28,overflowY:'auto'}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20}}>
                    <h2 style={{margin:0,color:'#1a1f2f'}}>
                        {sidebarItems.find(s=>s.id===tab)?.label}
                    </h2>
                    <button type="button" onClick={() => loadTab(tab)} style={{background:'#1a1f2f',color:'#fff',border:'none',padding:'7px 16px',borderRadius:8,cursor:'pointer'}}>↻ Refresh</button>
                </div>

                {msg && <div className={`alert ${msgType==='error'?'alert-danger':'alert-success'} mb-3`}>{msg}</div>}
                {loading && <div style={{textAlign:'center',padding:40,color:'#888'}}>Loading…</div>}

                {/* ── OVERVIEW ── */}
                {!loading && tab==='overview' && stats && (
                    <div>
                        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))',gap:16,marginBottom:24}}>
                            {[
                                {label:'Total Orders',value:stats.total_orders,color:'#3498db'},
                                {label:'Total Products',value:stats.total_products,color:'#2ecc71'},
                                {label:'Total Users',value:stats.total_users,color:'#9b59b6'},
                                {label:"Today's Revenue",value:currency(stats.today_revenue),color:'#27ae60'},
                                {label:'Month Revenue',value:currency(stats.month_revenue),color:'#16a085'},
                                {label:'Pending Orders',value:stats.pending_orders,color:'#e67e22'},
                                {label:'Unread Reports',value:stats.unread_reports,color:'#e74c3c'},
                            ].map(kpi => (
                                <div key={kpi.label} style={{background:'#fff',borderRadius:12,padding:20,boxShadow:'0 2px 8px rgba(0,0,0,0.07)',borderTop:`4px solid ${kpi.color}`}}>
                                    <small style={{color:'#888'}}>{kpi.label}</small>
                                    <div style={{fontSize:'1.6rem',fontWeight:700,color:kpi.color,marginTop:4}}>{kpi.value}</div>
                                </div>
                            ))}
                        </div>
                        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
                            <div style={{background:'#fff',borderRadius:12,padding:20,boxShadow:'0 2px 8px rgba(0,0,0,0.07)'}}>
                                <h5>Quick Navigation</h5>
                                <div style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:12}}>
                                    {sidebarItems.filter(s=>s.id!=='overview').map(s => (
                                        <button key={s.id} type="button" onClick={()=>setTab(s.id)} style={{background:'#f0f4ff',border:'none',padding:'8px 16px',borderRadius:8,cursor:'pointer',color:'#1a1f2f',fontWeight:600}}>{s.label}</button>
                                    ))}
                                </div>
                            </div>
                            <div style={{background:'#fff',borderRadius:12,padding:20,boxShadow:'0 2px 8px rgba(0,0,0,0.07)'}}>
                                <h5>Admin Credentials</h5>
                                <small style={{color:'#888'}}>Username: <strong>jireh</strong> / Password: <strong>faith</strong></small><br/>
                                <small style={{color:'#888'}}>Staff: <strong>jai</strong> / Password: <strong>212121</strong></small>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── PRODUCTS ── */}
                {!loading && tab==='products' && (
                    <div>
                        <div style={{marginBottom:16,display:'flex',gap:12}}>
                            <button type="button" className="btn btn-primary" onClick={() => { setEditingProduct(BLANK_PRODUCT); setShowProductForm(true) }}>+ Add Product</button>
                        </div>
                        {showProductForm && (
                            <div style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,padding:24,marginBottom:24}}>
                                <h5>{(editingProduct.id||0)>0 ? 'Edit Product' : 'Add New Product'}</h5>
                                <form onSubmit={saveProduct}>
                                    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                                        <div>
                                            <label className="form-label">Name *</label>
                                            <input className="form-control" value={editingProduct.name||''} onChange={e => setEditingProduct(p=>({...p,name:e.target.value}))} required />
                                        </div>
                                        <div>
                                            <label className="form-label">Category</label>
                                            <select className="form-select" value={editingProduct.category||'coffee'} onChange={e => setEditingProduct(p=>({...p,category:e.target.value}))}>
                                                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="form-label">Price (PHP) *</label>
                                            <input type="number" step="0.01" min="0" className="form-control" value={editingProduct.price||''} onChange={e => setEditingProduct(p=>({...p,price:parseFloat(e.target.value)||0}))} required />
                                        </div>
                                        <div>
                                            <label className="form-label">Stock</label>
                                            <input type="number" min="0" className="form-control" value={editingProduct.stock_quantity||''} onChange={e => setEditingProduct(p=>({...p,stock_quantity:parseInt(e.target.value)||0}))} />
                                        </div>
                                        <div style={{gridColumn:'1/-1'}}>
                                            <label className="form-label">Image URL</label>
                                            <input className="form-control" value={editingProduct.image_url||''} onChange={e => setEditingProduct(p=>({...p,image_url:e.target.value}))} placeholder="https://..." />
                                        </div>
                                        <div style={{gridColumn:'1/-1'}}>
                                            <label className="form-label">Description</label>
                                            <textarea className="form-control" rows={2} value={editingProduct.description||''} onChange={e => setEditingProduct(p=>({...p,description:e.target.value}))} />
                                        </div>
                                        <div>
                                            <div className="form-check">
                                                <input type="checkbox" className="form-check-input" id="pAvail" checked={editingProduct.is_available===1} onChange={e => setEditingProduct(p=>({...p,is_available:e.target.checked?1:0}))} />
                                                <label className="form-check-label" htmlFor="pAvail">Available</label>
                                            </div>
                                        </div>
                                    </div>
                                    <div style={{marginTop:16,display:'flex',gap:8}}>
                                        <button type="submit" className="btn btn-primary">Save Product</button>
                                        <button type="button" className="btn btn-secondary" onClick={() => setShowProductForm(false)}>Cancel</button>
                                    </div>
                                </form>
                            </div>
                        )}
                        <div style={{background:'#fff',borderRadius:12,boxShadow:'0 2px 8px rgba(0,0,0,0.07)',overflow:'hidden'}}>
                            <table className="table mb-0">
                                <thead style={{background:'#f8fafc'}}><tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Available</th><th>Actions</th></tr></thead>
                                <tbody>
                                    {products.map(p => (
                                        <tr key={p.id}>
                                            <td><strong>{p.name}</strong>{p.description && <><br/><small style={{color:'#888'}}>{p.description.slice(0,60)}</small></>}</td>
                                            <td><span className="badge bg-secondary">{p.category}</span></td>
                                            <td>{currency(p.price)}</td>
                                            <td><span style={{color:p.stock_quantity<=5?'#e74c3c':p.stock_quantity<=10?'#f39c12':'#27ae60',fontWeight:600}}>{p.stock_quantity}</span></td>
                                            <td>{p.is_available ? <span className="badge bg-success">Yes</span> : <span className="badge bg-danger">No</span>}</td>
                                            <td>
                                                <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => { setEditingProduct({...p}); setShowProductForm(true) }}>Edit</button>
                                                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => deleteProduct(p.id)}>Delete</button>
                                            </td>
                                        </tr>
                                    ))}
                                    {products.length === 0 && <tr><td colSpan={6} style={{textAlign:'center',color:'#888',padding:32}}>No products yet</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ── ORDERS ── */}
                {!loading && tab==='orders' && (
                    <div>
                        <div style={{display:'flex',gap:12,marginBottom:16,flexWrap:'wrap'}}>
                            <input className="form-control" style={{maxWidth:250}} placeholder="Search customer / ID…" value={orderSearch} onChange={e=>setOrderSearch(e.target.value)} />
                            <select className="form-select" style={{maxWidth:200}} value={orderStatusFilter} onChange={e=>setOrderStatusFilter(e.target.value)}>
                                <option value=''>All Statuses</option>
                                {STATUSES.map(s=><option key={s}>{s}</option>)}
                            </select>
                        </div>
                        <div style={{background:'#fff',borderRadius:12,boxShadow:'0 2px 8px rgba(0,0,0,0.07)',overflow:'hidden'}}>
                            <table className="table mb-0">
                                <thead style={{background:'#f8fafc'}}><tr><th>#</th><th>Customer</th><th>Items</th><th>Total</th><th>Type</th><th>Status</th><th>Update Status</th></tr></thead>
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
                                                <select className="form-select form-select-sm" style={{minWidth:160}} value={o.status} onChange={e=>updateOrderStatus(o.id,e.target.value)}>
                                                    {STATUSES.map(s=><option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
                                                </select>
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredOrders.length===0 && <tr><td colSpan={7} style={{textAlign:'center',color:'#888',padding:32}}>No orders found</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ── STAFF ── */}
                {!loading && tab==='staff' && (
                    <div>
                        <div style={{marginBottom:16}}>
                            <button type="button" className="btn btn-primary" onClick={() => setShowStaffForm(v=>!v)}>+ Add Staff</button>
                        </div>
                        {showStaffForm && (
                            <div style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,padding:24,marginBottom:24}}>
                                <h5>Add New Staff</h5>
                                <form onSubmit={addStaff}>
                                    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                                        {[['Full Name','fullname'],['Email','email'],['Username','username'],['Password','password']] .map(([label,field]) => (
                                            <div key={field}>
                                                <label className="form-label">{label} *</label>
                                                <input className="form-control" type={field==='password'?'password':field==='email'?'email':'text'} value={staffForm[field as keyof typeof staffForm]} onChange={e=>setStaffForm(f=>({...f,[field]:e.target.value}))} required />
                                            </div>
                                        ))}
                                    </div>
                                    <div style={{marginTop:16,display:'flex',gap:8}}>
                                        <button type="submit" className="btn btn-primary">Add Staff</button>
                                        <button type="button" className="btn btn-secondary" onClick={()=>setShowStaffForm(false)}>Cancel</button>
                                    </div>
                                </form>
                            </div>
                        )}
                        <div style={{background:'#fff',borderRadius:12,boxShadow:'0 2px 8px rgba(0,0,0,0.07)',overflow:'hidden'}}>
                            <table className="table mb-0">
                                <thead style={{background:'#f8fafc'}}><tr><th>#</th><th>Full Name</th><th>Email</th><th>Username</th><th>Role</th><th>Actions</th></tr></thead>
                                <tbody>
                                    {users.map(u=>(
                                        <tr key={u.id}>
                                            <td>{u.id}</td><td>{u.fullname}</td><td>{u.email}</td><td><code>{u.username}</code></td>
                                            <td><span className={`badge bg-${u.role==='admin'?'danger':u.role==='staff'?'primary':'secondary'}`}>{u.role}</span></td>
                                            <td>{u.role!=='admin'&&<button type="button" className="btn btn-sm btn-outline-danger" onClick={()=>deleteUser(u.id)}>Remove</button>}</td>
                                        </tr>
                                    ))}
                                    {users.length===0&&<tr><td colSpan={6} style={{textAlign:'center',color:'#888',padding:32}}>No users found</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ── REPORTS ── */}
                {!loading && tab==='reports' && (
                    <div>
                        <div style={{marginBottom:16}}>
                            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={()=>markReportRead()}>Mark all as read</button>
                        </div>
                        <div style={{background:'#fff',borderRadius:12,boxShadow:'0 2px 8px rgba(0,0,0,0.07)',overflow:'hidden'}}>
                            <table className="table mb-0">
                                <thead style={{background:'#f8fafc'}}><tr><th>Staff</th><th>Date</th><th>Shift</th><th>Total Sales</th><th>Orders</th><th>Cash on Hand</th><th>Notes</th><th>Read</th></tr></thead>
                                <tbody>
                                    {reports.map(r=>(
                                        <tr key={r.id} style={{background:r.is_read?'':'#fffbf0'}}>
                                            <td><strong>{r.staff_name}</strong></td>
                                            <td>{r.report_date}</td>
                                            <td><span className="badge bg-secondary">{r.shift_label}</span></td>
                                            <td><strong style={{color:'#27ae60'}}>{currency(Number(r.total_sales))}</strong></td>
                                            <td>{r.total_orders}</td>
                                            <td>{currency(Number(r.cash_on_hand))}</td>
                                            <td><small>{r.notes||'—'}</small></td>
                                            <td>
                                                {r.is_read
                                                    ? <span className="badge bg-success">Read</span>
                                                    : <button type="button" className="btn btn-xs btn-outline-secondary btn-sm" onClick={()=>markReportRead(r.id)}>Mark read</button>
                                                }
                                            </td>
                                        </tr>
                                    ))}
                                    {reports.length===0&&<tr><td colSpan={8} style={{textAlign:'center',color:'#888',padding:32}}>No reports yet</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ── REVIEWS ── */}
                {!loading && tab==='reviews' && (
                    <div style={{background:'#fff',borderRadius:12,boxShadow:'0 2px 8px rgba(0,0,0,0.07)',overflow:'hidden'}}>
                        <table className="table mb-0">
                            <thead style={{background:'#f8fafc'}}><tr><th>Reviewer</th><th>Product</th><th>Rating</th><th>Review</th><th>Date</th></tr></thead>
                            <tbody>
                                {reviews.map(r=>(
                                    <tr key={r.id}>
                                        <td>{r.reviewer||'Guest'}</td>
                                        <td>{r.product_name||'—'}</td>
                                        <td>{'★'.repeat(Math.max(0,Math.min(5,r.rating)))}{'☆'.repeat(Math.max(0,5-r.rating))}</td>
                                        <td>{r.review_text}</td>
                                        <td><small style={{color:'#aaa'}}>{r.created_at?.slice(0,10)}</small></td>
                                    </tr>
                                ))}
                                {reviews.length===0&&<tr><td colSpan={5} style={{textAlign:'center',color:'#888',padding:32}}>No reviews yet</td></tr>}
                            </tbody>
                        </table>
                    </div>
                )}
            </main>
        </div>
    )
}
