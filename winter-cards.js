// The prints in the letter double as the three porcelain-miniature photos on the tree.
async function createWinterCardArt() {
    async function loadPrint(src) {
        const image = new Image();
        image.src = THREE.DefaultLoadingManager.resolveURL(src);
        await image.decode();
        return image;
    }
    const [dance, keepsakes] = await Promise.all([
        loadPrint('winter-art/dance.webp'), loadPrint('winter-art/keepsakes.webp')
    ]);
    function print(image, x, width) {
        const canvas = document.createElement('canvas');
        canvas.width = 720;
        canvas.height = 900;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        const height = Math.min(image.height, width * 1.25);
        ctx.drawImage(image, x, (image.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
        return canvas;
    }
    const half = keepsakes.width / 2;
    return [print(dance, 0, dance.width), print(keepsakes, half + 1, half - 1), print(keepsakes, 0, half - 1)];
}
