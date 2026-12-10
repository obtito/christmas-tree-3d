function createBrushedMetalFrameMaps(THREE) {
    const width = 1024;
    const height = 256;
    const size = width * height;
    let seed = 0x68c03ce1;
    const random = () => {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        return (seed >>> 0) / 4294967296;
    };

    function periodicNoise(columns, rows) {
        const samples = Float32Array.from({ length: columns * rows }, () => random() * 2 - 1);
        return (u, v) => {
            const x = u * columns;
            const y = (v - Math.floor(v)) * rows;
            const x0 = Math.floor(x);
            const row = Math.floor(y);
            const y0 = row % rows;
            const x1 = (x0 + 1) % columns;
            const y1 = (y0 + 1) % rows;
            const fx = x - x0;
            const fy = y - row;
            const sx = fx * fx * (3 - 2 * fx);
            const sy = fy * fy * (3 - 2 * fy);
            const first = samples[y0 * columns + x0] * (1 - sx) + samples[y0 * columns + x1] * sx;
            const second = samples[y1 * columns + x0] * (1 - sx) + samples[y1 * columns + x1] * sx;
            return first * (1 - sy) + second * sy;
        };
    }

    function makeSurface() {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        return { canvas, context, image: context.createImageData(width, height) };
    }

    function makeTexture(surface, encoding) {
        surface.context.putImageData(surface.image, 0, 0);
        const texture = new THREE.CanvasTexture(surface.canvas);
        texture.encoding = encoding;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
        return texture;
    }

    const polish = periodicNoise(3, 9);
    const pressure = periodicNoise(5, 27);
    const streaks = periodicNoise(8, 79);
    const hairlines = periodicNoise(17, 163);
    const microgrooves = periodicNoise(29, 233);
    const scratches = new Float32Array(size);
    const relief = new Float32Array(size);
    const color = makeSurface();
    const normal = makeSurface();
    const roughness = makeSurface();
    const colorPixels = color.image.data;
    const normalPixels = normal.image.data;
    const roughnessPixels = roughness.image.data;

    // Each short tooling mark fades into the surrounding brushed surface.
    for (let i = 0; i < 58; i++) {
        const start = Math.floor(random() * width);
        const row = random() * height;
        const length = 60 + Math.floor(random() * 510);
        const drift = (random() - 0.5) * 2.1;
        const depth = 0.15 + random() * 0.43;
        for (let x = 0; x < length; x++) {
            const t = x / length;
            const fade = Math.min(1, t * 6, (1 - t) * 6);
            const curve = row + drift * t * t;
            const y = Math.floor(curve);
            const remainder = curve - y;
            const column = (start + x) % width;
            scratches[((y + height) % height) * width + column] += depth * fade * (1 - remainder);
            scratches[((y + 1 + height) % height) * width + column] += depth * fade * remainder;
        }
    }

    for (let y = 0; y < height; y++) {
        const v = y / height;
        for (let x = 0; x < width; x++) {
            const u = x / width;
            const phase = (u * 2 + v * 3) * Math.PI * 2;
            const flow = v + (0.82 * Math.sin(phase) + 0.36 * Math.sin(phase * 2 + v * Math.PI * 2)) / height;
            const low = polish(u, flow);
            const band = pressure(u, flow);
            const streak = streaks(u, flow);
            const hair = hairlines(u, flow);
            const grain = microgrooves(u, flow);
            const index = y * width + x;
            const scratch = scratches[index];
            relief[index] = band * 0.11 + streak * 0.26 + hair * 0.47 + grain * 0.24 - scratch * 0.9;

            const light = 178 + low * 23 + band * 26 + streak * 17 + hair * 6 - scratch * 24;
            const pixel = index * 4;
            colorPixels[pixel] = light - 5;
            colorPixels[pixel + 1] = light + 1;
            colorPixels[pixel + 2] = light + 8;
            colorPixels[pixel + 3] = 255;

            const matte = 94 - low * 15 + band * 13 + streak * 17 + hair * 11 + scratch * 26;
            roughnessPixels[pixel] = roughnessPixels[pixel + 1] = roughnessPixels[pixel + 2] = matte;
            roughnessPixels[pixel + 3] = 255;
        }
    }

    for (let y = 0; y < height; y++) {
        const above = ((y - 1 + height) % height) * width;
        const below = ((y + 1) % height) * width;
        const row = y * width;
        for (let x = 0; x < width; x++) {
            const left = relief[row + (x - 1 + width) % width];
            const right = relief[row + (x + 1) % width];
            const dx = (left - right) * 0.65;
            const dy = (relief[below + x] - relief[above + x]) * 0.47;
            const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
            const pixel = (row + x) * 4;
            normalPixels[pixel] = 127.5 + dx * scale;
            normalPixels[pixel + 1] = 127.5 + dy * scale;
            normalPixels[pixel + 2] = 127.5 + scale;
            normalPixels[pixel + 3] = 255;
        }
    }

    return {
        color: makeTexture(color, THREE.sRGBEncoding),
        normal: makeTexture(normal, THREE.LinearEncoding),
        roughness: makeTexture(roughness, THREE.LinearEncoding)
    };
}
