const axios = require('axios');

const WOO_URL = 'https://floralwhite-hare-780138.hostingersite.com';
const CK = 'ck_af85f66128a8b24aa7e8e7dd1192190f1e9509de';
const CS = 'cs_5953ca481a20e0885732b3eb802d317b084ee6e0';

const LITELLM_URL = 'http://192.168.0.93:4005/v1/chat/completions';
const LITELLM_KEY = 'Bearer sk-master-key-12345';
const LITELLM_MODEL = 'mistral/mistral-large';

const authHeader = 'Basic ' + Buffer.from(`${CK}:${CS}`).toString('base64');

// Clean stock images with explicit .jpg extensions (no query params)
const IMAGES_POOL = {
    'gadgets': [
        'https://images.unsplash.com/photo-1546868871-7041f2a55e12.jpg', // Watch
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e.jpg', // Headphones
        'https://images.unsplash.com/photo-1523275335684-37898b6baf30.jpg', // Smart device
        'https://images.unsplash.com/photo-1572635196237-14b3f281503f.jpg', // Glasses
        'https://images.unsplash.com/photo-1583394838336-acd977736f90.jpg'  // Controller
    ],
    'activewear': [
        'https://images.unsplash.com/photo-1517838277536-f5f99be501cd.jpg', // Gym wear
        'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8.jpg', // Running shoes
        'https://images.unsplash.com/photo-1483721310020-03333e577078.jpg', // Sport jacket
        'https://images.unsplash.com/photo-1506152983158-b4a74a01c721.jpg', // Sneaker
        'https://images.unsplash.com/photo-1518310383802-640c2de311b2.jpg'  // Running clothes
    ],
    'casual': [
        'https://images.unsplash.com/photo-1591047139829-d91aecb6caea.jpg', // Jacket
        'https://images.unsplash.com/photo-1529374255404-311a2a4f1fd9.jpg', // T-shirt
        'https://images.unsplash.com/photo-1542272604-787c3835535d.jpg', // Jeans
        'https://images.unsplash.com/photo-1434389677669-e08b4cac3105.jpg', // Sweater
        'https://images.unsplash.com/photo-1551028719-00167b16eac5.jpg'  // Leather jacket
    ],
    'evening-dresses': [
        'https://images.unsplash.com/photo-1566174053879-31528523f8ae.jpg', // Dress
        'https://images.unsplash.com/photo-1595777457583-95e059d581b8.jpg', // Dress 2
        'https://images.unsplash.com/photo-1539008885128-40d24f2a24d1.jpg', // Dress 3
        'https://images.unsplash.com/photo-1496747611176-843222e1e57c.jpg', // Dress 4
        'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f.jpg'  // Fashion dress
    ],
    'work-and-office': [
        'https://images.unsplash.com/photo-1487222477894-8943e31ef7b2.jpg', // Blazer
        'https://images.unsplash.com/photo-1507679799987-c73779587ccf.jpg', // Suit
        'https://images.unsplash.com/photo-1598033129183-c4f50c736f10.jpg', // Shirt
        'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7.jpg', // Office look
        'https://images.unsplash.com/photo-1485968579580-b6d095142e6e.jpg'  // Smart trousers
    ]
};

async function askAI(prompt) {
    try {
        const res = await axios.post(LITELLM_URL, {
            model: LITELLM_MODEL,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.7,
            response_format: { type: 'json_object' }
        }, {
            headers: {
                'Authorization': LITELLM_KEY,
                'Content-Type': 'application/json'
            }
        });
        return JSON.parse(res.data.choices[0].message.content);
    } catch (e) {
        console.error('AI Request Error:', e.message);
        throw e;
    }
}

async function getOrCreateCategory(name, slug) {
    try {
        const res = await axios.get(`${WOO_URL}/wp-json/wc/v3/products/categories?slug=${slug}`, {
            headers: { 'Authorization': authHeader }
        });
        if (res.data && res.data.length > 0) {
            console.log(`Found category: ${name} (ID: ${res.data[0].id})`);
            return res.data[0].id;
        }

        console.log(`Creating category: ${name}...`);
        const createRes = await axios.post(`${WOO_URL}/wp-json/wc/v3/products/categories`, {
            name: name,
            slug: slug
        }, {
            headers: { 'Authorization': authHeader }
        });
        console.log(`Created category: ${name} (ID: ${createRes.data.id})`);
        return createRes.data.id;
    } catch (e) {
        console.error(`Error in getOrCreateCategory for ${name}:`, e.message);
        throw e;
    }
}

async function uploadProduct(productData) {
    try {
        const res = await axios.post(`${WOO_URL}/wp-json/wc/v3/products`, productData, {
            headers: { 'Authorization': authHeader }
        });
        console.log(` Successfully uploaded product: "${res.data.name}" (ID: ${res.data.id})`);
        return res.data.id;
    } catch (e) {
        if (e.response && e.response.data && e.response.data.code === 'woocommerce_product_image_upload_error') {
            console.warn(` Image upload blocked by host for "${productData.name}". Retrying without images...`);
            const fallbackData = { ...productData };
            delete fallbackData.images;
            try {
                const res = await axios.post(`${WOO_URL}/wp-json/wc/v3/products`, fallbackData, {
                    headers: { 'Authorization': authHeader }
                });
                console.log(` Successfully uploaded product (WITHOUT images): "${res.data.name}" (ID: ${res.data.id})`);
                return res.data.id;
            } catch (fallbackError) {
                console.error(`❌ Failed to upload product "${productData.name}" on fallback:`, fallbackError.response ? fallbackError.response.data : fallbackError.message);
            }
        } else {
            console.error(`❌ Failed to upload product "${productData.name}":`, e.response ? e.response.data : e.message);
        }
    }
}

async function main() {
    try {
        console.log('🐝 Starting Swarm WooCommerce Product Generator...');

        // 1. Resolve Categories
        const categories = {
            'gadgets': { id: await getOrCreateCategory('Гаджеты', 'gadgets'), label: 'gadgets', name: 'Гаджеты' },
            'activewear': { id: await getOrCreateCategory('Activewear', 'activewear'), label: 'activewear', name: 'Activewear' },
            'casual': { id: await getOrCreateCategory('Casual', 'casual'), label: 'casual', name: 'Casual' },
            'evening-dresses': { id: await getOrCreateCategory('Evening Dresses', 'evening-dresses'), label: 'evening-dresses', name: 'Evening Dresses' },
            'work-and-office': { id: await getOrCreateCategory('Work & Office', 'work-and-office'), label: 'work-and-office', name: 'Work & Office' }
        };

        // 2. Loop and generate 5 products per category
        for (const [key, catInfo] of Object.entries(categories)) {
            console.log(`\n🤖 Requesting AI to generate 5 products for category: "${catInfo.name}"...`);
            
            const prompt = `Генерируй ровно 5 уникальных товаров для интернет-магазина в категорию "${catInfo.name}".
Верни результат СТРОГО в формате JSON с ключом "products", который содержит массив из 5 объектов.
Каждый объект должен содержать следующие поля:
- "name": Название товара на русском языке (креативное, премиальное, привлекательное)
- "regular_price": Реалистичная цена в рублях в виде строки (например, "4990", "12500")
- "description": Красивое, богатое HTML-описание товара (содержит преимущества, материалы, спинный текст, списки <ul>/<li>)
- "short_description": Краткое описание товара (1-2 предложения)
- "sku": Уникальный артикул на английском (например, "cyber-watch-s9")

Формат JSON:
{
  "products": [
     { "name": "...", "regular_price": "...", "description": "...", "short_description": "...", "sku": "..." }
  ]
}`;

            const aiResponse = await askAI(prompt);
            if (!aiResponse || !aiResponse.products || !Array.isArray(aiResponse.products)) {
                console.error(`Invalid response structure for category ${catInfo.name}`);
                continue;
            }

            console.log(`AI generated ${aiResponse.products.length} products. Uploading to WooCommerce...`);
            
            for (let i = 0; i < aiResponse.products.length; i++) {
                const rawProduct = aiResponse.products[i];
                
                // Select image from pool based on category
                const imgPool = IMAGES_POOL[catInfo.label] || IMAGES_POOL['casual'];
                const imageUrl = imgPool[i % imgPool.length];

                const productData = {
                    name: rawProduct.name,
                    type: 'simple',
                    regular_price: rawProduct.regular_price,
                    description: rawProduct.description,
                    short_description: rawProduct.short_description,
                    sku: `${rawProduct.sku}-${Date.now().toString().slice(-4)}`, // Ensure unique SKU
                    categories: [
                        { id: catInfo.id }
                    ],
                    images: [
                        { src: imageUrl }
                    ]
                };

                await uploadProduct(productData);
            }
        }

        console.log('\n🐝 Swarm product creation task completed successfully!');
    } catch (e) {
        console.error('Fatal execution error:', e.message);
    }
}

main();
