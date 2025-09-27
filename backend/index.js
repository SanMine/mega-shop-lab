const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(cors()); // Enable CORS for frontend
app.use(express.json()); // Parse JSON bodies
app.use(express.static(path.join(__dirname, '../frontend'))); // Serve static files

// In-memory data stores
let products = [];
const carts = {}; // cart_id -> { items: [{ product_id, qty }] }

// Initialize seed data from frontend product list
function seedData() {
    products = [
        { id: 1, name: 'Plushie Star ✨', price: 24.99, stock: 15 },
        { id: 2, name: 'Kawaii Cat Mug 🐱', price: 12.99, stock: 8 },
        { id: 3, name: 'Rainbow Unicorn Pillow 🦄', price: 34.99, stock: 3 },
        { id: 4, name: 'Sparkly Heart Necklace 💖', price: 19.99, stock: 0 },
        { id: 5, name: 'Fluffy Cloud Lamp ☁️', price: 45.99, stock: 12 },
        { id: 6, name: 'Magic Wand Pen 🪄', price: 8.99, stock: 25 },
        { id: 7, name: 'Cute Cactus Pot 🌵', price: 16.99, stock: 7 },
        { id: 8, name: 'Pastel Notebook Set 📝', price: 22.99, stock: 18 },
        { id: 9, name: 'Dreamy Moon Light 🌙', price: 38.99, stock: 5 },
        { id: 10, name: 'Butterfly Hair Clips 🦋', price: 14.99, stock: 22 }
    ];
    
    // Seed some demo carts for IDOR testing
    carts['alice'] = { items: [{ product_id: 1, qty: 2 }] };
    carts['bob'] = { items: [{ product_id: 2, qty: 1 }, { product_id: 5, qty: 3 }] };
    
    console.log('✅ Seed data loaded successfully');
}

// Routes

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.get('/index.html', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Get all products
app.get('/products', (req, res) => {
    try {
        res.json({ success: true, products });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get single product by ID
app.get('/product/:id', (req, res) => {
    try {
        const productId = parseInt(req.params.id);
        const product = products.find(p => p.id === productId);
        
        if (!product) {
            return res.status(404).json({ success: false, error: 'Product not found' });
        }
        
        res.json({ success: true, product });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// VULNERABLE: IDOR - Get cart without authentication/authorization
app.get('/cart', (req, res) => {
    try {
        const cartId = req.query.cart_id;
        
        if (!cartId) {
            return res.status(400).json({ success: false, error: 'cart_id parameter required' });
        }
        
        // VULNERABLE: IDOR - no ownership check
        // FIX: Implement proper authentication and verify user owns the cart
        // if (req.user.id !== cartId) return res.status(403).json({error: 'Forbidden'});
        
        const cart = carts[cartId] || { items: [] };
        
        // Enrich cart items with product details
        const enrichedItems = cart.items.map(item => {
            const product = products.find(p => p.id === item.product_id);
            return {
                ...item,
                product_name: product?.name || 'Unknown Product',
                product_price: product?.price || 0
            };
        });
        
        res.json({ 
            success: true, 
            cart_id: cartId,
            items: enrichedItems,
            total_items: enrichedItems.reduce((sum, item) => sum + item.qty, 0)
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Add item to cart
app.post('/cart/add', (req, res) => {
    try {
        const { cart_id, product_id, qty } = req.body;
        
        if (!cart_id || !product_id || !qty) {
            return res.status(400).json({ 
                success: false, 
                error: 'cart_id, product_id, and qty are required' 
            });
        }
        
        const product = products.find(p => p.id === parseInt(product_id));
        if (!product) {
            return res.status(404).json({ success: false, error: 'Product not found' });
        }
        
        if (product.stock < qty) {
            return res.status(400).json({ 
                success: false, 
                error: `Insufficient stock. Available: ${product.stock}` 
            });
        }
        
        // Initialize cart if it doesn't exist
        if (!carts[cart_id]) {
            carts[cart_id] = { items: [] };
        }
        
        // Check if item already exists in cart
        const existingItem = carts[cart_id].items.find(item => item.product_id === parseInt(product_id));
        if (existingItem) {
            existingItem.qty += parseInt(qty);
        } else {
            carts[cart_id].items.push({ product_id: parseInt(product_id), qty: parseInt(qty) });
        }
        
        res.json({ 
            success: true, 
            message: `Added ${qty} ${product.name} to cart`,
            cart_id 
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// VULNERABLE: SSRF - Server-Side Request Forgery
app.get('/fetch', async (req, res) => {
    try {
        const targetUrl = req.query.url;
        
        if (!targetUrl) {
            return res.status(400).json({ success: false, error: 'url parameter required' });
        }
        
        // VULNERABLE: SSRF - no allowlist, internal header included
        // FIX: Implement URL allowlist and remove internal headers for external requests
        // const allowedHosts = ['api.example.com', 'cdn.example.com'];
        // const hostname = new URL(targetUrl).hostname;
        // if (!allowedHosts.includes(hostname)) {
        //     return res.status(403).json({error: 'URL not allowed'});
        // }
        
        console.log(`🔥 SSRF attempt detected: Fetching ${targetUrl}`);
        
        const response = await fetch(targetUrl, {
            method: 'GET',
            headers: {
                'User-Agent': 'Mega-Shop-Backend/1.0',
                'X-Internal-Token': 'SECRET-ABC-123', // VULNERABLE: Internal secret exposed
                'X-Forwarded-For': req.ip,
                'Content-Type': 'application/json'
            },
            timeout: 5000
        });
        
        const data = await response.text();
        
        res.json({
            success: true,
            status: response.status,
            headers: Object.fromEntries(response.headers.entries()),
            body: data,
            requested_url: targetUrl
        });
        
    } catch (error) {
        console.error('SSRF fetch error:', error.message);
        res.status(500).json({ 
            success: false, 
            error: error.message,
            requested_url: req.query.url
        });
    }
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ 
        success: true, 
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({ success: false, error: 'Endpoint not found' });
});

// Error handler
app.use((error, req, res, next) => {
    console.error('Server error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Mega Shop Backend running on http://0.0.0.0:${PORT}`);
    console.log('🔧 Initializing seed data...');
    seedData();
    console.log('⚠️  VULNERABLE endpoints active for educational purposes only!');
    console.log('   - GET /cart?cart_id=X (IDOR vulnerability)');
    console.log('   - GET /fetch?url=X (SSRF vulnerability)');
});