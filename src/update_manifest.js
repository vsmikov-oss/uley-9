const fs = require('fs');
const path = require('path');

const skillsFile = path.join(__dirname, '..', 'public', 'skills.txt');
const manifestFile = path.join(__dirname, '..', 'data', 'agents_manifest.json');

if (fs.existsSync(skillsFile)) {
    const skills = fs.readFileSync(skillsFile, 'utf8').split('\n').map(s => s.trim()).filter(s => s);
    let manifest = {
        "bee-queen": [],
        "bee-coder": [],
        "bee-analyst": [],
        "deepseek-search": []
    };
    
    manifest['bee-queen'] = skills;
    fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 4));
    console.log(`Bee-Queen updated with ${skills.length} skills.`);
} else {
    console.error('Skills file not found');
}
