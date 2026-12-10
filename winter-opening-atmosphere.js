/* Night sky, practical lights and distant fireworks for the opening shot. */
function createOpeningAtmosphere(THREE, group, starTarget) {
    const smooth = THREE.MathUtils.smoothstep;
    const clock = { value: 0 };
    let seed = 0x261225;
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    // Fade in the ridge at the height of the interactive scene's distant mountains.
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 1024;
    skyCanvas.height = 512;
    const sky = skyCanvas.getContext('2d');
    sky.fillStyle = '#000';
    sky.fillRect(0, 0, skyCanvas.width, skyCanvas.height);
    for (let i = 0; i < 2600; i++) {
        const strength = random() ** 3;
        const radius = 0.3 + 0.64 * strength;
        sky.fillStyle = 'rgba(202,222,248,' + (0.15 + 0.66 * strength) + ')';
        sky.beginPath();
        sky.arc(random() * 1024, random() * 512, radius, 0, Math.PI * 2);
        sky.fill();
    }
    const stars = new THREE.CanvasTexture(skyCanvas);
    stars.wrapS = THREE.RepeatWrapping;
    const skyMaterial = new THREE.ShaderMaterial({
        uniforms: { clock, stars: { value: stars }, skyOpacity: { value: 1 } },
        transparent: true,
        depthWrite: false,
        vertexShader: `
            varying vec2 frame;
            varying float aspect;
            void main() {
                frame = uv;
                aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
                gl_Position = vec4(position.xy, 0.999999, 1.0);
            }
        `,
        fragmentShader: `
            varying vec2 frame;
            varying float aspect;
            uniform float clock;
            uniform float skyOpacity;
            uniform sampler2D stars;

            void main() {
                vec2 p = (frame - 0.5) * vec2(aspect, 1.0);
                float land = smoothstep(8.0, 15.4, clock);
                const float horizon = 0.44;
                float ridge = horizon + 0.014 * sin(p.x * 6.4) + 0.008 * cos(p.x * 12.6 + 1.0)
                                      + 0.005 * sin(p.x * 27.0) + 0.0015 * sin(p.x * 71.0);
                float above = frame.y - ridge;
                float skySide = smoothstep(-0.012, 0.012, above);
                float vignette = 1.0 - smoothstep(0.15, 1.35, length(p * vec2(0.75, 1.0)));
                vec3 night = vec3(0.009, 0.017, 0.024) + vec3(0.007, 0.010, 0.011) * vignette;
                vec3 upper = vec3(0.028, 0.044, 0.063);
                upper += exp(-max(0.0, above) * 8.0) * vec3(0.075, 0.056, 0.048);
                upper += exp(-max(0.0, above) * 24.0) * vec3(0.028, 0.031, 0.054);
                vec3 lower = vec3(0.018, 0.023, 0.034) + vec3(0.012, 0.013, 0.020) *
                             smoothstep(0.02, 0.31, -above);
                vec3 color = mix(night, mix(lower, upper, skySide), land) * (0.66 + 0.34 * vignette);
                vec2 address = vec2(0.5 + p.x * 0.5, frame.y);
                float starsVisible = (0.035 + 0.80 * smoothstep(12.7, 18.8, clock)) * mix(1.0, skySide, land);
                color += texture2D(stars, address).rgb * starsVisible;
                gl_FragColor = vec4(color, skyOpacity);
            }
        `
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMaterial);
    screen.frustumCulled = false;
    screen.renderOrder = -100;
    group.add(screen);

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
    const seedStar = billboard(starMap, 0, 0, 4);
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
        [-1.84, 2.13, -1.32, 18.72, 0.71, 190, false],
        [0.11, 2.31, -1.95, 19.10, 1.03, 280, true],
        [-1.36, 1.83, -0.80, 19.51, 0.92, 220, true],
        [1.75, 1.97, -2.05, 20.13, 0.57, 145, false]
    ];
    for (const [x, y, z, start, radius, count, cool] of fireworks) {
        for (let i = 0; i < count; i++) {
            const angle = 2 * Math.PI * random();
            const elevation = random() * 2 - 1;
            const speed = radius * (0.73 + 0.39 * random());
            const flat = Math.sqrt(1 - elevation * elevation);
            const color = cool && random() < 0.72 ? [0.55, 0.78, 1] : [1, 0.66 + 0.18 * random(), 0.39];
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
                lightColor = mix(tint, vec3(1.0,0.91,0.76), exp(-t*18.0)) *
                             live * (1.0-launch.z*0.22) * (0.72+0.28*sin(t*16.0+launch.w*18.0));
                vec4 eye = modelViewMatrix * vec4(point, 1.0);
                gl_Position = projectionMatrix * eye;
                gl_PointSize = clamp(bufferHeight * 0.022 / max(1.0, -eye.z), 1.0, 3.5);
            }
        `,
        fragmentShader: `
            varying vec3 lightColor;
            void main() {
                float light = 1.0 - smoothstep(0.04, 0.50, length(gl_PointCoord - 0.5));
                gl_FragColor = vec4(lightColor, light);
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

    function update(seconds, { progress, backdrop }) {
        clock.value = seconds;
        skyMaterial.uniforms.skyOpacity.value = 1 - backdrop;
        screen.visible = backdrop < 1;
        const build = smooth(seconds, 2.03, 6.16);
        const centerLight = smooth(seconds, 1.89, 2.32) * (1 - smooth(seconds, 5.95, 6.57));
        seedStar.visible = centerLight > 0.001;
        seedStar.material.opacity = centerLight * (0.63 + 0.37 * build);
        seedStar.scale.setScalar(0.35 + 3.85 * build ** 2.6);
        seedStar.material.rotation = -0.05 + build * 0.10;

        const ignite = smooth(seconds, 16.97, 17.62);
        const pulse = smooth(seconds, 17.28, 17.62) * (1 - smooth(seconds, 17.62, 18.22));
        const transfer = smooth(progress, 0.035, 0.22);
        topStar.visible = ignite > 0.001 && transfer < 1;
        topStar.material.opacity = (1 - transfer) * ignite * (0.87 + 0.13 * pulse);
        topStar.scale.setScalar(0.68 + 0.94 * pulse);
        topStreak.visible = pulse > 0.001;
        topStreak.material.opacity = pulse;
        topStreak.scale.set(2.85 + pulse * 1.32, 0.98, 1);

        // The reflection arrives with the bottom turn of the descending garland.
        const pool = smooth(seconds, 14.70, 16.55) * (1 - smooth(progress, 0.71, 0.98));
        floorGlow.visible = groundHaze.visible = pool > 0.001;
        floorGlow.material.opacity = 0.50 * pool;
        floorGlow.scale.set(3.25 + pool * 1.45, 0.52, 1);
        groundHaze.material.opacity = 0.53 * pool * pool;
        groundHaze.scale.set(5.2, 1.60 + pool * 0.25, 1);
        bursts.visible = seconds >= 18.72;
    }
    update(0, { progress: 0, backdrop: 0 });
    return { update };
}
