function createWinterParticles(THREE, scene, config, village) {
    const { treeHeight, treeRadius, particleCount, giftFloorY } = config;
    const glowMap = createGlowMap();
    // Most of the colour now comes from the actual sprays, not a second glowing skin.
    const glintCount = Math.floor(particleCount * 0.27);
    const tree = new Float32Array(glintCount * 3);
    const colors = new Float32Array(tree.length);
    const sparkle = new Float32Array(glintCount * 2);
    const needles = [0x325047, 0x316157, 0x567269, 0x58a18d, 0x8bb8b1].map(value => new THREE.Color(value));
    const amber = new THREE.Color(0xffb765);
    const rose = new THREE.Color(0xff80b0);
    const frost = new THREE.Color(0xc9e4fe);
    const snowWhite = new THREE.Color(0xffe3ae);
    const openingUniforms = {
        openingReveal: { value: 1 },
        openingTreeSize: { value: new THREE.Vector2(treeRadius, treeHeight) }
    };
    // One growth profile for the needle mesh, its stardust and the lamp path.
    const growthProfile = { descent: 0.895, radial: 0.017, duration: 0.114, lastBud: 0.856 };
    const growthShader = `
        uniform float openingReveal;
        uniform vec2 openingTreeSize;
        float budTime(vec3 root) {
            float down = clamp(0.5 - root.y / openingTreeSize.y, 0.0, 1.0);
            float radius = max(0.12, openingTreeSize.x * down);
            float tip = clamp(length(root.xz) / radius, 0.0, 1.0);
            return min(${growthProfile.lastBud}, ${growthProfile.descent} * down + ${growthProfile.radial} * tip);
        }
        float budGrowth(vec3 root, float lag) {
            float start = budTime(root) + lag;
            return smoothstep(start, start + ${growthProfile.duration}, openingReveal);
        }`;
    const canopy = createCanopy();
    for (let i = 0; i < glintCount; i++) {
        const offset = i * 3;
        const anchor = 3 * Math.floor(Math.random() * canopy.anchors.length / 3);
        tree[offset] = canopy.anchors[anchor] + (Math.random() - 0.5) * 0.055;
        tree[offset + 1] = canopy.anchors[anchor + 1] + 0.012 + (Math.random() - 0.5) * 0.041;
        tree[offset + 2] = canopy.anchors[anchor + 2] + (Math.random() - 0.5) * 0.055;

        const bright = Math.random();
        const color = bright < 0.049 ? amber : bright < 0.116 ? snowWhite
            : bright < 0.134 ? rose : bright < 0.27 ? frost : needles[Math.floor(Math.random() * needles.length)];
        color.toArray(colors, offset);
        sparkle[i * 2] = bright < 0.144 ? 1 + Math.random() * 0.72 : Math.random() * 0.91;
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
            varying float lantern;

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
                bool bulb = sparkle.x >= 1.0;
                lantern = bulb ? 1.0 : 0.0;
                float needleSize = bulb ? 0.195 * sparkle.x : mix(0.017, 0.047, sparkle.x);
                float size = needleSize * (1.0 + audioLevel * 0.34);
                gl_PointSize = clamp(size * mix(0.50, 1.0, grown) * pixelScale / max(1.5, -eye.z), 1.0, 60.0);
                gl_Position = projectionMatrix * eye;
                tint = color;
                float coolSpark = mix(0.34, 0.72, sparkle.y) * (0.75 + 0.25 * shimmer);
                brightness = (bulb ? 1.05 + shimmer * 0.98 : coolSpark * 0.56) * grown;
            }
        `,
        fragmentShader: `
            uniform sampler2D glowMap;
            varying vec3 tint;
            varying float brightness;
            varying float lantern;

            void main() {
                vec2 p = gl_PointCoord - 0.5;
                float d = dot(p, p);
                float alpha = texture2D(glowMap, gl_PointCoord).a;
                float halo = exp(-d * 22.) * 0.21 + exp(-d * 180.) * 0.89;
                gl_FragColor = vec4(tint, mix(alpha, halo, lantern) * brightness);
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
    bakeCanopyLight(canopy.foliage.geometry, garland.lanterns);
    let sweepProgress = 1;
    const topper = createTopper();
    const pool = createLightPool(8.8, 7.0, giftFloorY, 0xb74979, 0.52);
    const warmPool = createLightPool(5.8, 4.4, giftFloorY + 0.009, 0xff985d, 0.74);
    const warmCore = createLightPool(2.8, 2.3, giftFloorY + 0.018, 0xffd69d, 0.61);
    const footlights = createFootlights();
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
            if (sproutNeedles) {
                shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `
                    #include <color_vertex>
                    // Cool skylight on the left and a soft rose rim from the aurora.
                    vec3 branch = mat3(modelMatrix) * vec3(needleRoot.x, 0.0, needleRoot.z);
                    vec3 facing = branch / max(length(branch), 0.06);
                    float rim = pow(abs(facing.x), 3.0);
                    vec3 light = mix(vec3(0.20, 0.47, 0.74), vec3(0.81, 0.40, 0.45), 0.5 + 0.5 * facing.x);
                    vColor.rgb += light * rim * vColor.g * 0.47;
                    vColor.rgb *= 1.0 + 0.085 * facing.x;
                `);
            }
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
        const tiers = compact ? 14 : 17;
        const positions = [];
        const roots = [];
        const foliageColors = [];
        const anchors = [];
        const needleTriangles = [];
        const dark = new THREE.Color(0x03130d);
        const green = new THREE.Color(0x0e4b29);
        const fresh = new THREE.Color(0x5fab48);
        const frostGreen = new THREE.Color(0x99c1a0);
        const rootColor = new THREE.Color();
        const tipColor = new THREE.Color();
        let seed = 63921;

        function random() {
            seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
            return seed / 4294967296;
        }

        function growTwig(x, y, z, tipX, tipY, tipZ, count, needleLength, exposure, frostLoad) {
            const dx = tipX - x;
            const dy = tipY - y;
            const dz = tipZ - z;
            const length = Math.max(0.001, Math.hypot(dx, dz));
            const alongX = dx / length;
            const alongZ = dz / length;
            const acrossX = -alongZ;
            const acrossZ = alongX;
            const tilt = THREE.MathUtils.clamp(dy / length, -0.9, 0.9);
            const stem = 0.003 + Math.min(0.009, length * 0.015);
            positions.push(x + acrossX * stem, y, z + acrossZ * stem, x - acrossX * stem, y, z - acrossZ * stem, tipX, tipY, tipZ);
            roots.push(x, y, z, x, y, z, x, y, z);
            foliageColors.push(dark.r, dark.g, dark.b, dark.r, dark.g, dark.b, green.r, green.g, green.b);
            const maturity = 0.68 + random() * 0.35;
            const lift = 0.17 + random() * 0.21;
            const bank = random() * 0.64 - 0.32;
            for (let i = 0; i < count; i++) {
                const t = 0.026 + 0.968 * (i + random()) / count;
                const side = i % 2 ? -1 : 1;
                // Two combs of needles sweep forward, with short upright new shoots.
                // A whole spray shares one tilt, so individual needles read as a branch.
                const upright = i % 5 === 2;
                const span = needleLength * (1.04 - 0.33 * t * t) * (0.83 + random() * 0.31);
                const fan = span * (upright ? 0.18 : 0.87 - 0.43 * t + random() * 0.16) * side;
                const forward = span * (0.35 + 0.56 * t + 0.22 * random());
                const rise = span * (upright ? 0.55 + 0.19 * random() : lift + random() * 0.18) + fan * bank;
                const baseX = x + dx * t;
                const baseY = y + dy * t;
                const baseZ = z + dz * t;
                const needleX = baseX + acrossX * fan + alongX * forward;
                const needleY = baseY + rise + tilt * forward;
                const needleZ = baseZ + acrossZ * fan + alongZ * forward;
                const width = Math.min(0.012, span * (0.061 + random() * 0.036)) * (compact ? 1.17 : 1);
                // Rotate the blade width across its length, rather than along the fan.
                const widthX = width * (acrossX * forward - alongX * fan) / span;
                const widthZ = width * (acrossZ * forward - alongZ * fan) / span;
                const twist = width * (0.33 + 0.54 * random()) * side;
                needleTriangles.push(positions.length / 9);
                positions.push(
                    baseX + widthX, baseY + twist, baseZ + widthZ,
                    baseX - widthX, baseY - twist, baseZ - widthZ,
                    needleX, needleY, needleZ
                );
                roots.push(baseX, baseY, baseZ, baseX, baseY, baseZ, baseX, baseY, baseZ);
                // Snow collects in patches on the upper face of each spray.
                const frost = Math.max(0, frostLoad + 0.33 * t + 0.21 * random() - 0.50);
                rootColor.copy(dark).lerp(green, 0.17 + exposure * 0.51 + random() * 0.12);
                tipColor.copy(green).lerp(fresh, 0.05 + exposure * 0.37 + t * 0.18 + random() * 0.21);
                tipColor.multiplyScalar(maturity + (upright ? 0.21 : 0));
                rootColor.lerp(frostGreen, Math.min(0.12, frost * 0.15));
                tipColor.lerp(frostGreen, Math.min(0.60, frost * 0.74));
                foliageColors.push(rootColor.r * 1.38, rootColor.g * 1.32, rootColor.b * 1.32,
                    rootColor.r, rootColor.g, rootColor.b, tipColor.r, tipColor.g, tipColor.b);
                if (i % 3 === 0) anchors.push(needleX, needleY + 0.006, needleZ);
            }
        }

        // Stagger the whorls and let the branchlets rise off their parent boughs.
        for (let row = 0; row < tiers; row++) {
            const height = 0.069 + (row / (tiers - 1)) * 0.912;
            const circumference = 1 - height;
            const boughCount = Math.round(6 + circumference * (compact ? 18 : 22));
            const boughY = (height - 0.5) * treeHeight;
            for (let branch = 0; branch < boughCount; branch++) {
                const angle = row * 2.39996 + (branch + random() * 0.72) / boughCount * Math.PI * 2;
                const alongX = Math.cos(angle);
                const alongZ = Math.sin(angle);
                const acrossX = -alongZ;
                const acrossZ = alongX;
                const skirt = 0.96 + 0.053 * Math.cos(row * Math.PI * 0.76);
                const extent = treeRadius * circumference ** 0.91 * skirt * (0.86 + random() * 0.22);
                const start = extent * (0.29 + random() * 0.18);
                const length = extent - start;
                const y = boughY + (random() - 0.5) * 0.11;
                const droop = 0.32 * circumference + random() * 0.14;
                const turn = (random() - 0.5) * extent * 0.14;
                const needleLength = 0.042 + 0.096 * circumference ** 0.36;
                const snow = Math.pow(random(), 4) * 0.81;
                growTwig(
                    alongX * start, y + droop * 0.55, alongZ * start,
                    alongX * extent + acrossX * turn, y - droop * 0.58, alongZ * extent + acrossZ * turn,
                    compact ? 18 : 23, needleLength, 0.52, snow * 0.4
                );
                const pairs = Math.round((compact ? 4 : 5) + 5 * circumference);
                for (let pair = 0; pair < pairs; pair++) {
                    const fraction = 0.18 + pair / pairs * 0.84;
                    for (const side of [-1, 1]) {
                        const t = Math.min(0.985, fraction + (random() - 0.5) * 0.095);
                        const origin = start + length * t;
                        const originY = y + droop * (0.55 - t * 1.17);
                        const sprig = 0.042 + length * (1 - t) ** 0.72 * (0.54 + random() * 0.21);
                        const lateral = sprig * side * (0.55 + random() * 0.34);
                        const radial = origin + sprig * (0.47 + random() * 0.27);
                        growTwig(
                            alongX * origin + acrossX * turn * t, originY, alongZ * origin + acrossZ * turn * t,
                            alongX * radial + acrossX * (lateral + turn * t), originY + sprig * (0.04 + random() * 0.19),
                            alongZ * radial + acrossZ * (lateral + turn * t),
                            Math.round((compact ? 11 : 15) + (compact ? 16 : 22) * sprig), needleLength * (0.90 + random() * 0.22), t,
                            snow * (0.32 + t * 0.74) + random() ** 5 * 0.28
                        );
                    }
                }
                // Upturned shoots at the tips break up the triangular outline.
                const tip = extent + needleLength * 0.78;
                growTwig(
                    alongX * extent + acrossX * turn, y - droop * 0.58, alongZ * extent + acrossZ * turn,
                    alongX * tip + acrossX * turn, y - droop * 0.58 + needleLength * 0.54,
                    alongZ * tip + acrossZ * turn, compact ? 16 : 22, needleLength * 0.89, 0.98, snow + 0.13
                );
            }
        }

        // Short growth fills the spaces between the long, outward-drooping boughs.
        // More of these shoots are visible high in the crown, near the central leader.
        for (let row = 0; row < tiers - 1; row++) {
            const level = 0.064 + (row + 0.51) * 0.91 / (tiers - 1);
            const down = Math.max(0.01, 1 - level);
            const reach = treeRadius * down ** 0.93;
            const whorl = Math.round(8 + 9 * down);
            const length = 0.078 + 0.058 * down;
            for (let sprig = 0; sprig < whorl; sprig++) {
                const angle = (sprig + random() * 0.45) * Math.PI * 2 / whorl - row * 1.85;
                const x = Math.sin(angle), z = Math.cos(angle);
                const y = (level - 0.5) * treeHeight - down * 0.17 + (random() - 0.5) * 0.18;
                const span = reach * (0.69 + 0.18 * random()) + 0.037;
                const pitch = 0.056 + random() * 0.115 - down * 0.24;
                const depth = span * 0.32;
                const frost = random() ** 4 * 0.47;
                growTwig(x * depth, y, z * depth, span * x, y + pitch, span * z,
                    compact ? 16 : 21, length, 0.47, frost);
                for (let k = 0; k < 4; k++) {
                    const t = 0.33 + 0.135 * k;
                    const radial = depth + (span - depth) * t;
                    const fork = (span - radial) * 0.46 + length * 0.49;
                    const side = k % 2 ? 1 : -1;
                    const rise = y + pitch * t + 0.022 + 0.11 * random();
                    growTwig(x * radial, y + pitch * t, z * radial,
                        x * (radial + fork) + z * fork * side, rise, z * (radial + fork) - x * fork * side,
                        compact ? 11 : 16, length, 0.61, frost);
                }
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('needleRoot', new THREE.Float32BufferAttribute(roots, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(foliageColors, 3));
        const foliage = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
            vertexColors: true, side: THREE.DoubleSide, transparent: true
        }));
        foliage.renderOrder = -1;

        // A recessed core fills small openings without turning the silhouette into a cone shell.
        const profile = [];
        for (let row = 0; row <= 30; row++) {
            const height = row / 30;
            const width = treeRadius * (1 - height) ** 1.07 * (0.40 + 0.07 * Math.sin(height * 32));
            profile.push(new THREE.Vector2(width, (height - 0.5) * treeHeight + (1 - height) * 0.24));
        }
        const core = new THREE.Mesh(
            new THREE.LatheGeometry(profile, 35),
            new THREE.MeshLambertMaterial({ color: 0x071715, emissive: 0x091b20, emissiveIntensity: 0.3, transparent: true })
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
        return { group, foliage, anchors, needleAnchors: { roots: budPositions, tips: tipPositions, treeHeight, treeRadius, growthProfile } };
    }

    // The boughs and cable turn together. Bake skylight occlusion and the short
    // falloff around each real lamp once, instead of drawing hundreds of lights.
    function bakeCanopyLight(geometry, lanterns) {
        const positions = geometry.attributes.position.array;
        const colors = geometry.attributes.color.array;
        const n = 80, plane = n * n;
        const cells = new Float32Array(n * plane);
        const warmth = new Float32Array(cells.length);
        const density = new Float32Array(cells.length);
        const perUnit = 12;
        const grid = (x, y, z) => Math.round(x * perUnit + 40)
            + Math.round(y * perUnit + 40) * n + Math.round(z * perUnit + 40) * plane;
        for (let i = 0; i < positions.length; i += 9) {
            const mid = grid((positions[i] + positions[i + 6]) * 0.5,
                (positions[i + 1] + positions[i + 7]) * 0.5, (positions[i + 2] + positions[i + 8]) * 0.5);
            cells[mid] += 1;
        }
        // Filter all three axes so shadows follow sprays rather than voxel edges.
        for (const axis of [1, n, plane]) {
            for (let i = plane; i < cells.length - plane; i++) {
                density[i] = 0.25 * (cells[i - axis] + cells[i + axis]) + 0.5 * cells[i];
            }
            cells.set(density);
        }
        for (let j = 0; j < lanterns.length; j += 3) {
            const x = lanterns[j], y = lanterns[j + 1], z = lanterns[j + 2];
            const center = grid(x, y, z);
            const dx = Math.round(x * perUnit) - x * perUnit;
            const dy = Math.round(y * perUnit) - y * perUnit;
            const dz = Math.round(z * perUnit) - z * perUnit;
            for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) {
                const d2 = (a + dx) ** 2 + (b + dy) ** 2 + (c + dz) ** 2;
                warmth[center + a + b * n + c * plane] += Math.exp(-d2 * 0.55) * 0.66;
            }
        }
        for (let i = 0; i < colors.length; i += 3) {
            const x = positions[i], y = positions[i + 1], z = positions[i + 2];
            const air = grid(x, y, z);
            const cover = cells[air] * 0.42 + cells[air + n] + cells[air + 2 * n] * 0.82
                + cells[air + 4 * n] * 0.48 + cells[air + 6 * n] * 0.24;
            const sky = 0.34 + 1.04 / (1 + cover * 0.084);
            const bounce = Math.min(1.15, warmth[air]) * (0.41 + 0.59 * sky);
            const green = colors[i + 1];
            colors[i] = colors[i] * sky + bounce * green * 0.83;
            colors[i + 1] = green * (sky + bounce * 0.32);
            colors[i + 2] = colors[i + 2] * (sky * 1.07 + bounce * 0.03) + 0.018;
        }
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
        const turns = 7.25;
        const tau = Math.PI * 2;
        for (let i = 0; i <= 480; i++) {
            const height = i / 480;
            const angle = height * tau * turns;
            const radius = treeRadius * (1 - height) ** 0.93 * (0.934 + 0.021 * Math.sin(angle * 3 + height * 7)) + 0.049;
            const drape = 0.056 * (1 - height) * Math.cos(angle * 4 + height * 3);
            const tuck = 0.86 + 0.14 * THREE.MathUtils.smoothstep(height, 0, 0.043);
            path.push(new THREE.Vector3(
                Math.cos(angle) * radius * tuck, (height - 0.5) * treeHeight + 0.25 * (1 - height) + drape,
                Math.sin(angle) * radius * tuck
            ));
        }
        const curve = new THREE.CatmullRomCurve3(path);
        // Use arc length so the bulbs stay evenly spaced as the loops tighten.
        curve.arcLengthDivisions = 1160;
        const lanterns = [], lanternColors = [], lanternCoordinates = [];
        const bulbCount = Math.round(curve.getLength() / 0.095);
        for (let i = 0; i <= bulbCount; i++) {
            const turn = curve.getUtoTmapping(i / bulbCount);
            const bulb = curve.getPoint(turn);
            lanterns.push(bulb.x, bulb.y - 0.012, bulb.z);
            lanternCoordinates.push(1 - turn);
            const tint = i % 19 === 0 ? rose : i % 14 === 0 ? frost : i % 3 === 0 ? snowWhite : amber;
            lanternColors.push(tint.r, tint.g, tint.b);
        }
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
                            float wake = wireSpark * (1.0 - smoothstep(0.008, 0.115, behind));
                            vec3 tracer = mix(vec3(1.32, 1.14, 0.85), vec3(1.15, 0.72, 0.28),
                                smoothstep(0.002, 0.031, behind));
                            diffuseColor.rgb = mix(diffuseColor.rgb, tracer, wake);
                            diffuseColor.a *= lit * (1.0 + 0.57 * wake);
                        }
                        #include <alphatest_fragment>
                    `);
            };
        }
        const wire = new THREE.MeshBasicMaterial({
            color: 0xdeaa60, transparent: true, opacity: 0.64, depthWrite: false
        });
        lightAlongWire(wire);
        const tube = new THREE.TubeGeometry(curve, segments, 0.007, tubeSides, false);
        tube.setAttribute('wireCoordinate', tubeCoordinates);
        group.add(new THREE.Mesh(tube, wire));

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(lanterns, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(lanternColors, 3));
        geometry.setAttribute('wireCoordinate', new THREE.Float32BufferAttribute(lanternCoordinates, 1));
        const dimmer = { value: 1 };
        const lights = new THREE.ShaderMaterial({
            uniforms: { wireFront, wireSpark, dimmer, elapsed: uniforms.elapsed, pixelScale: uniforms.pixelScale },
            vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: `
                attribute float wireCoordinate;
                uniform float wireFront, wireSpark, pixelScale, elapsed, dimmer;
                varying vec3 glow;
                varying float flare;
                void main() {
                    float seed = fract(wireCoordinate * 1951.76);
                    float flicker = sin(seed * 61.4 + elapsed * (1.7 + seed));
                    float behind = wireFront - wireCoordinate;
                    float power = smoothstep(-0.001, 0.002, behind);
                    power *= 0.70 + 0.24 * seed + 0.08 * flicker;
                    float tracer = wireSpark * exp(-abs(behind) * 21.0) * smoothstep(-0.002, 0., behind);
                    power += 1.14 * tracer;
                    flare = smoothstep(0.83, 1.0, seed) * smoothstep(0.0, 1.0, flicker);
                    vec4 eye = modelViewMatrix * vec4(position, 1.0);
                    // Several bulbs overlap where the cable turns away from the viewer.
                    vec3 tangent = normalize(mat3(modelViewMatrix) * vec3(-position.z, 0., position.x));
                    float edge = smoothstep(0.70, 1., abs(dot(tangent, normalize(eye.xyz))));
                    glow = color * (dimmer * power * (1.0 - 0.40 * edge));
                    float bulbSize = (0.30 + seed * 0.15 + tracer * 0.27) * (1.0 - 0.31 * edge);
                    gl_PointSize = clamp(bulbSize * pixelScale / max(1.0, -eye.z), 2.0, 68.0);
                    gl_Position = projectionMatrix * eye;
                }`,
            fragmentShader: `
                varying vec3 glow;
                varying float flare;
                void main() {
                    vec2 p = gl_PointCoord - 0.5;
                    float d = dot(p, p);
                    float glass = 1.0 - smoothstep(0.0017, 0.0075, d);
                    float halo = 0.23 * exp(-d * 24.0) + 0.31 * exp(-d * 94.0);
                    float ray = exp(-100.0 * min(abs(p.x), abs(p.y))) * exp(-d * 13.0);
                    float intensity = glass + halo + 0.82 * flare * ray;
                    vec3 tint = glow * (intensity + glass * vec3(0.20, 0.23, 0.31));
                    float coverage = min(1.0, max(tint.r, max(tint.g, tint.b)));
                    gl_FragColor = vec4(tint / max(coverage, 0.0001), coverage);
                }`
        });
        group.add(new THREE.Points(geometry, lights));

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
            wire.opacity = 0.64 * treeLight;
            dimmer.value = treeLight;
            // The wire ends 0.25 units above the skirt. Track the same vertical
            // distance as the needles, accounting for their unfolding time.
            const travel = growthProfile.descent * (1 - 0.25 / treeHeight);
            const front = (progress - 0.038 * (1 - Math.exp(-progress / 0.052))) / travel;
            wireFront.value = front;
            const pulse = THREE.MathUtils.smoothstep(front, 0, 0.02) *
                (1 - THREE.MathUtils.smoothstep(front, 0.994, 1.035));
            wireSpark.value = pulse;
            tip.visible = pulse > 0.001;
            if (tip.visible) {
                curve.getPoint(1 - THREE.MathUtils.clamp(front, 0, 1), tip.position);
                const shimmer = 0.94 + 0.06 * Math.sin(front * turns * Math.PI * 4);
                tip.material.opacity = pulse * shimmer * treeLight;
                tip.scale.setScalar(0.49 + 0.12 * pulse);
            }
        }
        return { group, update, curve, lanterns };
    }

    function createTopper() {
        const group = new THREE.Group();
        group.position.set(0, treeHeight / 2 + 0.36, 0.16);
        scene.add(group);

        // One non-indexed mesh keeps the planar cuts sharp, independent of
        // resolution. The rolled setting, crown and centre stone share a draw.
        const vertices = [], materials = [];
        const gold = 0, crystal = 1, centre = 2;
        function triangle(a, b, c, finish) {
            vertices.push(...a, ...b, ...c);
            materials.push(finish, finish, finish);
        }
        function ring(tip, valley, high, low = high, phase = 0) {
            return Array.from({length:10}, (_,i) => {
                const angle = Math.PI * (0.5 + (i + phase) / 5);
                const r = i % 2 ? valley : tip;
                return [r * Math.cos(angle), r * Math.sin(angle), i % 2 ? low : high];
            });
        }
        function band(inside, outside, finish) {
            for (let i = 0; i < 10; i++) {
                const j = (i + 1) % 10;
                triangle(inside[i], outside[i], outside[j], finish);
                triangle(inside[i], outside[j], inside[j], finish);
            }
        }

        // Narrow champagne-gold bezel around the glass, with a recessed groove.
        const rim = ring(.357,.161,.032);
        let previous = rim;
        for (const [radius,z] of [[.365,.040],[.374,.041],[.380,.036],
            [.387,.040],[.397,.039],[.405,.031],[.405,-.016],[.388,-.031],[.33,-.043]]) {
            const next = ring(radius,radius*.451,z);
            band(previous,next,gold);
            previous = next;
        }
        // Five kite-shaped arms cut into a sloped table and two triangular
        // shoulders. Their edges meet under the bezel of the central jewel.
        const shoulder = ring(.277,.140,.089,.072);
        const table = ring(.155,.088,.130,.108);
        const seat = ring(.068,.068,.135);
        band(shoulder,rim,crystal);
        band(table,shoulder,crystal);
        band(seat,table,crystal);
        const lip = ring(.061,.061,.144);
        const stone = ring(.055,.055,.143);
        band(lip,seat,gold);
        band(stone,lip,gold);
        const crown = ring(.026,.026,.167,.167,.5);
        for (let i=0;i<10;i++) {
            const j=(i+1)%10;
            triangle(crown[i],stone[i],stone[j],centre);
            triangle(crown[i],stone[j],crown[j],centre);
            triangle([0,0,.169],crown[i],crown[j],centre);
            triangle([0,0,-.08],previous[j],previous[i],gold);
        }
        const shell = new THREE.BufferGeometry();
        shell.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
        shell.setAttribute('finish',new THREE.Float32BufferAttribute(materials,1));
        shell.computeVertexNormals();
        const bary = new Float32Array(vertices.length);
        for (let i = 0; i < materials.length; i++) bary[3*i + i%3] = 1;
        shell.setAttribute('corner',new THREE.Float32BufferAttribute(bary,3));
        const setting = new THREE.ShaderMaterial({
            transparent:true,
            uniforms: { village: {value:village}, opacity: {value:0}, elapsed: uniforms.elapsed },
            vertexShader: `
                attribute float finish;
                attribute vec3 corner;
                varying float surface;
                varying vec3 eye, facet, local, edges;
                void main() {
                    vec4 view = modelViewMatrix * vec4(position,1.);
                    eye = -view.xyz;
                    facet = normalMatrix * normal;
                    local = position;
                    edges = corner;
                    surface = finish;
                    gl_Position = projectionMatrix * view;
                }`,
            fragmentShader: `
                uniform sampler2D village;
                uniform float opacity, elapsed;
                varying float surface;
                varying vec3 eye, facet, local, edges;
                // The same reflected sky and windows as the glass ornaments.
                vec3 room(vec3 ray) {
                    vec2 uv = vec2(.5,.46) + ray.xy * vec2(.48,.45);
                    vec3 sky = texture2D(village,uv,1.).rgb;
                    float key = pow(max(0.,dot(ray,normalize(vec3(-.68,.6,.57)))),9.);
                    float warm = pow(max(0.,dot(ray,normalize(vec3(.38,-.87,.47)))),8.);
                    float panel = exp(-abs(ray.x+.25*ray.y-.60)*14.);
                    return sky*.86 + vec3(1.,.95,.88)*key + vec3(1.,.63,.29)*warm
                         + vec3(.87,.93,1.)*panel;
                }
                void main() {
                    vec3 n = normalize(facet);
                    vec3 v = normalize(eye);
                    vec3 r = reflect(-v,n);
                    vec3 sky = room(r);
                    float fresnel = pow(1.-clamp(dot(n,v),0.,1.),3.);
                    vec3 color;
                    vec3 dist = edges/max(fwidth(edges),vec3(.0001));
                    float bevel = 1. - smoothstep(.0,.7,min(dist.x,min(dist.y,dist.z)));
                    if(surface < .5) {
                        vec3 tint = vec3(1.,.76,.46);
                        float band = .5+.5*cos(22.*local.x+13.*local.y+4.*r.x);
                        color = tint * (vec3(.22+.13*r.y)+sky*.96+fresnel*.35+.36*band);
                        color += vec3(1.,.89,.65)*.65*pow(max(0.,r.z),18.);
                    } else {
                        // Fold a refracted ray at the pavilion behind each arm.
                        // The cool sky enters at the edges, with a warm return from
                        // the gold backing. No framebuffer grab or extra render pass.
                        vec3 ray = refract(-v,n,.64);
                        vec2 hit = local.xy + ray.xy * (.08+local.z)/max(.1,-ray.z);
                        float arc = atan(hit.x,hit.y);
                        float cut = floor(arc*1.5915494+.5)*.62831853;
                        vec3 back = normalize(vec3(sin(cut),cos(cut),.91));
                        vec3 bounce = reflect(ray,back);
                        // Local curvature and the polished metal beneath the crown
                        // break up the large facets with bands of reflected light.
                        bounce = normalize(bounce + 1.1*vec3(hit,0.) + .54*r);
                        vec3 inner = room(bounce);
                        float amber = .61+.39*sin(5.*cut+1.4+2.*bounce.y);
                        float centre = step(1.5,surface);
                        vec3 dye = mix(vec3(.36,.79,1.),vec3(1.,.56,.15),amber);
                        dye = mix(dye,vec3(.24,.6,1.),centre*.8);
                        float streak = exp(-12.*abs(bounce.y-.37*bounce.x+.1));
                        vec2 uv = mat2(.8,-.6,.6,.8)*hit;
                        float line = uv.x*4.8+uv.y*2.6-.28*r.x+.33*bounce.x;
                        float glimmer = exp(-16.*abs(fract(line)-.5));
                        float glint = pow(.5+.5*sin(line*6.28),2.);
                        float caustic = .55+.45*cos(10.*arc+2.5*length(hit));
                        vec3 fire = dye * (.14+.62*inner+.53*streak+.38*glint+.16*caustic);
                        color = fire + sky*(.37+.18*fresnel);
                        color += vec3(1.,.62,.21) * (.12+.23*caustic) * (1.-centre);
                        color += vec3(.79,.95,1.) * (glimmer*.66+.065*centre);
                        color = 1.32 * color / (color + .73) * (.86+.40*glint);
                        color += vec3(1.,.93,.77) * bevel * (.085+.29*glint);
                        color += vec3(1.,.74,.44) * (.075+.035*sin(elapsed*1.15))
                               * (1.-smoothstep(.01,.28,length(local.xy)));
                    }
                    gl_FragColor = vec4(color,opacity);
                }`
        });
        setting.extensions.derivatives = true;
        const gem = new THREE.Mesh(shell,setting);
        group.add(gem);
        // A turned gold ferrule tucks into the red bow.
        const profile = [[.038,-.35],[.044,-.28],[.052,-.267],[.05,-.253],
            [.032,-.244],[.026,-.22],[.037,-.209],[.043,-.204],[.042,-.196],
            [.03,-.19],[.025,-.135]].map(([x,y])=>new THREE.Vector2(x,y));
        const socket = new THREE.Mesh(new THREE.LatheGeometry(profile,32),
            new THREE.MeshPhongMaterial({color:0x835127,specular:0xffdf9f,shininess:66,transparent:true}));
        socket.scale.set(.76,1,.76);
        socket.position.z = -.038;
        group.add(socket);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: glowMap, color: 0xffae54, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        }));
        glow.position.z = -0.14;
        glow.scale.setScalar(1.56);
        glow.renderOrder = 1;
        group.add(glow);
        group.userData = {gem, glow, socket};
        return group;
    }

    function createFootlights() {
        // One horizontal decal anchors the rotating presents to the ice.
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1024;
        const ctx = canvas.getContext('2d');
        ctx.translate(512, 512);
        const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 465);
        shadow.addColorStop(0, 'rgba(20,8,17,0.85)');
        shadow.addColorStop(0.58, 'rgba(30,10,22,0.72)');
        shadow.addColorStop(0.91, 'rgba(57,17,28,0.32)');
        shadow.addColorStop(1, 'rgba(57,17,28,0)');
        ctx.fillStyle = shadow;
        ctx.fillRect(-512, -512, 1024, 1024);
        for (const radius of [424, 440]) {
            ctx.strokeStyle = radius === 424 ? 'rgba(255,198,137,0.80)' : 'rgba(255,178,154,0.43)';
            ctx.lineWidth = radius === 424 ? 2.6 : 1.5;
            ctx.shadowColor = '#ff9968';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        for (let i = 0; i < 120; i++) {
            ctx.rotate(Math.PI / 60);
            ctx.fillStyle = i % 5 === 0 ? '#fff0c0' : '#f7bd92';
            ctx.beginPath();
            ctx.arc(432, 0, i % 5 === 0 ? 3.4 : 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
        const size = treeRadius * 2.9;
        const foot = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false
        }));
        foot.rotation.x = -Math.PI / 2;
        foot.position.y = giftFloorY + 0.02;
        foot.renderOrder = -1.7;
        scene.add(foot);
        return foot;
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
        const starLight = THREE.MathUtils.smoothstep(p, 0.015, 0.2) * treeLight;
        const { gem, glow, socket } = topper.userData;
        gem.material.uniforms.opacity.value = socket.material.opacity = starLight;
        gem.rotation.set(.25, -.115 + .095 * Math.sin(time * .42), -.024);
        glow.material.opacity = starLight * (0.21 + Math.sin(time * 1.7) * 0.025);
        footlights.material.opacity = ground;
        pool.material.opacity = (keepAmbient ? 0.65 + 0.35 * ground : ground) * (0.49 + Math.sin(time * 0.8) * 0.05);
        warmPool.material.opacity = (keepAmbient ? 0.26 + 0.74 * ground : ground) * (0.39 + treeLight * 0.34);
        warmCore.material.opacity = (keepAmbient ? 0.20 + 0.80 * ground : ground) * (0.3 + treeLight * 0.31);
        snow.mesh.material.opacity = 0.51 * (keepAmbient ? 1 : THREE.MathUtils.smoothstep(p, 0.50, 1));
    }

    return {
        needleAnchors: canopy.needleAnchors,
        garlandPath: garland.curve,
        topperCenter: topper.position.clone(),
        setOpeningReveal(growth, keepWinterAmbient = false, progress = growth) {
            sweepProgress = progress;
            garland.group.visible = sweepProgress > 0;
            const p = THREE.MathUtils.clamp(growth, 0, 1);
            if (p === openingUniforms.openingReveal.value && keepAmbient === keepWinterAmbient) return;
            openingUniforms.openingReveal.value = p;
            keepAmbient = keepWinterAmbient;
            const visible = p > 0;
            points.visible = topper.visible = visible;
            canopy.group.visible = footlights.visible = visible;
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
            garland.update(sweepProgress, treeLight);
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
