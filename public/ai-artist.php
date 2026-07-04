<?php
// ==========================================
// ULEY AI ARTIST - STANDALONE PHP GENERATOR
// ==========================================

$history_file = 'history.json';

// Initialize history file if it doesn't exist
if (!file_exists($history_file)) {
    file_put_contents($history_file, json_encode([]));
}

// Handle AJAX requests
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    $action = $input['action'] ?? '';

    if ($action === 'generate') {
        $prompt = trim($input['prompt'] ?? '');
        if (empty($prompt)) {
            echo json_encode(['error' => 'Prompt is empty']);
            exit;
        }

        // Generate image using free Pollinations API
        $safePrompt = urlencode($prompt);
        // Using a random seed to ensure unique images for identical prompts
        $seed = rand(10000, 99999);
        $imageUrl = "https://image.pollinations.ai/prompt/{$safePrompt}?width=1024&height=1024&nologo=true&seed={$seed}";
        
        $history = json_decode(file_get_contents($history_file), true);
        
        $newItem = [
            'id' => uniqid('img_'),
            'prompt' => $prompt,
            'url' => $imageUrl,
            'timestamp' => time()
        ];
        
        // Add to beginning of array
        array_unshift($history, $newItem);
        
        // Save
        file_put_contents($history_file, json_encode($history, JSON_PRETTY_PRINT));
        
        echo json_encode(['success' => true, 'item' => $newItem]);
        exit;
    }

    if ($action === 'delete') {
        $id = $input['id'] ?? '';
        $history = json_decode(file_get_contents($history_file), true);
        
        $history = array_values(array_filter($history, function($item) use ($id) {
            return $item['id'] !== $id;
        }));
        
        file_put_contents($history_file, json_encode($history, JSON_PRETTY_PRINT));
        echo json_encode(['success' => true]);
        exit;
    }

    if ($action === 'clear') {
        file_put_contents($history_file, json_encode([]));
        echo json_encode(['success' => true]);
        exit;
    }
}

// Read history for initial render
$history = json_decode(file_get_contents($history_file), true);
?>
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Artist | ULEY Swarm</title>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;700;900&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" />
    <style>
        :root {
            --bg: #05070a;
            --card-bg: rgba(13, 17, 23, 0.8);
            --cyan: #00f2ff;
            --magenta: #ff00c8;
            --border: rgba(0, 242, 255, 0.2);
            --text: #e2e8f0;
        }

        * { margin: 0; padding: 0; box-sizing: border-box; }

        body {
            background-color: var(--bg);
            color: var(--text);
            font-family: 'Outfit', sans-serif;
            min-height: 100vh;
            background-image: radial-gradient(circle at 50% 0%, rgba(0, 242, 255, 0.05) 0%, transparent 50%);
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 40px 20px;
        }

        .header { text-align: center; margin-bottom: 40px; }
        .header h1 {
            font-size: 2.5rem;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 5px;
            background: linear-gradient(90deg, var(--cyan), var(--magenta));
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            filter: drop-shadow(0 0 10px rgba(0, 242, 255, 0.3));
        }
        .header p { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: rgba(255,255,255,0.4); margin-top: 10px; }

        .container { width: 100%; max-width: 1000px; }

        .input-box {
            background: var(--card-bg);
            border: 1px solid var(--border);
            border-radius: 8px;
            padding: 20px;
            display: flex;
            gap: 15px;
            margin-bottom: 30px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
            position: sticky;
            top: 20px;
            z-index: 100;
            backdrop-filter: blur(10px);
        }

        textarea {
            flex: 1;
            background: rgba(255,255,255,0.05);
            border: 1px solid rgba(255,255,255,0.1);
            color: white;
            padding: 15px;
            border-radius: 4px;
            font-family: 'Outfit', sans-serif;
            font-size: 16px;
            resize: none;
            outline: none;
            min-height: 60px;
            transition: border-color 0.3s;
        }

        textarea:focus { border-color: var(--cyan); }

        .btn {
            background: linear-gradient(45deg, #00f2ff, #0066ff);
            color: white;
            border: none;
            padding: 0 30px;
            border-radius: 4px;
            font-weight: 700;
            font-family: 'JetBrains Mono', monospace;
            cursor: pointer;
            text-transform: uppercase;
            letter-spacing: 1px;
            transition: all 0.3s;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .btn:hover { transform: translateY(-2px); box-shadow: 0 5px 15px rgba(0, 242, 255, 0.3); }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: none; }
        
        .btn-danger { background: rgba(255, 0, 0, 0.2); border: 1px solid rgba(255, 0, 0, 0.5); color: #ff4757; }
        .btn-danger:hover { background: rgba(255, 0, 0, 0.3); box-shadow: 0 5px 15px rgba(255, 0, 0, 0.2); }

        .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 10px; }
        .toolbar h2 { font-size: 16px; font-weight: 400; color: rgba(255,255,255,0.6); }

        .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; }

        .img-card {
            background: var(--card-bg);
            border: 1px solid rgba(255,255,255,0.05);
            border-radius: 8px;
            overflow: hidden;
            transition: all 0.3s;
            display: flex;
            flex-direction: column;
        }

        .img-card:hover { border-color: var(--cyan); box-shadow: 0 10px 20px rgba(0,0,0,0.5); transform: translateY(-3px); }

        .img-wrapper { width: 100%; padding-top: 100%; position: relative; background: #111; }
        .img-wrapper img {
            position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover;
            transition: transform 0.5s;
        }
        .img-card:hover .img-wrapper img { transform: scale(1.05); }

        .img-info { padding: 15px; display: flex; flex-direction: column; flex: 1; }
        .prompt-text { font-size: 14px; color: #ccc; margin-bottom: 15px; line-height: 1.4; flex: 1; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }

        .actions { display: flex; gap: 10px; }
        .action-btn {
            background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
            color: white; padding: 8px 15px; border-radius: 4px; cursor: pointer;
            font-size: 12px; display: flex; align-items: center; justify-content: center; gap: 5px; flex: 1;
            transition: all 0.2s;
        }
        .action-btn:hover { background: rgba(255,255,255,0.1); }
        .action-btn.del:hover { background: rgba(255,0,0,0.2); color: #ff4757; border-color: #ff4757; }

        .loader {
            display: none;
            width: 20px; height: 20px;
            border: 3px solid rgba(255,255,255,0.3);
            border-radius: 50%;
            border-top-color: #fff;
            animation: spin 1s ease-in-out infinite;
        }

        @keyframes spin { to { transform: rotate(360deg); } }

        /* Toast */
        #toast {
            position: fixed; bottom: 20px; right: 20px; background: var(--green); color: #000;
            padding: 12px 24px; border-radius: 4px; font-weight: 700; transform: translateY(100px);
            opacity: 0; transition: all 0.3s; z-index: 1000; box-shadow: 0 5px 15px rgba(46, 204, 113, 0.4);
        }
        #toast.show { transform: translateY(0); opacity: 1; }
        
        .loading-card {
            background: var(--card-bg); border: 1px solid var(--cyan); border-radius: 8px;
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            min-height: 300px; padding: 20px; text-align: center;
            box-shadow: 0 0 20px rgba(0, 242, 255, 0.2);
            animation: pulse-border 2s infinite;
        }
        @keyframes pulse-border {
            0% { box-shadow: 0 0 10px rgba(0,242,255,0.1); }
            50% { box-shadow: 0 0 30px rgba(0,242,255,0.4); }
            100% { box-shadow: 0 0 10px rgba(0,242,255,0.1); }
        }

    </style>
</head>
<body>

    <div class="header">
        <h1>AI Artist Hub</h1>
        <p>PUBLIC GALLERY & GENERATOR</p>
    </div>

    <div class="container">
        <div style="margin-bottom: 20px; padding: 16px; border-radius: 12px; background: rgba(0,0,0,0.6); border: 1px solid rgba(0,242,255,0.15); color: #d1d5db;">
            <strong>Local AI Forge:</strong> Start the local server and open <a href="http://127.0.0.1:7860" target="_blank" style="color: #00f2ff;">http://127.0.0.1:7860</a> to use the full 2D/3D interface on your PC. This page remains the host-side 2D prompt generator and gallery.
        </div>
        <!-- TABS -->
        <div style="display: flex; gap: 10px; margin-bottom: 20px;">
            <button onclick="switchTab('2d')" id="tab-2d" class="btn" style="flex: 1; justify-content: center; background: rgba(0, 242, 255, 0.2); border: 1px solid var(--cyan);">🎨 2D PROMPT GENERATOR</button>
            <button onclick="switchTab('3d')" id="tab-3d" class="btn" style="flex: 1; justify-content: center; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255,255,255,0.1); color: #ccc;">🧊 3D STL FORGE (PHOTO TO 3D)</button>
        </div>

        <!-- 2D GENERATOR -->
        <div id="section-2d" class="input-box" style="flex-direction: column;">
            <div style="display: flex; gap: 15px;">
                <textarea id="promptInput" placeholder="Опиши картинку, которую хочешь создать... (Например: Киберпанк город будущего, неоновые вывески, дождь)"></textarea>
                <button class="btn" id="generateBtn" onclick="generateImage()">
                    <span id="btnText">Generate 2D</span>
                    <div class="loader" id="btnLoader"></div>
                </button>
            </div>
        </div>

        <!-- 3D GENERATOR -->
        <div id="section-3d" class="input-box" style="display: none; flex-direction: column; gap: 15px;">
            <p style="color: var(--cyan); font-family: 'JetBrains Mono'; font-size: 14px;">Transform a photo/image into a 3D STL model for printing. (e.g. "Сделай смешную детскую фигурку с этим лицом")</p>
            <div style="display: flex; gap: 15px; align-items: stretch;">
                <div style="flex: 1; background: rgba(0,0,0,0.5); border: 1px dashed var(--magenta); border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 20px;" onclick="document.getElementById('fileUpload').click()">
                    <span id="uploadLabel" style="color: #ccc;">📁 Click to upload face/photo (JPG/PNG)</span>
                    <input type="file" id="fileUpload" style="display: none;" accept="image/*" onchange="document.getElementById('uploadLabel').innerText = '✅ File selected: ' + this.files[0].name">
                </div>
                <textarea id="prompt3d" placeholder="Промпт для 3D (Например: сделай маленькую фигурочку с детским лицом)" style="flex: 2; height: auto; min-height: 80px;"></textarea>
            </div>
            <button class="btn" id="generate3dBtn" onclick="generate3D()" style="background: linear-gradient(45deg, #ff00c8, #7000ff); justify-content: center; padding: 15px;">
                <span id="btnText3d">Generate 3D Model (.STL)</span>
                <div class="loader" id="btnLoader3d"></div>
            </button>
            <div id="output3d" style="display: none; padding: 15px; border: 1px solid var(--magenta); background: rgba(255,0,200,0.1); border-radius: 8px; text-align: center;"></div>
        </div>

        <div class="toolbar">
            <h2>Public History 🌐</h2>
            <button class="btn btn-danger" onclick="clearHistory()" style="padding: 8px 15px; font-size: 12px;">
                <span class="material-symbols-outlined" style="font-size: 16px;">delete_sweep</span> Clear All
            </button>
        </div>

        <div class="gallery" id="gallery">
            <?php foreach($history as $item): ?>
            <div class="img-card" id="card-<?= $item['id'] ?>">
                <div class="img-wrapper">
                    <img src="<?= htmlspecialchars($item['url']) ?>" alt="AI generated image" loading="lazy">
                </div>
                <div class="img-info">
                    <div class="prompt-text"><?= htmlspecialchars($item['prompt']) ?></div>
                    <div class="actions">
                        <button class="action-btn" onclick="copyPrompt('<?= htmlspecialchars(addslashes($item['prompt'])) ?>')">
                            <span class="material-symbols-outlined" style="font-size: 16px;">content_copy</span> Copy
                        </button>
                        <button class="action-btn del" onclick="deleteImage('<?= $item['id'] ?>')">
                            <span class="material-symbols-outlined" style="font-size: 16px;">delete</span>
                        </button>
                    </div>
                </div>
            </div>
            <?php endforeach; ?>
        </div>
    </div>

    <div id="toast">Copied to clipboard!</div>

    <script>
        const endpoint = window.location.href;

        function switchTab(tab) {
            const sec2d = document.getElementById('section-2d');
            const sec3d = document.getElementById('section-3d');
            const btn2d = document.getElementById('tab-2d');
            const btn3d = document.getElementById('tab-3d');
            
            if(tab === '2d') {
                sec2d.style.display = 'flex';
                sec3d.style.display = 'none';
                btn2d.style.background = 'rgba(0, 242, 255, 0.2)';
                btn2d.style.borderColor = 'var(--cyan)';
                btn2d.style.color = 'white';
                btn3d.style.background = 'rgba(255, 255, 255, 0.05)';
                btn3d.style.borderColor = 'rgba(255,255,255,0.1)';
                btn3d.style.color = '#ccc';
            } else {
                sec3d.style.display = 'flex';
                sec2d.style.display = 'none';
                btn3d.style.background = 'rgba(255, 0, 200, 0.2)';
                btn3d.style.borderColor = 'var(--magenta)';
                btn3d.style.color = 'white';
                btn2d.style.background = 'rgba(255, 255, 255, 0.05)';
                btn2d.style.borderColor = 'rgba(255,255,255,0.1)';
                btn2d.style.color = '#ccc';
            }
        }

        async function generate3D() {
            const btn = document.getElementById('generate3dBtn');
            const btnText = document.getElementById('btnText3d');
            const loader = document.getElementById('btnLoader3d');
            const output = document.getElementById('output3d');
            
            btn.disabled = true;
            btnText.style.display = 'none';
            loader.style.display = 'block';
            output.style.display = 'none';
            
            // Simulate processing time
            setTimeout(() => {
                btn.disabled = false;
                btnText.style.display = 'block';
                loader.style.display = 'none';
                output.style.display = 'block';
                output.innerHTML = "<h3>⚠️ Local 3D Conversion Available</h3><p style='font-size: 14px; margin-top: 10px; color: #ccc;'>The local AI Forge on <a href=\"http://127.0.0.1:7860\" target=\"_blank\" style=\"color: #00f2ff;\">http://127.0.0.1:7860</a> can generate 2D artwork and convert images into printable STL models now.<br><br>If you want cloud-native 3D services, an API key for Tripo3D or Meshy.ai will unlock advanced model generation.</p>";
            }, 2500);
        }

        function showToast(msg) {
            const toast = document.getElementById('toast');
            toast.textContent = msg;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 3000);
        }

        async function copyPrompt(text) {
            try {
                await navigator.clipboard.writeText(text);
                showToast('Prompt copied!');
            } catch(e) {
                console.error(e);
            }
        }

        async function generateImage() {
            const prompt = document.getElementById('promptInput').value.trim();
            if(!prompt) return;

            const btn = document.getElementById('generateBtn');
            const btnText = document.getElementById('btnText');
            const loader = document.getElementById('btnLoader');
            const gallery = document.getElementById('gallery');

            // Set loading state
            btn.disabled = true;
            btnText.style.display = 'none';
            loader.style.display = 'block';

            // Add a placeholder loading card
            const loadingId = 'loading-' + Date.now();
            const loadingHtml = `
                <div class="loading-card" id="${loadingId}">
                    <div class="loader" style="display:block; width:40px; height:40px; border-width:4px; border-top-color:var(--cyan); border-color:rgba(0,242,255,0.2); margin-bottom:20px;"></div>
                    <h3 style="color:var(--cyan); font-family:'JetBrains Mono';">GENERATING...</h3>
                    <p style="font-size:12px; color:gray; margin-top:10px;">Please wait while the AI paints.</p>
                </div>
            `;
            gallery.insertAdjacentHTML('afterbegin', loadingHtml);

            try {
                const res = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'generate', prompt })
                });
                const data = await res.json();
                
                document.getElementById(loadingId).remove();

                if(data.success) {
                    const item = data.item;
                    // Because Pollinations URL directly generates an image on load, we append it directly.
                    const safePrompt = item.prompt.replace(/'/g, "\\'").replace(/"/g, '&quot;');
                    const cardHtml = `
                        <div class="img-card" id="card-${item.id}">
                            <div class="img-wrapper">
                                <img src="${item.url}" alt="AI image">
                            </div>
                            <div class="img-info">
                                <div class="prompt-text">${item.prompt}</div>
                                <div class="actions">
                                    <button class="action-btn" onclick="copyPrompt('${safePrompt}')">
                                        <span class="material-symbols-outlined" style="font-size: 16px;">content_copy</span> Copy
                                    </button>
                                    <button class="action-btn del" onclick="deleteImage('${item.id}')">
                                        <span class="material-symbols-outlined" style="font-size: 16px;">delete</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    `;
                    gallery.insertAdjacentHTML('afterbegin', cardHtml);
                    document.getElementById('promptInput').value = '';
                    showToast('Image generated successfully!');
                } else {
                    alert(data.error || 'Failed to generate');
                }
            } catch(e) {
                console.error(e);
                document.getElementById(loadingId)?.remove();
                alert('Network error');
            } finally {
                btn.disabled = false;
                btnText.style.display = 'block';
                loader.style.display = 'none';
            }
        }

        async function deleteImage(id) {
            if(!confirm('Are you sure you want to delete this image?')) return;
            
            try {
                const res = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'delete', id })
                });
                const data = await res.json();
                if(data.success) {
                    document.getElementById('card-' + id).remove();
                    showToast('Image deleted');
                }
            } catch(e) {
                console.error(e);
            }
        }

        async function clearHistory() {
            if(!confirm('DANGER: This will delete ALL images for everyone. Proceed?')) return;

            try {
                const res = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'clear' })
                });
                const data = await res.json();
                if(data.success) {
                    document.getElementById('gallery').innerHTML = '';
                    showToast('History cleared');
                }
            } catch(e) {
                console.error(e);
            }
        }
    </script>
</body>
</html>
