/* Walnut veneer. The U axis follows the rail, and V runs across its face. */
function createWalnutFrameMaps(THREE) {
    const width = 1024;
    const height = 128;
    const pixelCount = width * height;
    const relief = new Float32Array(pixelCount);

    function surface() {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        return { canvas, context, image: context.createImageData(width, height) };
    }

    const color = surface();
    const normal = surface();
    const roughness = surface();

    function hash(x, y) {
        let h = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495);
        h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
        h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    }

    function noise(x, y) {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix;
        const fy = y - iy;
        const tx = fx * fx * (3 - 2 * fx);
        const ty = fy * fy * (3 - 2 * fy);
        const low = hash(ix, iy);
        const high = hash(ix, iy + 1);
        const a = low + (hash(ix + 1, iy) - low) * tx;
        const b = high + (hash(ix + 1, iy + 1) - high) * tx;
        return a + (b - a) * ty;
    }

    function knot(u, v, centerU, centerV) {
        const x = (u - centerU) * 22;
        const y = (v - centerV) * 3.7;
        const radiusSquared = x * x + y * y;
        if (radiusSquared > 2.5) return 0;
        const radius = Math.sqrt(radiusSquared);
        const curl = 0.5 + 0.5 * Math.cos(radius * 20 + Math.sin(x * 3) * 0.8);
        return (curl * 0.068 + 0.21 * Math.exp(-radiusSquared * 10)) * Math.exp(-radiusSquared * 2.8);
    }

    for (let y = 0; y < height; y++) {
        const v = y / (height - 1);
        for (let x = 0; x < width; x++) {
            const u = x / (width - 1);
            const index = y * width + x;
            const p = index * 4;
            const lean = (u - 0.4) * 0.16 + (noise(u * 3.5 + 4, v * 3.2 + 7) - 0.5) * 0.18;
            const across = v + lean + (noise(u * 9 + 1, v * 13 - 3) - 0.5) * 0.026;
            const depth = 0.16 + 0.51 * (u - 0.76) ** 2;
            const annual = Math.hypot(across - 0.78, depth);
            const growth = annual * 15.5 + noise(u * 3.1 - 3, across * 8.5 + 10) * 1.27;
            const phase = growth - Math.floor(growth);
            const ringEdge = (phase - 0.78) * 8.2;
            const latewood = Math.exp(-ringEdge * ringEdge);
            const band = noise(u * 2.9 + 9, annual * 13 + 3) - 0.5;
            const wisp = noise(u * 16 + 7, across * 56 + 2) - 0.5;
            const fiber = noise(u * 38 - 3, across * 164 + 9) - 0.5;
            const fleck = noise(u * 108 + 2, across * 105 - 4);
            const pore = Math.max(0, fleck - 0.73) * 2.9 * (0.38 + 0.62 * latewood);
            const knots = knot(u, across, 0.29, 0.42) + knot(u, across, 0.87, 0.72) * 0.55;
            const stain = noise(u * 5 + 6, v * 7 + 2) - 0.5;
            const tone = Math.min(1, Math.max(0, 0.57 + band * 0.57 + stain * 0.2
                + wisp * 0.24 + fiber * 0.15 - latewood * (0.12 + band * 0.07) - pore * 0.21 - knots));

            color.image.data[p] = 48 + 124 * tone + stain * 8;
            color.image.data[p + 1] = 28 + 86 * tone + stain * 3;
            color.image.data[p + 2] = 20 + 58 * tone - stain * 4;
            color.image.data[p + 3] = 255;

            const microRoughness = Math.round(255 * (0.57 + latewood * 0.085 + pore * 0.11 + fiber * 0.14));
            const roughnessData = roughness.image.data;
            roughnessData[p] = roughnessData[p + 1] = roughnessData[p + 2] = microRoughness;
            roughnessData[p + 3] = 255;
            relief[index] = band * 0.06 + wisp * 0.12 + fiber * 0.15 - latewood * 0.09 - pore * 0.13 - knots * 0.19;
        }
    }

    for (let y = 0; y < height; y++) {
        const upper = Math.max(0, y - 1) * width;
        const lower = Math.min(height - 1, y + 1) * width;
        for (let x = 0; x < width; x++) {
            const row = y * width;
            const gx = (relief[row + Math.max(0, x - 1)] - relief[row + Math.min(width - 1, x + 1)]) * 1.45;
            const gy = (relief[lower + x] - relief[upper + x]) * 0.94;
            const unit = 1 / Math.sqrt(1 + gx * gx + gy * gy);
            const p = (row + x) * 4;
            const normalData = normal.image.data;
            normalData[p] = (1 + gx * unit) * 127.5;
            normalData[p + 1] = (1 + gy * unit) * 127.5;
            normalData[p + 2] = (1 + unit) * 127.5;
            normalData[p + 3] = 255;
        }
    }

    function texture({ canvas, context, image }, encoding) {
        context.putImageData(image, 0, 0);
        const map = new THREE.CanvasTexture(canvas);
        map.encoding = encoding;
        map.anisotropy = 4;
        return map;
    }

    return {
        color: texture(color, THREE.sRGBEncoding),
        normal: texture(normal, THREE.LinearEncoding),
        roughness: texture(roughness, THREE.LinearEncoding)
    };
}
