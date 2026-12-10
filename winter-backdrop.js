function startWinterBackdrop(canvas) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;

    const sky = document.createElement('canvas');
    const terrain = document.createElement('canvas');
    const curtain = document.createElement('canvas');
    curtain.width = 4;
    curtain.height = 128;
    const curtainContext = curtain.getContext('2d');
    const curtainLight = curtainContext.createLinearGradient(0, 0, 0, 128);
    curtainLight.addColorStop(0, 'rgba(59, 79, 239, 0)');
    curtainLight.addColorStop(0.42, 'rgba(73, 97, 255, 0.17)');
    curtainLight.addColorStop(0.83, 'rgba(46, 149, 255, 0.42)');
    curtainLight.addColorStop(0.97, 'rgba(66, 198, 255, 0.78)');
    curtainLight.addColorStop(1, 'rgba(89, 232, 255, 0.34)');
    curtainContext.fillStyle = curtainLight;
    curtainContext.fillRect(0, 0, curtain.width, curtain.height);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const ridgeLayers = [
        { seed: 32, horizon: 0.651, height: 0.14, count: 11, color: '#173968', light: '#3b6da0', snow: '#5b90bd' },
        { seed: 67, horizon: 0.696, height: 0.23, count: 9, color: '#122c52', light: '#2b5583', snow: '#656f9f' },
        { seed: 189, horizon: 0.716, height: 0.092, count: 11, color: '#0a203f', light: '#163557', snow: '#25486a' }
    ];
    const ribbons = [
        { height: 0.31, amplitude: 0.107, frequency: 7.1, phase: -0.7, opacity: 0.91 },
        { height: 0.382, amplitude: 0.078, frequency: 9.2, phase: 1.26, opacity: 0.65 },
        { height: 0.257, amplitude: 0.047, frequency: 8.4, phase: 2.4, opacity: 0.24 }
    ];
    let width = 1;
    let height = 1;
    let pixelRatio = 1;
    let lastFrame = -Infinity;

    function seededRandom(seed) {
        let index = seed;
        return () => {
            index = (Math.imul(index, 1664525) + 1013904223) >>> 0;
            return index / 4294967296;
        };
    }

    function polygon(ctx, points, color) {
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }

    function drawSky(ctx) {
        const night = ctx.createLinearGradient(0, 0, 0, height);
        night.addColorStop(0, '#020612');
        night.addColorStop(0.45, '#07122b');
        night.addColorStop(0.71, '#102e57');
        night.addColorStop(1, '#071222');
        ctx.fillStyle = night;
        ctx.fillRect(0, 0, width, height);

        const diffuse = ctx.createRadialGradient(width * 0.47, height * 0.43, 0, width * 0.47, height * 0.43, width * 0.51);
        diffuse.addColorStop(0, 'rgba(26, 55, 121, 0.23)');
        diffuse.addColorStop(1, 'rgba(26, 55, 121, 0)');
        ctx.fillStyle = diffuse;
        ctx.fillRect(0, 0, width, height * 0.7);

        const random = seededRandom(17);
        const starCount = Math.round(110 + width * 0.09);
        for (let star = 0; star < starCount; star++) {
            const x = random() * width;
            const y = random() * height * 0.65;
            const brightness = random();
            const opacity = (0.14 + brightness * 0.55) * (1 - y / height);
            const radius = 0.35 + brightness ** 4;
            ctx.fillStyle = `rgba(193, 225, 255, ${opacity})`;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
            if (brightness > 0.986) {
                ctx.fillRect(x - 2.8, y - 0.28, 5.6, 0.56);
                ctx.fillRect(x - 0.28, y - 2.8, 0.56, 5.6);
            }
        }
    }

    function drawRidge(ctx, layer) {
        const random = seededRandom(layer.seed);
        const horizon = height * layer.horizon;
        const span = width / layer.count;
        for (let peak = -1; peak <= layer.count; peak++) {
            const left = (peak + random() * 0.25) * span;
            const summitX = left + (0.41 + random() * 0.17) * span;
            const summitY = horizon - height * layer.height * (0.54 + random() * 0.46);
            const shoulderX = summitX + span * (0.18 + random() * 0.18);
            const shoulderY = summitY + (horizon - summitY) * (0.5 + random() * 0.22);
            const right = left + span * (1.2 + random() * 0.2);
            const ridgeKinkX = summitX - span * (0.13 + random() * 0.13);
            const ridgeKinkY = summitY + (horizon - summitY) * (0.36 + random() * 0.18);
            const base = horizon + height * 0.023;
            polygon(ctx, [
                [left - span * 0.13, base], [ridgeKinkX, ridgeKinkY], [summitX, summitY],
                [shoulderX, shoulderY], [right, base], [right, base + 8], [left - span * 0.13, base + 8]
            ], layer.color);
            polygon(ctx, [
                [summitX, summitY], [shoulderX, shoulderY], [right, base],
                [summitX + span * 0.21, base], [summitX + span * 0.095, summitY + (horizon - summitY) * 0.49]
            ], layer.light);
            const skirt = horizon - summitY;
            polygon(ctx, [
                [ridgeKinkX, ridgeKinkY], [summitX, summitY], [shoulderX, shoulderY],
                [summitX + span * 0.105, summitY + skirt * 0.3], [summitX + span * 0.045, summitY + skirt * 0.52],
                [summitX - span * 0.034, summitY + skirt * 0.31], [summitX - span * 0.081, summitY + skirt * 0.38]
            ], layer.snow);
        }
    }

    function drawPines(ctx, seed, y, density, color, scale) {
        const random = seededRandom(seed);
        const trees = Math.ceil(width / density);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let tree = 0; tree <= trees; tree++) {
            const x = ((tree + random() * 0.75) / trees) * width;
            const base = height * y + random() * height * 0.021;
            const tall = (0.52 + random()) * height * scale;
            const half = tall * (0.17 + random() * 0.09);
            ctx.moveTo(x, base - tall);
            ctx.lineTo(x + half * 0.57, base - tall * 0.56);
            ctx.lineTo(x + half * 0.29, base - tall * 0.57);
            ctx.lineTo(x + half * 0.83, base - tall * 0.27);
            ctx.lineTo(x + half * 0.61, base - tall * 0.28);
            ctx.lineTo(x + half, base);
            ctx.lineTo(x - half, base);
            ctx.lineTo(x - half * 0.58, base - tall * 0.3);
            ctx.lineTo(x - half * 0.76, base - tall * 0.28);
            ctx.lineTo(x - half * 0.29, base - tall * 0.6);
            ctx.lineTo(x - half * 0.54, base - tall * 0.58);
            ctx.closePath();
        }
        ctx.fill();
    }

    function drawTerrain(ctx) {
        for (const layer of ridgeLayers) drawRidge(ctx, layer);
        drawPines(ctx, 42, 0.696, 7, '#102a4e', 0.033);
        drawPines(ctx, 390, 0.732, 12, '#0b1e39', 0.055);

        const snow = ctx.createLinearGradient(0, height * 0.69, 0, height);
        snow.addColorStop(0, 'rgba(19, 49, 91, 0)');
        snow.addColorStop(0.2, '#183a65');
        snow.addColorStop(0.5, '#0d2344');
        snow.addColorStop(1, '#040913');
        ctx.fillStyle = snow;
        ctx.fillRect(0, height * 0.69, width, height * 0.31);

        const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        bloom.addColorStop(0, 'rgba(87, 172, 245, 0.5)');
        bloom.addColorStop(0.35, 'rgba(50, 111, 198, 0.2)');
        bloom.addColorStop(1, 'rgba(28, 65, 134, 0)');
        ctx.save();
        ctx.translate(width * 0.52, height * 0.77);
        ctx.scale(width * 0.75, height * 0.11);
        ctx.fillStyle = bloom;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();

        const random = seededRandom(1840);
        ctx.strokeStyle = 'rgba(113, 171, 233, 0.085)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        for (let line = 0; line < 69; line++) {
            const distance = random() ** 1.8;
            const x = random() * width;
            const y = height * (0.746 + distance * 0.22);
            ctx.moveTo(x, y);
            ctx.lineTo(x + (6 + random() * 30) * distance, y);
        }
        ctx.stroke();
    }

    function prepareLayer(layer, draw) {
        layer.width = canvas.width;
        layer.height = canvas.height;
        const ctx = layer.getContext('2d');
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        draw(ctx);
    }

    function auroraY(ribbon, portion, time) {
        const primary = Math.sin(portion * ribbon.frequency + ribbon.phase + time * 0.16);
        const fold = Math.sin(portion * 16.3 + ribbon.phase * 1.9 - time * 0.23);
        return height * (ribbon.height + ribbon.amplitude * primary + 0.016 * fold + (portion - 0.5) * 0.04);
    }

    function drawAurora(ribbon, time) {
        const edge = new Path2D();
        const samples = Math.max(96, Math.round(width / 6));
        context.save();
        context.globalCompositeOperation = 'screen';
        for (let i = 0; i <= samples; i++) {
            const portion = i / samples;
            const x = portion * width;
            const y = auroraY(ribbon, portion, time);
            if (i === 0) edge.moveTo(x, y);
            else edge.lineTo(x, y);

            const wave = 0.5 + 0.5 * Math.sin(portion * 12 - time * 0.4 + ribbon.phase);
            const banding = 0.5 + 0.5 * Math.sin(portion * 167 + time * 1.5);
            const filament = 0.5 + 0.5 * Math.sin(portion * 357 - time * 0.85);
            const rayHeight = height * (0.018 + wave * 0.09 + banding ** 5 * 0.046);
            const fade = Math.sin(Math.PI * portion) ** 0.55;
            context.globalAlpha = ribbon.opacity * fade * (0.12 + wave * 0.29 + filament ** 6 * 0.29);
            const rayWidth = width / samples * (1.18 + 0.6 * banding);
            context.drawImage(curtain, x - rayWidth * 0.5, y - rayHeight, rayWidth, rayHeight + 1);
        }

        const light = context.createLinearGradient(0, 0, width, 0);
        light.addColorStop(0, 'rgba(77, 104, 255, 0)');
        light.addColorStop(0.17, 'rgba(77, 104, 255, 0.58)');
        light.addColorStop(0.4, 'rgba(74, 226, 255, 0.91)');
        light.addColorStop(0.64, 'rgba(49, 173, 255, 0.78)');
        light.addColorStop(0.83, 'rgba(71, 110, 255, 0.53)');
        light.addColorStop(1, 'rgba(74, 226, 255, 0)');
        context.strokeStyle = light;
        context.lineCap = 'round';
        context.lineJoin = 'round';
        for (const [scale, opacity] of [[0.026, 0.035], [0.015, 0.085], [0.007, 0.17], [0.0031, 0.42], [0.0014, 0.75]]) {
            context.lineWidth = Math.max(0.75, height * scale);
            context.globalAlpha = ribbon.opacity * opacity;
            context.stroke(edge);
        }
        context.restore();
    }

    function render(time) {
        context.drawImage(sky, 0, 0, width, height);
        for (const ribbon of ribbons) drawAurora(ribbon, time);
        context.drawImage(terrain, 0, 0, width, height);
    }

    function resize() {
        const bounds = canvas.getBoundingClientRect();
        width = Math.max(1, bounds.width);
        height = Math.max(1, bounds.height);
        pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        prepareLayer(sky, drawSky);
        prepareLayer(terrain, drawTerrain);
        render(lastFrame === -Infinity ? 0 : lastFrame / 1000);
    }

    let animation = 0;
    function animate(now) {
        if (now - lastFrame > 1000 / 16) {
            lastFrame = now;
            render(now / 1000);
        }
        animation = requestAnimationFrame(animate);
    }

    function updateAnimation() {
        cancelAnimationFrame(animation);
        if (!reducedMotion.matches && !document.hidden) animation = requestAnimationFrame(animate);
    }

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', updateAnimation);
    reducedMotion.addEventListener('change', updateAnimation);
    resize();
    updateAnimation();
}
