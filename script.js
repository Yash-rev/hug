const CONFIG = {
    playerSpeed: 0.2,
    spawnRate: 1000,
    gravityBase: 2.5, 
    trailFrequency: 3,
    assets: {
        player: 'giphy.gif', 
        hugItem: 'https://cdn-icons-png.flaticon.com/512/2589/2589175.png',
        badItem: 'bomb.png',
        victoryGif: 'victory.gif',
        catchSound: 'catch.mp3',
        errorSound: 'error.mp3',
        bgm: 'bgm.mp3',
        victoryMusic: '8-bit_RPG_Music_Victory_Theme_128k.mp3'
    }
};

// Initialize Audio
const catchAudio = new Audio(CONFIG.assets.catchSound);
catchAudio.volume = 0.4;
const errorAudio = new Audio(CONFIG.assets.errorSound);
errorAudio.volume = 0.4;
const bgmAudio = new Audio(CONFIG.assets.bgm);
const victoryMusic = new Audio(CONFIG.assets.victoryMusic);

bgmAudio.loop = true;
bgmAudio.volume = 0.5;
victoryMusic.volume = 0.6;

const playerEl = document.createElement('img');
playerEl.id = 'player-sprite';
playerEl.src = CONFIG.assets.player;
playerEl.style.display = 'none'; // Hidden until start
document.body.appendChild(playerEl);

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const images = {};

let state = {
    score: 0,
    warmth: 0,
    items: [],
    trails: [],
    playerX: 0,
    targetX: 0,
    isLoaded: false,
    gameStarted: false,
    gameOver: false,
    frameCount: 0
};

async function preload() {
    const loadImg = (src) => new Promise(res => {
        const img = new Image();
        img.src = src;
        img.onload = () => res(img);
        img.onerror = () => res(null);
    });
    
    images.player = await loadImg(CONFIG.assets.player);
    images.hugItem = await loadImg(CONFIG.assets.hugItem);
    images.badItem = await loadImg(CONFIG.assets.badItem);
    
    document.getElementById('victory-gif').src = CONFIG.assets.victoryGif;
    state.isLoaded = true;
    document.getElementById('loader').classList.add('hidden');
    
    document.getElementById('start-btn').addEventListener('click', startGame);
}

function startGame() {
    document.getElementById('start-screen').classList.add('hidden');
    playerEl.style.display = 'block';
    state.gameStarted = true;
    bgmAudio.play();
    init();
}

function init() {
    resize();
    state.playerX = canvas.width / 2;
    state.targetX = state.playerX;
    
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', e => state.targetX = e.clientX);
    window.addEventListener('touchmove', e => {
        e.preventDefault();
        state.targetX = e.touches[0].clientX;
    }, { passive: false });
    
    spawnLoop();
    gameLoop();
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

class TrailParticle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 6 + 2;
        this.opacity = 0.8;
        this.color = color;
    }
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${this.color}, ${this.opacity})`;
        ctx.fill();
    }
    update() {
        this.opacity -= 0.02;
        this.size *= 0.95;
    }
}

function spawnLoop() {
    if (state.gameOver || !state.gameStarted) return;
    const isBad = Math.random() < 0.25;
    state.items.push({
        x: Math.random() * (canvas.width - 50),
        y: -60,
        size: 50,
        type: isBad ? 'bad' : 'good',
        speed: CONFIG.gravityBase + (Math.random() * 2),
        trailColor: isBad ? '100, 200, 255' : '255, 100, 150'
    });
    setTimeout(spawnLoop, CONFIG.spawnRate);
}

function gameLoop() {
    if (state.gameOver) return;
    state.frameCount++;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let dx = state.targetX - (state.playerX + 50);
    state.playerX += dx * CONFIG.playerSpeed;

    if (playerEl) {
        playerEl.style.transform = `translate3d(${state.playerX}px, 0, 0)`;
    }
    

    for (let i = state.trails.length - 1; i >= 0; i--) {
        state.trails[i].update();
        state.trails[i].draw();
        if (state.trails[i].opacity <= 0) state.trails.splice(i, 1);
    }

    for (let i = state.items.length - 1; i >= 0; i--) {
        let it = state.items[i];
        it.y += it.speed;

        if (state.frameCount % CONFIG.trailFrequency === 0) {
            state.trails.push(new TrailParticle(it.x + it.size/2, it.y + it.size/2, it.trailColor));
        }

        const img = it.type === 'good' ? images.hugItem : images.badItem;
        if (img) ctx.drawImage(img, it.x, it.y, it.size, it.size);

        if (it.y + it.size > canvas.height - 110 && 
            it.x + it.size > state.playerX && 
            it.x < state.playerX + 100) {
            
            if (it.type === 'good') {
                state.score += 10;
                state.warmth = Math.min(100, state.warmth + 10);
                catchAudio.currentTime = 0;
                catchAudio.play().catch(e => {});
            } else {
                errorAudio.currentTime = 0;
                errorAudio.play().catch(e => {});
                state.warmth = Math.max(0, state.warmth - 15);
            }
            state.items.splice(i, 1);
            updateUI();
        } else if (it.y > canvas.height) {
            state.items.splice(i, 1);
        }
    }

    if (state.warmth >= 100) {
        triggerWin();
    } else {
        requestAnimationFrame(gameLoop);
    }
}

function updateUI() {
    document.getElementById('score-val').innerText = state.score.toString().padStart(4, '0');
    document.getElementById('warmth-fill').style.width = state.warmth + '%';
}

class Confetti {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height - canvas.height;
        this.size = Math.random() * 8 + 4;
        this.speed = Math.random() * 3 + 2;
        this.angle = Math.random() * 360;
        this.spin = Math.random() * 5 - 2.5;
        const colors = ['#ff2d55', '#7042f8', '#00f3ff', '#ff00ff', '#39ff14'];
        this.color = colors[Math.floor(Math.random() * colors.length)];
    }
    update() {
        this.y += this.speed;
        this.angle += this.spin;
        if (this.y > canvas.height) this.y = -20;
    }
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle * Math.PI / 180);
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
    }
}

let confettiArray = [];

function triggerWin() {
    state.gameOver = true;
    bgmAudio.pause();
    victoryMusic.play();
    
    // Add a cute celebratory shake to the modal
    const modalContent = document.querySelector('#modal .modal-content');
    modalContent.style.animation = 'pulse 0.5s infinite';

    if (playerEl) playerEl.style.opacity = '0'; 
    document.getElementById('modal').classList.remove('hidden');
    
    // Existing confetti logic...
    for (let i = 0; i < 120; i++) { // Increased confetti count
        confettiArray.push(new Confetti());
    }
    animateVictory();
}
function animateVictory() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Darken background slightly via JS for the win state
    ctx.fillStyle = 'rgba(26, 11, 46, 0.4)'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    confettiArray.forEach(c => {
        c.update();
        c.draw();
    });
    requestAnimationFrame(animateVictory);
}

preload();