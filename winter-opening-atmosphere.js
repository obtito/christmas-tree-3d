/* Night sky, practical lights and distant fireworks for the opening shot. */
function createOpeningAtmosphere(THREE, group, starTarget) {
    const smooth = THREE.MathUtils.smoothstep;
    const clock = { value: 0 };
    let seed = 0x261225;
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    function lightMap(draw) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.translate(256, 256);
        ctx.globalCompositeOperation = 'lighter';
        function glow(width, height, angle, rgb, alpha, soft) {
            ctx.save();
            ctx.rotate(angle);
            ctx.scale(width, height);
            const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
            const color = a => 'rgba(' + rgb + ',' + alpha * a + ')';
            grad.addColorStop(0, color(1));
            grad.addColorStop(0.12, color(soft ? 0.84 : 0.65));
            grad.addColorStop(0.45, color(soft ? 0.40 : 0.27));
            grad.addColorStop(0.75, color(0.08));
            grad.addColorStop(1, color(0));
            ctx.fillStyle = grad;
            ctx.fillRect(-1, -1, 2, 2);
            ctx.restore();
        }
        draw(glow);
        return new THREE.CanvasTexture(canvas);
    }
    const starMap = lightMap(glow => {
        glow(109, 109, 0, '131,187,255', 0.16, true);
        glow(65, 65, 0, '252,189,118', 0.48, true);
        glow(221, 2.3, -0.96, '200,225,255', 1, true);
        glow(212, 2.2, 0.61, '255,224,176', 0.98, true);
        glow(189, 2.7, 0.01, '177,204,250', 0.62, true);
        glow(70, 2.0, 1.38, '255,242,221', 0.68, true);
        glow(28, 28, 0, '255,216,151', 0.96, true);
        glow(12, 12, 0, '255,250,232', 1, true);
    });
    const streakMap = lightMap(glow => {
        glow(245, 9, 0, '72,156,255', 0.82, true);
        glow(219, 2.0, 0, '188,234,255', 0.98, true);
        glow(44, 30, 0, '255,210,134', 0.94, true);
        glow(16, 16, 0, '255,252,231', 1, true);
    });
    function billboard(map, y, z, order) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
            transparent: true, opacity: 0, fog: false
        }));
        sprite.position.set(0, y, z);
        sprite.renderOrder = order;
        group.add(sprite);
        return sprite;
    }
    const topStar = billboard(starMap, starTarget.y, starTarget.z, 6);
    const topStreak = billboard(streakMap, starTarget.y, starTarget.z, 7);
    const mistMap = lightMap(glow => {
        glow(240, 206, 0, '119,160,218', 0.33, true);
        glow(167, 110, 0, '242,174,106', 0.48, true);
        glow(104, 40, 0, '251,222,167', 0.64, true);
    });
    const floorGlow = billboard(mistMap, -1.80, 0, -2);
    const groundHaze = billboard(mistMap, -2.05, -0.07, -3);

    // Trails share a trajectory with each ember and use short temporal offsets.
    const positions = [], motion = [], launches = [], colors = [];
    const fireworks = [
        [-1.39, 1.59, -1.32, 10.35, 0.62, 185, false],
        [1.81, 1.72, -1.95, 10.64, 0.95, 250, true],
        [-1.95, 1.08, -0.80, 11.1, 0.55, 160, true],
        [2.26, 1.21, -2.05, 11.26, 0.5, 150, false]
    ];
    for (const [x, y, z, start, radius, count, cool] of fireworks) {
        for (let i = 0; i < count; i++) {
            const angle = 2 * Math.PI * random();
            const elevation = random() * 2 - 1;
            const speed = radius * (0.73 + 0.39 * random());
            const flat = Math.sqrt(1 - elevation * elevation);
            const color = cool && random() < 0.72 ? [1.0, 0.43, 0.70] : [1, 0.66 + 0.18 * random(), 0.39];
            const duration = 0.80 + random() * 0.83;
            const flicker = random();
            for (let trail = 0; trail < 4; trail++) {
                positions.push(x, y, z);
                motion.push(speed * flat * Math.cos(angle), speed * elevation, speed * flat * Math.sin(angle));
                launches.push(start, duration, trail, flicker);
                colors.push(...color);
            }
        }
    }
    const burstsGeometry = new THREE.BufferGeometry();
    burstsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    burstsGeometry.setAttribute('flight', new THREE.Float32BufferAttribute(motion, 3));
    burstsGeometry.setAttribute('launch', new THREE.Float32BufferAttribute(launches, 4));
    burstsGeometry.setAttribute('tint', new THREE.Float32BufferAttribute(colors, 3));
    const bufferHeight = { value: 700 };
    const bursts = new THREE.Points(burstsGeometry, new THREE.ShaderMaterial({
        uniforms: { clock, bufferHeight },
        blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false,
        vertexShader: `
            attribute vec3 flight, tint;
            attribute vec4 launch;
            uniform float clock, bufferHeight;
            varying vec3 lightColor;
            void main() {
                float age = clock - launch.x - 0.021 * launch.z;
                float t = max(0.0, age);
                vec3 point = position + flight * (1.0 - exp(-2.8 * t));
                point.y -= 0.14 * t * t;
                float live = step(0.0, age) * (1.0 - smoothstep(launch.y * 0.4, launch.y, t));
                lightColor = 1.48 * mix(tint, vec3(1.0,0.91,0.76), exp(-t*18.0)) *
                             live * (1.0-launch.z*0.22) * (0.72+0.28*sin(t*16.0+launch.w*18.0));
                vec4 eye = modelViewMatrix * vec4(point, 1.0);
                gl_Position = projectionMatrix * eye;
                gl_PointSize = clamp(bufferHeight * (0.049 + 0.018 * launch.w - 0.005 * launch.z) / max(1.0, -eye.z), 1.4, 8.0);
            }
        `,
        fragmentShader: `
            varying vec3 lightColor;
            void main() {
                float radius = length(gl_PointCoord - 0.5);
                float light = 0.70 * (1.0 - smoothstep(0.04, 0.28, radius)) + 0.30 * (1.0 - smoothstep(0.08, 0.5, radius));
                // Fade coverage with the ember. Dead embers must leave the sky transparent.
                float energy = min(1., max(lightColor.r, max(lightColor.g, lightColor.b)));
                gl_FragColor = vec4(lightColor / max(energy, 0.0001), light * energy);
            }
        `
    }));
    const bufferSize = new THREE.Vector2();
    bursts.onBeforeRender = renderer => {
        bufferHeight.value = renderer.getDrawingBufferSize(bufferSize).y;
    };
    bursts.frustumCulled = false;
    bursts.renderOrder = 3;
    group.add(bursts);

    function update(seconds, progress, showStar = true, giftTime = null) {
        clock.value = seconds;
        const ignite = smooth(seconds, 1.92, 2.15);
        const pulse = smooth(seconds, 1.99, 2.23) * (1 - smooth(seconds, 2.23, 2.88));
        const glint = giftTime === null ? (seconds - 11.52) / 1.2 : (giftTime - 2.64) / 0.74;
        const finale = showStar ? smooth(glint, 0, 0.325) * (1 - smooth(glint, 0.325, 1)) : 0;
        const transfer = smooth(progress, 0.035, 0.22);
        // The opening spark becomes a small glint on the upper-right rolled edge.
        topStar.position.x = finale > 0 ? 0.175 : 0;
        topStar.position.y = starTarget.y + (finale > 0 ? 0.061 : 0);
        topStar.visible = (ignite > 0 && transfer < 1) || finale > 0;
        topStar.material.opacity = Math.max((1 - transfer) * ignite * 0.88, finale * 0.74);
        topStar.scale.setScalar(finale > 0 ? 0.22 + 0.21 * finale : 0.92 + pulse * 1.3);
        topStreak.visible = pulse > 0;
        topStreak.material.opacity = pulse * 0.56;
        topStreak.scale.set(1.5 + pulse * 1.54, 0.71, 1);

        // Leave a little of the light of each dancer on the ice.
        const pool = (0.34 + 0.66 * smooth(seconds, 4.45, 5.65)) * (1 - smooth(progress, 0.67, 0.99));
        floorGlow.visible = groundHaze.visible = pool > 0.001;
        floorGlow.material.opacity = 0.42 * pool;
        floorGlow.scale.set(3.25 + pool * 1.45, 0.52, 1);
        groundHaze.material.opacity = 0.38 * pool;
        groundHaze.scale.set(5.2, 1.60 + pool * 0.25, 1);
        bursts.visible = seconds >= 10.35 && seconds < 13;
    }
    update(0, 0);
    return { update };
}
