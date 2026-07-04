const axios = require('axios');

const WOO_URL = 'https://floralwhite-hare-780138.hostingersite.com';
const CK = 'ck_af85f66128a8b24aa7e8e7dd1192190f1e9509de';
const CS = 'cs_5953ca481a20e0885732b3eb802d317b084ee6e0';

const LITELLM_URL = 'http://192.168.0.93:4005/v1/chat/completions';
const LITELLM_KEY = 'Bearer sk-master-key-12345';
const LITELLM_MODEL = 'mistral/mistral-large';

const authHeader = 'Basic ' + Buffer.from(`${CK}:${CS}`).toString('base64');

// ─── Images per category ───────────────────────────────────────────────────────
const IMAGES_POOL = {
    'toys': [
        'https://images.unsplash.com/photo-1558618666-fcd25c85cd64.jpg',
        'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1.jpg',
        'https://images.unsplash.com/photo-1630569267625-157f8f9d1a7e.jpg',
        'https://images.unsplash.com/photo-1618842676088-c4d48a6a7571.jpg',
        'https://images.unsplash.com/photo-1607344645866-009c320b8f90.jpg',
        'https://images.unsplash.com/photo-1563396983906-b3795482a59a.jpg',
        'https://images.unsplash.com/photo-1612032791801-b24a7d1c65c4.jpg',
    ],
    'clothing': [
        'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c.jpg',
        'https://images.unsplash.com/photo-1556821840-3a63f15732ce.jpg',
        'https://images.unsplash.com/photo-1576566588028-4147f3842f27.jpg',
        'https://images.unsplash.com/photo-1542291026-7eec264c27ff.jpg',
        'https://images.unsplash.com/photo-1560243563-062bfc001d68.jpg',
        'https://images.unsplash.com/photo-1596755389378-c31d21fd1273.jpg',
        'https://images.unsplash.com/photo-1571945153237-4929e783af4a.jpg',
    ],
    'books': [
        'https://images.unsplash.com/photo-1512820790803-83ca734da794.jpg',
        'https://images.unsplash.com/photo-1543002588-bfa74002ed7e.jpg',
        'https://images.unsplash.com/photo-1532012197267-da84d127e765.jpg',
        'https://images.unsplash.com/photo-1519682337058-a94d519337bc.jpg',
        'https://images.unsplash.com/photo-1544947950-fa07a98d237f.jpg',
        'https://images.unsplash.com/photo-1491841573634-28140fc7ced7.jpg',
        'https://images.unsplash.com/photo-1455885661740-29cbf08a42fa.jpg',
    ],
    'gadgets': [
        'https://images.unsplash.com/photo-1546868871-7041f2a55e12.jpg',
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e.jpg',
        'https://images.unsplash.com/photo-1523275335684-37898b6baf30.jpg',
        'https://images.unsplash.com/photo-1572635196237-14b3f281503f.jpg',
        'https://images.unsplash.com/photo-1585386959984-a4155224a1ad.jpg',
        'https://images.unsplash.com/photo-1593344484962-796055d4a3a4.jpg',
        'https://images.unsplash.com/photo-1491553895911-0055eca6402d.jpg',
    ]
};

async function askAI(prompt) {
    try {
        const res = await axios.post(LITELLM_URL, {
            model: LITELLM_MODEL,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.8,
            response_format: { type: 'json_object' }
        }, {
            headers: { 'Authorization': LITELLM_KEY, 'Content-Type': 'application/json' }
        });
        return JSON.parse(res.data.choices[0].message.content);
    } catch (e) {
        console.error('AI Error:', e.message);
        throw e;
    }
}

async function getOrCreateCategory(name, slug) {
    const res = await axios.get(`${WOO_URL}/wp-json/wc/v3/products/categories?slug=${slug}`, {
        headers: { 'Authorization': authHeader }
    });
    if (res.data && res.data.length > 0) {
        console.log(`✅ Category exists: ${name} (ID: ${res.data[0].id})`);
        return res.data[0].id;
    }
    const createRes = await axios.post(`${WOO_URL}/wp-json/wc/v3/products/categories`,
        { name, slug }, { headers: { 'Authorization': authHeader } }
    );
    console.log(`🆕 Created category: ${name} (ID: ${createRes.data.id})`);
    return createRes.data.id;
}

async function uploadProduct(productData) {
    try {
        const res = await axios.post(`${WOO_URL}/wp-json/wc/v3/products`, productData, {
            headers: { 'Authorization': authHeader }
        });
        console.log(`  ✓ ${res.data.name} — €${res.data.regular_price}`);
        return res.data.id;
    } catch (e) {
        if (e.response?.data?.code === 'woocommerce_product_image_upload_error') {
            const fallback = { ...productData };
            delete fallback.images;
            const res2 = await axios.post(`${WOO_URL}/wp-json/wc/v3/products`, fallback, {
                headers: { 'Authorization': authHeader }
            });
            console.log(`  ✓ ${res2.data.name} (no img) — €${res2.data.regular_price}`);
            return res2.data.id;
        }
        console.error(`  ✗ Failed: ${productData.name}`, e.response?.data || e.message);
    }
}

const CATEGORIES = [
    {
        key: 'toys', name: 'Игрушки', slug: 'toys',
        prompt: `Ты — байер детского магазина в Латвии (Рига). Создай 10 уникальных детских игрушек.
ВАЖНО: Цены ТОЛЬКО в ЕВРО, реалистичные для рынка Латвии/ЕС (от 8€ до 79€).
Верни JSON с ключом "products" — массив из 10 объектов:
- "name": название на латышском или английском (это ЕС-магазин)
- "regular_price": строка числа в евро, например "19.99" или "34.99"
- "description": HTML-описание (ul/li, преимущества, возраст, материал)
- "short_description": 1-2 предложения
- "sku": уникальный slug на английском типа "lego-city-truck"`
    },
    {
        key: 'clothing', name: 'Bērnu apģērbs', slug: 'clothing',
        prompt: `Ты — байер детского магазина в Латвии (Рига). Создай 10 позиций детской одежды.
ВАЖНО: Цены ТОЛЬКО в ЕВРО для рынка Латвии/ЕС (от 12€ до 89€).
Верни JSON с ключом "products" — массив из 10 объектов:
- "name": название на английском (размер UK, EU-стандарт)
- "regular_price": строка числа в евро, например "24.99"
- "description": HTML-описание (состав ткани, размеры, уход)
- "short_description": 1-2 предложения
- "sku": slug на английском типа "kids-hoodie-blue-104"`
    },
    {
        key: 'books', name: 'Grāmatas', slug: 'books',
        prompt: `Ты — байер детского книжного магазина в Латвии. Создай 10 детских книг.
ВАЖНО: Цены ТОЛЬКО в ЕВРО (от 5€ до 22€). Реалистичные как в европейских книжных.
Верни JSON с ключом "products" — массив из 10 объектов:
- "name": название книги (автор + название)
- "regular_price": строка числа в евро, например "9.99"
- "description": HTML-описание (жанр, возраст, краткий сюжет)
- "short_description": 1-2 предложения
- "sku": slug на английском типа "harry-potter-stone-lv"`
    },
    {
        key: 'gadgets', name: 'Sīkrīki & Tehnika', slug: 'gadgets',
        prompt: `Ты — байер магазина детских гаджетов в Латвии. Создай 10 детских гаджетов и электроники.
ВАЖНО: Цены ТОЛЬКО в ЕВРО (от 19€ до 199€). Реалистичные для рынка ЕС.
Верни JSON с ключом "products" — массив из 10 объектов:
- "name": название гаджета (бренд + модель или категория)
- "regular_price": строка числа в евро, например "49.99"
- "description": HTML-описание (технические характеристики, возраст, функции)
- "short_description": 1-2 предложения
- "sku": slug на английском типа "kidscam-4k-pink"`
    }
];

async function main() {
    console.log('🐝 Uley Swarm — WooCommerce EU Product Filler (Latvia market, EUR prices)');
    console.log('━'.repeat(60));

    for (const cat of CATEGORIES) {
        console.log(`\n📦 Category: ${cat.name}`);
        const catId = await getOrCreateCategory(cat.name, cat.slug);
        
        console.log(`🤖 Asking AI to generate 10 products...`);
        const aiResponse = await askAI(cat.prompt);
        
        if (!aiResponse?.products?.length) {
            console.error('  ✗ AI returned invalid data, skipping.');
            continue;
        }

        console.log(`📤 Uploading ${aiResponse.products.length} products to WooCommerce...`);
        const imgPool = IMAGES_POOL[cat.key] || IMAGES_POOL['gadgets'];

        for (let i = 0; i < aiResponse.products.length; i++) {
            const p = aiResponse.products[i];
            const imageUrl = imgPool[i % imgPool.length];
            
            await uploadProduct({
                name: p.name,
                type: 'simple',
                regular_price: String(p.regular_price),
                currency: 'EUR',
                description: p.description,
                short_description: p.short_description,
                sku: `${p.sku}-eu-${Date.now().toString().slice(-4)}`,
                categories: [{ id: catId }],
                images: [{ src: imageUrl }]
            });

            // Small delay to avoid rate limits
            await new Promise(r => setTimeout(r, 500));
        }
    }

    console.log('\n' + '━'.repeat(60));
    console.log('✅ Done! All EU products uploaded to WooCommerce.');
}

main().catch(console.error);
