import React, { useEffect, useMemo, useState } from 'react'
import { apiUrl, currency } from '../lib/api'

type NavigateFn = (path: string) => void
type Product = { id:number; name:string; category:string; description:string; price:number; stock:number; image:string; featured?:boolean }
type CartItem = Product & { quantity:number }

const FALLBACK: Product[] = [
    {id:1,name:'Americano',category:'coffee',description:'Espresso topped with hot water.',price:140,stock:20,image:'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=900&h=700&fit=crop',featured:true},
    {id:2,name:'Cappuccino',category:'coffee',description:'Espresso with steamed milk and foam.',price:165,stock:17,image:'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&h=700&fit=crop',featured:true},
    {id:3,name:'Caramel Macchiato',category:'coffee',description:'Espresso with steamed milk and caramel drizzle.',price:180,stock:15,image:'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=900&h=700&fit=crop',featured:true},
    {id:4,name:'Latte',category:'coffee',description:'Smooth espresso and milk.',price:160,stock:12,image:'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=900&h=700&fit=crop'},
    {id:5,name:'Iced Tea Lemon',category:'non-coffee',description:'Refreshing brewed tea with citrus.',price:110,stock:14,image:'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=900&h=700&fit=crop'},
    {id:6,name:'Chocolate Muffin',category:'pastry',description:'Freshly baked chocolate muffin.',price:85,stock:8,image:'https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=900&h=700&fit=crop'},
    {id:7,name:'Ham and Cheese Sandwich',category:'food',description:'Toasted sandwich with ham and cheese.',price:180,stock:6,image:'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=900&h=700&fit=crop'},
]

function stockLabel(s:number) {
    if(s<=0) return {text:'Out of stock',cls:'stock-out'}
    if(s<=5) return {text:`Only ${s} left!`,cls:'stock-low'}
    return {text:'In stock',cls:'stock-ok'}
}

export default function CafePage({ navigate }: { navigate: NavigateFn }) {
    const [category, setCategory] = useState('all')
    const [search, setSearch] = useState('')
    const [cart, setCart] = useState<CartItem[]>([])
    const [products, setProducts] = useState<Product[]>(FALLBACK)
    const [fallback, setFallback] = useState(false)
    const [customer, setCustomer] = useState({ name:'', phone:'', orderType:'Pickup', paymentMethod:'Cash', notes:'' })
    const [checkoutStatus, setCheckoutStatus] = useState<'idle'|'submitting'|'success'|'error'>('idle')
    const [checkoutMsg, setCheckoutMsg] = useState('')

    useEffect(() => {
        let alive = true
        async function load() {
            try {
                const res = await fetch(apiUrl('/products_api.php'), { credentials:'include' })
                const data = await res.json()
                if (!data.success || !Array.isArray(data.products) || data.products.length === 0) throw new Error()
                const mapped: Product[] = data.products.map((p: Record<string,unknown>) => ({
                    id: Number(p.id), name: String(p.name), category: String(p.category||'coffee'),
                    description: String(p.description||''), price: Number(p.price)||0,
                    stock: Number(p.stock_quantity ?? p.stock ?? 0),
                    image: String(p.image_url || p.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&h=700&fit=crop'),
                    featured: ['espresso','americano','cappuccino','latte','macchiato'].some(t => String(p.name).toLowerCase().includes(t))
                }))
                if (alive) { setProducts(mapped); setFallback(false) }
            } catch { if (alive) setFallback(true) }
        }
        load()
        return () => { alive = false }
    }, [])

    const categories = useMemo(() => ['all', ...Array.from(new Set(products.map(p => p.category)))], [products])
    const visible = useMemo(() => products.filter(p => {
        const matchCat = category === 'all' || p.category === category
        const matchSearch = `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(search.toLowerCase())
        return matchCat && matchSearch
    }), [products, category, search])

    const totalItems = cart.reduce((s,i) => s+i.quantity, 0)
    const totalPrice = cart.reduce((s,i) => s+i.price*i.quantity, 0)

    function addToCart(p: Product) {
        if (p.stock <= 0) return
        setCart(c => {
            const ex = c.find(i => i.id === p.id)
            if (ex) { if (ex.quantity >= p.stock) return c; return c.map(i => i.id===p.id ? {...i,quantity:i.quantity+1} : i) }
            return [...c, {...p, quantity:1}]
        })
    }
    function changeQty(id:number, delta:number) { setCart(c => c.map(i => i.id===id ? {...i,quantity:i.quantity+delta} : i).filter(i => i.quantity>0)) }

    async function placeOrder() {
        if (!customer.name.trim()) { setCheckoutStatus('error'); setCheckoutMsg('Please enter your name.'); return }
        if (cart.length === 0) { setCheckoutStatus('error'); setCheckoutMsg('Cart is empty.'); return }
        setCheckoutStatus('submitting'); setCheckoutMsg('Placing your order…')
        try {
            const payMethod = customer.paymentMethod.toLowerCase().includes('gcash') ? 'gcash' : customer.paymentMethod.toLowerCase().includes('card') ? 'card' : 'cash'
            const res = await fetch(apiUrl('/place_order.php'), {
                method:'POST', credentials:'include', headers:{'Content-Type':'application/json'},
                body: JSON.stringify({
                    customer_name: customer.name.trim(), customer_phone: customer.phone.trim(),
                    note: customer.notes.trim(), order_type: 'pickup', payment_method: payMethod,
                    delivery_lat:0, delivery_lng:0, items: cart.map(i => ({product_id:i.id,quantity:i.quantity}))
                })
            })
            const data = await res.json()
            if (!data.success) throw new Error(data.message || 'Unable to place order')
            setCart([]); setCheckoutStatus('success')
            setCheckoutMsg(`Order placed! Code: ${data.order_code||'KC-'+data.order_id}. Est. ${data.estimated_minutes||20} min.`)
        } catch(err) { setCheckoutStatus('error'); setCheckoutMsg(err instanceof Error ? err.message : 'Unable to place order.') }
    }

    return (
        <div className="cafe-page">
            <header className="cafe-header">
                <div className="header-wrap">
                    <span className="brand-name">Klint's Cafe</span>
                    <div className="header-actions">
                        <button type="button" className="header-link" onClick={() => navigate('/track')}>Track Order</button>
                        <button type="button" className="header-link" onClick={() => navigate('/')}>Staff Login</button>
                    </div>
                </div>
            </header>

            <section className="hero-banner">
                <div className="hero-overlay">
                    <p className="hero-kicker">Welcome to Klint's Cafe</p>
                    <h1>Order Menu</h1>
                    <p>Browse our freshly prepared coffee, drinks, and food.</p>
                    <div className="hero-actions">
                        <button type="button" className="hero-btn primary" onClick={() => document.querySelector('#menu')?.scrollIntoView({behavior:'smooth'})}>Browse menu</button>
                        <button type="button" className="hero-btn" onClick={() => document.querySelector('#cart')?.scrollIntoView({behavior:'smooth'})}>Open order panel</button>
                    </div>
                </div>
            </section>

            {fallback && <div style={{background:'#fff3cd',color:'#856404',padding:'8px 16px',textAlign:'center',fontSize:'0.875rem'}}>⚠️ Showing demo menu — live database unavailable.</div>}

            <section className="menu-section" id="menu">
                <div className="menu-content">
                    <div className="menu-header">
                        <h2>Our Menu</h2>
                        <div className="menu-toolbar">
                            <div className="category-filters">
                                {categories.map(cat => (
                                    <button key={cat} type="button" className={`category-chip ${category===cat?'active':''}`} onClick={() => setCategory(cat)}>
                                        {cat.charAt(0).toUpperCase()+cat.slice(1)}
                                    </button>
                                ))}
                            </div>
                            <input type="search" className="menu-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search menu items…" />
                        </div>
                    </div>
                    <div className="menu-grid">
                        {visible.length === 0
                            ? <p style={{gridColumn:'1/-1',textAlign:'center',color:'#888'}}>No items match your search.</p>
                            : visible.map(product => {
                                const sl = stockLabel(product.stock)
                                const inCart = cart.find(i => i.id === product.id)
                                return (
                                    <article className="menu-item" key={product.id}>
                                        <img src={product.image} alt={product.name} onError={e => { (e.currentTarget as HTMLImageElement).src='https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&h=700&fit=crop' }} />
                                        {product.featured && <span className="featured-tag">Best Seller</span>}
                                        <h3>{product.name}</h3>
                                        <span className="category-badge">{product.category}</span>
                                        <span className={`stock-badge ${sl.cls}`}>{sl.text}</span>
                                        <p>{product.description}</p>
                                        <div className="menu-item-footer">
                                            <span className="menu-price">{currency(product.price)}</span>
                                            {inCart ? (
                                                <div className="cart-controls inline">
                                                    <button type="button" onClick={() => changeQty(product.id,-1)}>−</button>
                                                    <span>{inCart.quantity}</span>
                                                    <button type="button" onClick={() => changeQty(product.id,1)} disabled={inCart.quantity>=product.stock}>+</button>
                                                </div>
                                            ) : (
                                                <button className="add-btn" type="button" onClick={() => addToCart(product)} disabled={product.stock<=0}>{product.stock<=0?'Sold out':'Add'}</button>
                                            )}
                                        </div>
                                    </article>
                                )
                            })
                        }
                    </div>
                </div>

                <aside className="order-sidebar" id="cart">
                    <h2>Your Order</h2>
                    <form className="customer-form" onSubmit={e => e.preventDefault()}>
                        <label htmlFor="cName">Your name *</label>
                        <input id="cName" value={customer.name} onChange={e => setCustomer({...customer,name:e.target.value})} placeholder="Enter your name" required />
                        <label htmlFor="cPhone">Phone (optional)</label>
                        <input id="cPhone" value={customer.phone} onChange={e => setCustomer({...customer,phone:e.target.value})} placeholder="09xx xxx xxxx" />
                        <label htmlFor="cType">Order type</label>
                        <select id="cType" value={customer.orderType} onChange={e => setCustomer({...customer,orderType:e.target.value})}>
                            <option>Pickup</option><option>Dine In</option>
                        </select>
                        <label htmlFor="cPay">Payment method</label>
                        <select id="cPay" value={customer.paymentMethod} onChange={e => setCustomer({...customer,paymentMethod:e.target.value})}>
                            <option>Cash</option><option>GCash</option><option>Card</option>
                        </select>
                        <label htmlFor="cNotes">Special notes</label>
                        <textarea id="cNotes" rows={3} value={customer.notes} onChange={e => setCustomer({...customer,notes:e.target.value})} placeholder="Any special requests or allergies?" />
                    </form>
                    <div className="cart-items">
                        {cart.length === 0
                            ? <p className="cart-empty">Cart is empty — add items from the menu!</p>
                            : cart.map(item => (
                                <div key={item.id} className="cart-item">
                                    <div>
                                        <strong>{item.name}</strong>
                                        <p>{currency(item.price)} × {item.quantity} = {currency(item.price*item.quantity)}</p>
                                    </div>
                                    <div className="cart-controls">
                                        <button type="button" onClick={() => changeQty(item.id,-1)}>−</button>
                                        <span>{item.quantity}</span>
                                        <button type="button" onClick={() => changeQty(item.id,1)}>+</button>
                                    </div>
                                </div>
                            ))
                        }
                    </div>
                    <div className="cart-summary">
                        <p>Total items: <strong>{totalItems}</strong></p>
                        <h3>{currency(totalPrice)}</h3>
                        <button type="button" className="place-order-btn" onClick={placeOrder} disabled={checkoutStatus==='submitting'||cart.length===0}>
                            {checkoutStatus==='submitting'?'Placing order…':'Place Order'}
                        </button>
                        {checkoutMsg && <div className={`alert mt-3 ${checkoutStatus==='error'?'alert-danger':'alert-success'}`}>{checkoutMsg}</div>}
                    </div>
                </aside>
            </section>
        </div>
    )
}
