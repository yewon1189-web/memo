import './style.css';

// --- Constants & Config ---
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000; 
const FADE_START_MS = 1 * 24 * 60 * 60 * 1000; 

// --- State ---
let memos = [];
let forgottenMemos = [];
let isGathered = false;
let gatheredOrder = []; // Array of IDs to track z-index stacking when gathered
let simulatedTimeOffset = 0;
let lastAnimationFrameTime = 0;

// --- DOM Elements ---
const canvas = document.getElementById('memo-canvas');
const input = document.getElementById('memo-input');
const btnAdd = document.getElementById('btn-add-memo');
const btnGather = document.getElementById('btn-gather');
const btnForgotten = document.getElementById('btn-forgotten');
const forgottenCountSpan = document.getElementById('forgotten-count');
const modal = document.getElementById('forgotten-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const forgottenList = document.getElementById('forgotten-list');
const timeTravelSlider = document.getElementById('time-travel');
const timeDisplay = document.getElementById('time-display');
const gatherHint = document.getElementById('gather-hint');

// --- Functions ---

function getCurrentTime() {
    return Date.now() + simulatedTimeOffset;
}

function getRandomTransform() {
    const padding = 50;
    const maxX = window.innerWidth - 300 - padding; 
    const maxY = window.innerHeight - 200 - padding;
    
    const x = Math.max(padding, Math.random() * maxX);
    const y = Math.max(padding, Math.random() * maxY);
    
    const rotation = (Math.random() - 0.5) * 30;
    
    return { x, y, rotation };
}

function addMemo() {
    const text = input.value.trim();
    if (!text) return;
    
    const { x, y, rotation } = getRandomTransform();
    
    const newMemo = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        text: text,
        createdAt: getCurrentTime(),
        x: x,
        y: y,
        rotation: rotation,
        zIndex: memos.length + 1,
        isForgotten: false
    };
    
    memos.push(newMemo);
    input.value = '';
    
    // If we are currently gathered, push new memo to top of stack
    if (isGathered) {
        gatheredOrder.push(newMemo.id);
    }
    
    renderMemos();
}

function renderMemos() {
    const existingCards = document.querySelectorAll('.memo-card');
    existingCards.forEach(card => {
        const id = card.dataset.id;
        if (!memos.find(m => m.id === id)) {
            card.remove();
        }
    });

    memos.forEach(memo => {
        let card = document.querySelector(`.memo-card[data-id="${memo.id}"]`);
        
        if (!card) {
            card = document.createElement('div');
            card.className = 'memo-card';
            card.dataset.id = memo.id;
            
            const content = document.createElement('div');
            content.className = 'memo-content';
            content.textContent = memo.text;
            card.appendChild(content);
            
            canvas.appendChild(card);
        }
        
        if (isGathered) {
            const centerX = window.innerWidth / 2 - 130; 
            const centerY = window.innerHeight / 2 - 60; 
            
            // To make them look like a stack, slight random offsets based on ID string
            const pseudoRandom = parseInt(memo.id.substring(memo.id.length-3), 36);
            const offsetX = ((pseudoRandom % 40) - 20);
            const offsetY = (((pseudoRandom * 7) % 40) - 20);
            const gatherRotation = ((pseudoRandom % 20) - 10);
            
            card.style.left = `${centerX + offsetX}px`;
            card.style.top = `${centerY + offsetY}px`;
            card.style.transform = `rotate(${gatherRotation}deg)`;
            card.classList.add('gathered');
            
            // Set z-index based on gatheredOrder array position
            const zIdx = gatheredOrder.indexOf(memo.id);
            card.style.zIndex = 200 + zIdx;
        } else {
            card.style.left = `${memo.x}px`;
            card.style.top = `${memo.y}px`;
            card.style.transform = `rotate(${memo.rotation}deg)`;
            card.classList.remove('gathered');
            card.style.zIndex = memo.zIndex;
        }
    });
    
    updateVisualStates();
}

function updateVisualStates() {
    const currentTime = getCurrentTime();
    
    memos.forEach(memo => {
        const ageMs = currentTime - memo.createdAt;
        const card = document.querySelector(`.memo-card[data-id="${memo.id}"]`);
        if (!card) return;

        if (ageMs < FADE_START_MS) {
            card.style.opacity = 1;
            card.style.color = 'var(--text-primary)';
            card.classList.remove('crumpled');
        } else if (ageMs < SEVEN_DAYS_MS) {
            const fadeProgress = (ageMs - FADE_START_MS) / (SEVEN_DAYS_MS - FADE_START_MS);
            const opacity = 1 - (fadeProgress * 0.9);
            card.style.opacity = opacity;
            card.style.color = `rgba(61, 59, 56, ${1 - fadeProgress * 0.5})`;
            
            if (fadeProgress > 0.3) {
                card.classList.add('crumpled');
            } else {
                card.classList.remove('crumpled');
            }
        }
        
        if (ageMs >= SEVEN_DAYS_MS) {
            forgetMemo(memo.id);
        }
    });
}

function forgetMemo(id) {
    const index = memos.findIndex(m => m.id === id);
    if (index > -1) {
        const memo = memos.splice(index, 1)[0];
        memo.isForgotten = true;
        forgottenMemos.push(memo);
        
        // Remove from gatheredOrder if it exists
        const gIdx = gatheredOrder.indexOf(id);
        if (gIdx > -1) gatheredOrder.splice(gIdx, 1);
        
        renderMemos();
        updateForgottenUI();
    }
}

function updateForgottenUI() {
    forgottenCountSpan.textContent = forgottenMemos.length;
    
    const sorted = [...forgottenMemos].sort((a, b) => a.createdAt - b.createdAt);
    
    forgottenList.innerHTML = '';
    
    if (sorted.length === 0) {
        forgottenList.innerHTML = '<div class="empty-state">아직 완전히 잊혀진 기억이 없습니다.</div>';
        return;
    }
    
    sorted.forEach(memo => {
        const item = document.createElement('div');
        item.className = 'forgotten-item';
        
        const dateStr = new Date(memo.createdAt).toLocaleDateString('ko-KR', {
            year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });
        
        item.innerHTML = `
            <div class="forgotten-date">${dateStr}에 남김</div>
            <div class="forgotten-text">${memo.text}</div>
        `;
        forgottenList.appendChild(item);
    });
}

function tick(timestamp) {
    if (timestamp - lastAnimationFrameTime > 100) {
        updateVisualStates();
        lastAnimationFrameTime = timestamp;
    }
    requestAnimationFrame(tick);
}

// --- Event Listeners ---
btnAdd.addEventListener('click', addMemo);
input.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        addMemo();
    }
});

btnGather.addEventListener('click', () => {
    isGathered = !isGathered;
    if (isGathered) {
        // Randomize stack order when gathering
        gatheredOrder = memos.map(m => m.id).sort(() => Math.random() - 0.5);
        btnGather.textContent = '흩뿌리기';
        btnGather.classList.add('primary-btn');
        gatherHint.classList.remove('hidden');
    } else {
        btnGather.textContent = '모아보기';
        btnGather.classList.remove('primary-btn');
        gatherHint.classList.add('hidden');
    }
    renderMemos();
});

// Flip card logic when gathered
canvas.addEventListener('click', (e) => {
    if (!isGathered) return;
    const card = e.target.closest('.memo-card');
    if (card) {
        const id = card.dataset.id;
        const idx = gatheredOrder.indexOf(id);
        if (idx > -1) {
            // Move this card to the bottom of the stack (index 0)
            gatheredOrder.splice(idx, 1);
            gatheredOrder.unshift(id);
            renderMemos();
        }
    }
});

btnForgotten.addEventListener('click', () => {
    modal.classList.remove('hidden');
});

btnCloseModal.addEventListener('click', () => {
    modal.classList.add('hidden');
});

modal.addEventListener('click', (e) => {
    if (e.target === modal) {
        modal.classList.add('hidden');
    }
});

window.addEventListener('resize', () => {
    if (!isGathered) {
        memos.forEach(memo => {
            const maxX = window.innerWidth - 300;
            const maxY = window.innerHeight - 200;
            if (memo.x > maxX) memo.x = Math.max(50, maxX);
            if (memo.y > maxY) memo.y = Math.max(50, maxY);
        });
        renderMemos();
    }
});

timeTravelSlider.addEventListener('input', (e) => {
    const value = parseInt(e.target.value); 
    simulatedTimeOffset = (value / 100) * SEVEN_DAYS_MS;
    
    if (value === 0) {
        timeDisplay.textContent = "현재";
    } else {
        const days = (simulatedTimeOffset / (24 * 60 * 60 * 1000)).toFixed(1);
        timeDisplay.textContent = `+${days}일`;
    }
    
    updateVisualStates();
});

// Init
requestAnimationFrame(tick);
