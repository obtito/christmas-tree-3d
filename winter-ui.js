'use strict';

// Line icons use a common 24-unit grid so they remain crisp on small touch screens.
const symbols = {
    chevron: 'M6 9L12 15 18 9',
    right: 'M4 12H20M14 6L20 12 14 18',
    left: 'M20 12H4M10 6L4 12 10 18',
    close: 'M5 5L19 19M5 19L19 5',
    expand: 'M3 9V4Q3 3 4 3H9M15 3H20Q21 3 21 4V9M21 15V20Q21 21 20 21H15M9 21H4Q3 21 3 20V15',
    contract: 'M3 9H9V3M15 3V9H21M21 15H15V21M9 21V15H3',
    upload: 'M21 13V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3H13M3 17L8 12Q9 11 10 12L14 16L16 14Q17 13 18 14L21 17M8 7a1.15 1.15 0 1 0 .01 0M19 2V10M15 6H23',
    letter: 'M3.5 4.8H20.5Q22 4.8 22 6.3V17.7Q22 19.2 20.5 19.2H3.5Q2 19.2 2 17.7V6.3Q2 4.8 3.5 4.8ZM2.5 6L10.8 12.4Q12 13.3 13.2 12.4L21.5 6M3 18L9 12M21 18L15 12',
    replay: 'M3 10A9 9 0 1 1 5.3 18M3 4V10H9',
    skip: 'M5 5L15 12 5 19ZM18.5 5V19',
    tree: 'M12 2L6.4 9H9L4.3 14.8H7.5L3.8 19H20.2L16.5 14.8H19.7L15 9H17.6ZM12 19V22',
    spark: 'M9 4Q10 12 16.5 13Q10 14 9 22Q8 14 1.5 13Q8 12 9 4ZM18 1Q18.4 5.5 22.4 6Q18.4 6.5 18 11Q17.6 6.5 13.6 6Q17.6 5.5 18 1ZM19 16V20M17 18H21',
    camera: 'M3.5 7H7L8.7 4H15.3L17 7H20.5Q22 7 22 8.5V18.5Q22 20 20.5 20H3.5Q2 20 2 18.5V8.5Q2 7 3.5 7ZM16 13A4 4 0 1 0 8 13A4 4 0 1 0 16 13Z',
    gallery: 'M8 3H20Q21 3 21 4V16Q21 17 20 17H8Q7 17 7 16V4Q7 3 8 3ZM7 14L11.5 10 15 13 17 11 21 14M16.5 7a1 1 0 1 0 .01 0M3 7V19Q3 21 5 21H17',
    hand: 'M8 12V4.8a1.55 1.55 0 0 1 3.1 0V11V3a1.55 1.55 0 1 1 3.1 0V11V4.7a1.52 1.52 0 0 1 3.04 0V12V8a1.52 1.52 0 0 1 3.04 0V15C20.28 24 10 24 7 19L2.8 12.8C1.3 10.6 3.9 9.2 5.3 10.7L8 13.5Z'
};
function drawSymbol(element, name) {
    const icon = element.querySelector('canvas') || document.createElement('canvas');
    icon.width = icon.height = 72;
    icon.className = 'icon';
    icon.setAttribute('aria-hidden', 'true');
    const ctx = icon.getContext('2d');
    ctx.scale(3, 3);
    ctx.lineWidth = 1.65;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#fff3ec';
    ctx.stroke(new Path2D(symbols[name]));
    element.prepend(icon);
}
document.querySelectorAll('[data-icon]').forEach(el => drawSymbol(el, el.dataset.icon));

const controls = document.getElementById('controls');
const gestureToggle = document.getElementById('gesture-toggle');
const fullscreen = document.getElementById('fullscreen');
const letter = document.getElementById('letter');
const letterButton = document.getElementById('read-letter');

function setGesturePanel(open) {
    if (open) setMusicPanelOpen(false);
    controls.hidden = !open;
    gestureToggle.setAttribute('aria-expanded', String(open));
}
gestureToggle.addEventListener('click', () => setGesturePanel(controls.hidden));
document.getElementById('close-gestures').addEventListener('click', () => setGesturePanel(false));
document.addEventListener('pointerdown', event => {
    if (!event.target.closest('#controls, #gesture-toggle')) setGesturePanel(false);
    if (!event.target.closest('#music-source-panel, #music-control')) setMusicPanelOpen(false);
});
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', async () => {
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
    } catch {
        updateStatus('当前浏览器无法切换全屏');
    }
});
document.addEventListener('fullscreenchange', () => {
    const full = Boolean(document.fullscreenElement);
    fullscreen.title = full ? '退出全屏' : '全屏欣赏';
    fullscreen.setAttribute('aria-label', fullscreen.title);
    drawSymbol(fullscreen, full ? 'contract' : 'expand');
});

const pages = [
    {
        title: '树顶的星星去哪了？',
        body: '平安夜，树顶最亮的那颗星星不见了。\n\n我拜托柯南查了查。他擦了擦眼镜，指向湖面。雪地里只有一串脚印，走了八步，又转了一个圈。',
        art: 'detective'
    },
    {
        title: '一、二、三、四……',
        body: '脚印的尽头，四束粉色的光亮了起来。\n\n我一听就认出了那段前奏。是你喜欢的 BLACKPINK。等我数到第五拍，连飘下来的雪花都在跟着跳。',
        art: 'concert'
    },
    {
        title: '原来，星星去看你跳舞了。',
        body: '所以今晚，我把整片星空都请来了。\n\n愿你总有喜欢的歌，想跳就跳的兴致，还有一群会为你大声鼓掌的朋友。\n\n圣诞快乐，今晚的主角！\n等星星回到树顶，记得点它一下。',
        art: 'dance'
    }
];
let pageIndex = 0;
const previousPage = document.getElementById('letter-prev');
const nextPage = document.getElementById('letter-next');
function turnPage(index) {
    pageIndex = index;
    const page = pages[index];
    letter.dataset.art = page.art;
    document.getElementById('letter-title').textContent = page.title;
    document.getElementById('letter-body').textContent = page.body;
    document.getElementById('letter-page-no').textContent = (index + 1) + '  /  ' + pages.length;
    previousPage.disabled = index === 0;
    document.getElementById('next-label').textContent = index === pages.length - 1 ? '看星光起舞' : '下一页';
}
function turnForward() {
    if (pageIndex + 1 < pages.length) return turnPage(pageIndex + 1);
    letter.close();
    beginOpening();
}
letterButton.addEventListener('click', () => {
    turnPage(0);
    letter.showModal();
});
letter.addEventListener('click', event => {
    if (event.target === letter) letter.close();
});
letter.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' && pageIndex) turnPage(pageIndex - 1);
    if (event.key === 'ArrowRight') turnForward();
});
document.getElementById('close-letter').addEventListener('click', () => letter.close());
previousPage.addEventListener('click', () => turnPage(pageIndex - 1));
nextPage.addEventListener('click', turnForward);
