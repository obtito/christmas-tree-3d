function createWinterParticles(THREE, scene, config) {
    const { treeHeight, treeRadius, particleCount, giftFloorY } = config;
    const glowMap = createGlowMap();
    const tree = new Float32Array(particleCount * 3);
    const colors = new Float32Array(tree.length);
    const sparkle = new Float32Array(particleCount * 2);
    const needles = [0x0b4834, 0x116348, 0x17895e, 0x25976c, 0x58ad88].map(value => new THREE.Color(value));
    const amber = new THREE.Color(0xffdda4);
    const frost = new THREE.Color(0xd1f7ff);
    const snowWhite = new THREE.Color(0xffffef);
    const openingUniforms = {
        openingReveal: { value: 1 },
        openingTreeSize: { value: new THREE.Vector2(treeRadius, treeHeight) }
    };
    const growthShader = `
        uniform float openingReveal;
        uniform vec2 openingTreeSize;
        float budTime(vec3 root) {
            float down = clamp(0.5 - root.y / openingTreeSize.y, 0.0, 1.0);
            float radius = max(0.12, openingTreeSize.x * down);
            float tip = clamp(length(root.xz) / radius, 0.0, 1.0);
            return 0.76 * down + 0.052 * tip;
        }
        float budGrowth(vec3 root, float lag) {
            float start = budTime(root) + lag;
            return smoothstep(start, start + 0.17, openingReveal);
        }`;
    const canopy = createCanopy();

    for (let i = 0; i < particleCount; i++) {
        const offset = i * 3;
        const anchor = 3 * Math.floor(Math.random() * canopy.anchors.length / 3);
        tree[offset] = canopy.anchors[anchor] + (Math.random() - 0.5) * 0.055;
        tree[offset + 1] = canopy.anchors[anchor + 1] + 0.012 + (Math.random() - 0.5) * 0.041;
        tree[offset + 2] = canopy.anchors[anchor + 2] + (Math.random() - 0.5) * 0.055;

        const bright = Math.random();
        const color = bright < 0.021 ? amber : bright < 0.055 ? snowWhite
            : bright < 0.23 ? frost : needles[Math.floor(Math.random() * needles.length)];
        color.toArray(colors, offset);
        sparkle[i * 2] = Math.random();
        sparkle[i * 2 + 1] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(tree, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('sparkle', new THREE.BufferAttribute(sparkle, 2));

    const uniforms = {
        ...openingUniforms,
        glowMap: { value: glowMap },
        elapsed: { value: 0 },
        pixelScale: { value: 1 },
        audioLevel: { value: 0 }
    };
    const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
            ${growthShader}
            uniform float elapsed;
            uniform float pixelScale;
            uniform float audioLevel;
            attribute vec2 sparkle;
            varying vec3 tint;
            varying float brightness;

            void main() {
                float wave = sin(elapsed * (1.1 + sparkle.y * 2.0) + sparkle.x * 41.0);
                float shimmer = pow(max(0.0, wave), 6.0);
                vec3 center = position;
                float grown = 1.0;
                if (openingReveal < 1.0) {
                    grown = budGrowth(position, 0.0);
                    center.xz *= mix(0.86, 1.0, grown);
                }
                vec4 eye = modelViewMatrix * vec4(center, 1.0);
                float needleSize = mix(0.027, 0.083, pow(sparkle.x, 2.4));
                float size = needleSize * (1.0 + audioLevel * 0.62);
                gl_PointSize = clamp(size * mix(0.50, 1.0, grown) * pixelScale / max(1.5, -eye.z), 1.0, 21.0);
                gl_Position = projectionMatrix * eye;
                tint = color;
                float coolSpark = mix(0.57, 1.0, sparkle.y) * (0.77 + 0.23 * shimmer);
                brightness = coolSpark * grown;
            }
        `,
        fragmentShader: `
            uniform sampler2D glowMap;
            varying vec3 tint;
            varying float brightness;

            void main() {
                float alpha = texture2D(glowMap, gl_PointCoord).a;
                gl_FragColor = vec4(tint, alpha * brightness);
            }
        `,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);

    const garland = createGarland();
    const topper = createTopper();
    const pool = createLightPool(8.8, 7.0, giftFloorY, 0x366cb7, 0.52);
    const warmPool = createLightPool(5.8, 4.4, giftFloorY + 0.009, 0xff9f5c, 0.74);
    const warmCore = createLightPool(2.8, 2.3, giftFloorY + 0.018, 0xffd69d, 0.61);
    const snow = createSnow();
    let mode = 'tree';
    let treeLight = 1;
    let keepAmbient = false;

    function applyGrowth(material, sproutNeedles, lag) {
        material.customProgramCacheKey = () => `winter-tree-growth:${sproutNeedles}:${lag}`;
        material.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, openingUniforms);
            const root = sproutNeedles ? 'needleRoot' : 'position';
            const germinate = sproutNeedles ? 'transformed = mix(needleRoot, transformed, openingGrowth);' : '';
            shader.vertexShader = growthShader + '\nvarying float openingGrowth;\n' +
                (sproutNeedles ? 'attribute vec3 needleRoot;\n' : '') + shader.vertexShader;
            shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
                #include <begin_vertex>
                openingGrowth = 1.0;
                if (openingReveal < 1.0) {
                    vec3 bud = (modelMatrix * vec4(${root}, 1.0)).xyz;
                    openingGrowth = budGrowth(bud, ${lag.toFixed(3)});
                    ${germinate}
                }`);
            shader.fragmentShader = 'varying float openingGrowth;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
                diffuseColor.a *= openingGrowth;
                if (openingGrowth < 0.002) discard;
                #include <alphatest_fragment>`);
        };
    }

    function createCanopy() {
        const compact = particleCount < 8500;
        const tiers = compact ? 13 : 17;
        const positions = [];
        const roots = [];
        const foliageColors = [];
        const anchors = [];
        const needleTriangles = [];
        const dark = new THREE.Color(0x062f24);
        const green = new THREE.Color(0x176e52);
        const fresh = new THREE.Color(0x498e69);
        const frostGreen = new THREE.Color(0x8cbfac);
        const rootColor = new THREE.Color();
        const tipColor = new THREE.Color();
        let seed = 63921;

        function random() {
            seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
            return seed / 4294967296;
        }

        function growTwig(x, y, z, tipX, tipY, tipZ, count, needleLength, exposure) {
            const dx = tipX - x;
            const dy = tipY - y;
            const dz = tipZ - z;
            const length = Math.hypot(dx, dz);
            const alongX = dx / length;
            const alongZ = dz / length;
            const acrossX = -alongZ;
            const acrossZ = alongX;
            const tilt = dy / length;
            const stem = 0.003 + Math.min(0.013, length * 0.019);
            positions.push(x + acrossX * stem, y, z + acrossZ * stem, x - acrossX * stem, y, z - acrossZ * stem, tipX, tipY, tipZ);
            roots.push(x, y, z, x, y, z, x, y, z);
            foliageColors.push(dark.r, dark.g, dark.b, dark.r, dark.g, dark.b, green.r, green.g, green.b);
            for (let i = 0; i < count; i++) {
                const t = 0.045 + 0.9 * (i + random()) / count;
                const side = i % 2 ? -1 : 1;
                const span = needleLength * (0.58 + (1 - t) * 0.42) * (0.67 + random() * 0.65);
                const fan = span * (0.56 + random() * 0.52) * side;
                const forward = span * (0.36 + random() * 0.55);
                const pitch = span * (0.18 + random() * 0.75);
                const rise = pitch * (i % 5 === 0 ? -1 : 1);
                const baseX = x + dx * t;
                const baseY = y + dy * t;
                const baseZ = z + dz * t;
                const needleX = baseX + acrossX * fan + alongX * forward;
                const needleY = baseY + rise + tilt * forward;
                const needleZ = baseZ + acrossZ * fan + alongZ * forward;
                const width = span * (0.065 + random() * 0.105);
                const twist = (random() - 0.5) * width * 1.3;
                needleTriangles.push(positions.length / 9);
                positions.push(
                    baseX + acrossX * width, baseY + twist, baseZ + acrossZ * width,
                    baseX - acrossX * width, baseY - twist, baseZ - acrossZ * width,
                    needleX, needleY, needleZ
                );
                roots.push(baseX, baseY, baseZ, baseX, baseY, baseZ, baseX, baseY, baseZ);
                rootColor.copy(dark).lerp(green, 0.11 + exposure * 0.52 + random() * 0.29);
                tipColor.copy(green).lerp(random() > 0.89 ? frostGreen : fresh, 0.12 + exposure * 0.55 + random() * 0.28);
                foliageColors.push(rootColor.r, rootColor.g, rootColor.b, rootColor.r, rootColor.g, rootColor.b, tipColor.r, tipColor.g, tipColor.b);
                if (i % 3 === 0) anchors.push(needleX, needleY + 0.006, needleZ);
            }
        }

        // Stagger the whorls and let the branchlets rise off their parent boughs.
        for (let row = 0; row < tiers; row++) {
            const height = 0.052 + (row / (tiers - 1)) * 0.925;
            const circumference = 1 - height;
            const boughCount = Math.round(6 + circumference * (compact ? 14 : 18));
            const boughY = (height - 0.5) * treeHeight;
            for (let branch = 0; branch < boughCount; branch++) {
                const angle = row * 2.39996 + (branch + random() * 0.72) / boughCount * Math.PI * 2;
                const alongX = Math.cos(angle);
                const alongZ = Math.sin(angle);
                const acrossX = -alongZ;
                const acrossZ = alongX;
                const extent = treeRadius * circumference ** 0.94 * (0.82 + random() * 0.19);
                const start = extent * (0.26 + random() * 0.17);
                const length = extent - start;
                const y = boughY + (random() - 0.5) * 0.2;
                const droop = 0.1 * circumference + random() * 0.08;
                const turn = (random() - 0.5) * extent * 0.14;
                const needleLength = 0.035 + 0.106 * circumference ** 0.46;
                growTwig(
                    alongX * start, y + droop * 0.55, alongZ * start,
                    alongX * extent + acrossX * turn, y - droop * 0.58, alongZ * extent + acrossZ * turn,
                    compact ? 16 : 21, needleLength, 0.52
                );
                const pairs = compact ? 4 : 5;
                for (let pair = 0; pair < pairs; pair++) {
                    const fraction = 0.19 + pair / pairs * 0.72;
                    for (const side of [-1, 1]) {
                        const t = fraction + (random() - 0.5) * 0.11;
                        const origin = start + length * t;
                        const originY = y + droop * (0.55 - t * 1.17);
                        const sprig = length * (1 - t) ** 0.76 * (0.56 + random() * 0.26);
                        const lateral = sprig * side * (0.55 + random() * 0.34);
                        const radial = origin + sprig * (0.47 + random() * 0.27);
                        growTwig(
                            alongX * origin + acrossX * turn * t, originY, alongZ * origin + acrossZ * turn * t,
                            alongX * radial + acrossX * (lateral + turn * t), originY + sprig * (0.08 + random() * 0.3),
                            alongZ * radial + acrossZ * (lateral + turn * t),
                            compact ? 10 : 15, needleLength * (0.74 + random() * 0.23), t
                        );
                    }
                }
            }
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('needleRoot', new THREE.Float32BufferAttribute(roots, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(foliageColors, 3));
        geometry.computeVertexNormals();
        const foliage = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
            vertexColors: true, side: THREE.DoubleSide, emissive: 0x0c2118,
            emissiveIntensity: 0.4, transparent: true, opacity: 0.99
        }));
        foliage.renderOrder = -1;

        // A recessed core fills small openings without turning the silhouette into a cone shell.
        const profile = [];
        for (let row = 0; row <= 30; row++) {
            const height = row / 30;
            const width = treeRadius * (1 - height) ** 1.07 * (0.6 + 0.04 * Math.sin(height * 32));
            profile.push(new THREE.Vector2(width, (height - 0.5) * treeHeight));
        }
        const core = new THREE.Mesh(
            new THREE.LatheGeometry(profile, 35),
            new THREE.MeshLambertMaterial({ color: 0x06291c, emissive: 0x071810, emissiveIntensity: 0.37, transparent: true })
        );
        core.renderOrder = -1.5;
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.095, 0.145, 0.48, 10),
            new THREE.MeshLambertMaterial({ color: 0x492f25, transparent: true })
        );
        trunk.position.y = -treeHeight / 2 - 0.04;
        trunk.renderOrder = -1.5;
        applyGrowth(foliage.material, true, 0);
        applyGrowth(core.material, false, 0.02);
        applyGrowth(trunk.material, false, 0.02);
        const group = new THREE.Group();
        group.add(core, trunk, foliage);
        scene.add(group);
        // Keep exact endpoints from the rendered mesh for the incoming grains to follow.
        const budPositions = new Float32Array(needleTriangles.length * 3);
        const tipPositions = new Float32Array(budPositions.length);
        for (let i = 0; i < needleTriangles.length; i++) {
            const offset = needleTriangles[i] * 9;
            for (let axis = 0; axis < 3; axis++) {
                budPositions[i * 3 + axis] = roots[offset + axis];
                tipPositions[i * 3 + axis] = positions[offset + 6 + axis];
            }
        }
        return { group, anchors, needleAnchors: { roots: budPositions, tips: tipPositions, treeHeight, treeRadius } };
    }

    function createGlowMap() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, '#fff');
        gradient.addColorStop(0.26, 'rgba(255,255,255,0.98)');
        gradient.addColorStop(0.48, 'rgba(255,255,255,0.42)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(canvas);
    }

    function createGarland() {
        const group = new THREE.Group();
        const path = [];
        const lanterns = [];
        const lanternColors = [];
        const lanternCoordinates = [];
        for (let i = 0; i <= 420; i++) {
            const height = i / 420;
            const turns = height * Math.PI * 2 * 8.25;
            const radius = treeRadius * (1 - height) * (0.952 + 0.041 * Math.sin(turns * 3 + height * 7)) + 0.055;
            const position = new THREE.Vector3(
                Math.cos(turns) * radius,
                (height - 0.5) * treeHeight + (1 - height) * 0.07 + 0.035 * (1 - height * 0.62) * Math.sin(turns * 2.3 - 1),
                Math.sin(turns) * radius
            );
            path.push(position);
            if (i % 3 !== 1) {
                const offset = 0.032 * Math.sin(i * 2.39);
                lanterns.push(position.x + offset * Math.cos(turns), position.y + 0.027 * Math.cos(i * 2.39), position.z + offset * Math.sin(turns));
                lanternCoordinates.push(1 - height);
                const tint = i % 11 === 0 ? amber : i % 4 === 0 ? frost : snowWhite;
                lanternColors.push(tint.r, tint.g, tint.b);
            }
        }
        const curve = new THREE.CatmullRomCurve3(path);
        const segments = 460;
        const tubeSides = 5;
        const coordinates = [];
        // TubeGeometry samples by arc length. Recover the corresponding unwrapped
        // turn coordinate so the tube, the original lanterns and the moving tip agree.
        for (let ring = 0; ring <= segments; ring++) {
            const coordinate = 1 - curve.getUtoTmapping(ring / segments);
            for (let edge = 0; edge <= tubeSides; edge++) coordinates.push(coordinate);
        }
        const tubeCoordinates = new THREE.Float32BufferAttribute(coordinates, 1);
        const wireFront = { value: 2 };
        const wireSpark = { value: 0 };
        function lightAlongWire(material) {
            material.customProgramCacheKey = () => 'winter-spiral-light';
            material.onBeforeCompile = shader => {
                shader.uniforms.wireFront = wireFront;
                shader.uniforms.wireSpark = wireSpark;
                shader.vertexShader = 'attribute float wireCoordinate;\nvarying float turnPosition;\n' +
                    shader.vertexShader.replace('#include <begin_vertex>',
                        '#include <begin_vertex>\nturnPosition = wireCoordinate;');
                shader.fragmentShader = 'uniform float wireFront, wireSpark;\nvarying float turnPosition;\n' +
                    shader.fragmentShader.replace('#include <alphatest_fragment>', `
                        if (wireFront < 1.05) {
                            float behind = wireFront - turnPosition;
                            if (behind < -0.0012) discard;
                            float lit = smoothstep(-0.0012, 0.0028, behind);
                            float wake = wireSpark * (1.0 - smoothstep(0.004, 0.042, behind));
                            vec3 tracer = mix(vec3(1.25, 0.88, 0.45), vec3(0.49, 0.85, 1.30),
                                smoothstep(0.001, 0.016, behind));
                            diffuseColor.rgb = mix(diffuseColor.rgb, tracer, wake);
                            diffuseColor.a *= lit * (1.0 + 0.57 * wake);
                        }
                        #include <alphatest_fragment>
                    `);
            };
        }
        const strands = [];
        for (const [radius, color, opacity] of [[0.016, 0xfffae6, 0.94], [0.034, 0xffdca5, 0.31], [0.064, 0x91c5ff, 0.095]]) {
            const material = new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
            material.userData.baseOpacity = opacity;
            lightAlongWire(material);
            const tube = new THREE.TubeGeometry(curve, segments, radius, tubeSides, false);
            tube.setAttribute('wireCoordinate', tubeCoordinates);
            group.add(new THREE.Mesh(tube, material));
            strands.push(material);
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(lanterns, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(lanternColors, 3));
        geometry.setAttribute('wireCoordinate', new THREE.Float32BufferAttribute(lanternCoordinates, 1));
        const lights = new THREE.PointsMaterial({
            size: 0.137, vertexColors: true, map: glowMap, transparent: true,
            opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending
        });
        lights.userData.baseOpacity = lights.opacity;
        lightAlongWire(lights);
        group.add(new THREE.Points(geometry, lights));
        strands.push(lights);

        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        glow.addColorStop(0, '#ffffe9');
        glow.addColorStop(0.12, '#fff4c6');
        glow.addColorStop(0.25, 'rgba(255,191,98,0.91)');
        glow.addColorStop(0.43, 'rgba(155,222,255,0.65)');
        glow.addColorStop(0.70, 'rgba(81,187,255,0.17)');
        glow.addColorStop(1, 'rgba(72,158,255,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 128, 128);
        const tip = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending
        }));
        tip.visible = false;
        tip.renderOrder = 1;
        group.add(tip);
        scene.add(group);
        function update(progress, treeLight) {
            for (const strand of strands) strand.opacity = strand.userData.baseOpacity * treeLight;
            const front = (progress - 0.19) / 0.76;
            wireFront.value = front;
            const pulse = THREE.MathUtils.smoothstep(progress, 0.185, 0.21) *
                (1 - THREE.MathUtils.smoothstep(progress, 0.945, 0.981));
            wireSpark.value = pulse;
            tip.visible = pulse > 0.001;
            if (tip.visible) {
                curve.getPoint(1 - THREE.MathUtils.clamp(front, 0, 1), tip.position);
                const shimmer = 0.94 + 0.06 * Math.sin(front * 8.25 * Math.PI * 4);
                tip.material.opacity = pulse * shimmer * treeLight;
                tip.scale.setScalar(0.48 + 0.13 * pulse);
            }
        }
        return { group, update };
    }

    function createTopper() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const radiance = ctx.createRadialGradient(128, 103, 7, 128, 103, 103);
        radiance.addColorStop(0, 'rgba(255,239,184,0.95)');
        radiance.addColorStop(0.35, 'rgba(255,189,94,0.72)');
        radiance.addColorStop(0.65, 'rgba(255,132,62,0.24)');
        radiance.addColorStop(1, 'rgba(255,132,62,0)');
        ctx.fillStyle = radiance;
        ctx.fillRect(0, 0, 256, 256);

        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const angle = Math.PI * (i / 5 - 0.5);
            const radius = i % 2 === 0 ? 62 : 26;
            ctx.lineTo(128 + Math.cos(angle) * radius, 103 + Math.sin(angle) * radius);
        }
        ctx.closePath();
        const foil = ctx.createLinearGradient(78, 43, 160, 163);
        foil.addColorStop(0, '#fff5bc');
        foil.addColorStop(0.55, '#fffdf0');
        foil.addColorStop(1, '#ffb65a');
        ctx.fillStyle = foil;
        ctx.shadowColor = '#ffd797';
        ctx.shadowBlur = 22;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fff7dc';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        const silk = ctx.createLinearGradient(0, 171, 0, 199);
        silk.addColorStop(0, '#ffa49c');
        silk.addColorStop(0.4, '#e74d55');
        silk.addColorStop(1, '#7e172c');
        ctx.fillStyle = silk;
        ctx.strokeStyle = '#ffc7b7';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(125, 183);
        ctx.quadraticCurveTo(100, 170, 87, 170);
        ctx.quadraticCurveTo(82, 184, 87, 198);
        ctx.quadraticCurveTo(101, 197, 125, 189);
        ctx.lineTo(131, 189);
        ctx.quadraticCurveTo(155, 197, 169, 198);
        ctx.quadraticCurveTo(174, 184, 169, 170);
        ctx.quadraticCurveTo(156, 170, 131, 183);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(122, 179, 12, 15, 4);
        ctx.fill();
        ctx.stroke();

        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false
        }));
        sprite.position.set(0, treeHeight / 2 + 0.21, 0.16);
        sprite.scale.set(1.54, 1.54, 1);
        scene.add(sprite);
        return sprite;
    }

    function createLightPool(width, depth, height, color, opacity) {
        const light = new THREE.Mesh(
            new THREE.PlaneGeometry(width, depth),
            new THREE.MeshBasicMaterial({ map: glowMap, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        light.rotation.x = -Math.PI / 2;
        light.position.y = height;
        light.renderOrder = -2;
        scene.add(light);
        return light;
    }

    function createSnow() {
        const count = Math.min(320, Math.floor(particleCount / 26));
        const positions = new Float32Array(count * 3);
        const speeds = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            const offset = i * 3;
            positions[offset] = (Math.random() - 0.5) * 27;
            positions[offset + 1] = Math.random() * 12 - 5;
            positions[offset + 2] = Math.random() * 13 - 10;
            speeds[i] = 0.15 + Math.random() * 0.51;
        }
        const geometry = new THREE.BufferGeometry();
        const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute('position', position);
        const snow = new THREE.Points(geometry, new THREE.PointsMaterial({
            size: 0.081, color: 0xd9eeff, map: glowMap, fog: false,
            opacity: 0.51, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        }));
        snow.frustumCulled = false;
        scene.add(snow);
        return { positions, speeds, position, mesh: snow };
    }

    function updateSurfaceLights() {
        const p = openingUniforms.openingReveal.value;
        const time = uniforms.elapsed.value;
        const ground = THREE.MathUtils.smoothstep(p, 0.72, 1);
        topper.material.opacity = THREE.MathUtils.smoothstep(p, 0.015, 0.2) * treeLight * (0.94 + Math.sin(time * 1.7) * 0.055);
        pool.material.opacity = (keepAmbient ? 0.65 + 0.35 * ground : ground) * (0.49 + Math.sin(time * 0.8) * 0.05);
        warmPool.material.opacity = (keepAmbient ? 0.26 + 0.74 * ground : ground) * (0.39 + treeLight * 0.34);
        warmCore.material.opacity = (keepAmbient ? 0.20 + 0.80 * ground : ground) * (0.3 + treeLight * 0.31);
        snow.mesh.material.opacity = 0.51 * (keepAmbient ? 1 : THREE.MathUtils.smoothstep(p, 0.50, 1));
    }

    return {
        needleAnchors: canopy.needleAnchors,
        topperCenter: topper.position.clone().add(new THREE.Vector3(0, (0.5 - 103 / 256) * topper.scale.y, 0)),
        setOpeningReveal(progress, keepWinterAmbient = false) {
            const p = THREE.MathUtils.clamp(progress, 0, 1);
            if (p === openingUniforms.openingReveal.value && keepAmbient === keepWinterAmbient) return;
            openingUniforms.openingReveal.value = p;
            keepAmbient = keepWinterAmbient;
            const visible = p > 0;
            points.visible = garland.group.visible = topper.visible = visible;
            canopy.group.visible = visible;
            pool.visible = warmPool.visible = warmCore.visible = snow.mesh.visible = visible || keepAmbient;
            updateSurfaceLights();
        },
        setMode(nextMode) { mode = nextMode; },
        update(time, delta, rotation, pixelHeight, audioLevel) {
            const shade = 1 - Math.exp(-delta * 5.7);
            uniforms.elapsed.value = time;
            uniforms.pixelScale.value = pixelHeight * 0.5;
            uniforms.audioLevel.value = audioLevel;
            points.rotation.y = rotation;

            const targetLight = mode === 'gallery' ? 0.36 : mode === 'photo' ? 0.83 : 1;
            treeLight += (targetLight - treeLight) * shade;
            canopy.group.rotation.y = rotation;
            garland.group.rotation.y = rotation;
            garland.update(openingUniforms.openingReveal.value, treeLight);
            updateSurfaceLights();

            for (let i = 0; i < snow.speeds.length; i++) {
                const offset = i * 3;
                snow.positions[offset] += Math.sin(time * 0.47 + i) * delta * 0.22;
                snow.positions[offset + 1] -= snow.speeds[i] * delta;
                if (snow.positions[offset + 1] < -5) snow.positions[offset + 1] += 12;
            }
            snow.position.needsUpdate = true;
        }
    };
}
