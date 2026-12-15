/* Christmas ornaments for the winter scene, shared by its tree and scatter modes. */
function loadWinterReflection(THREE) {
    return new THREE.TextureLoader().loadAsync('winter-art/lake.webp');
}

function createWinterDecor(THREE, scene, config, needleAnchors, village, garlandPath) {
    const compact = config.particleCount < 8500;
    const outsideGiftCount = 19;
    const giftCount = 33;
    const baubleCount = 96;
    const bowCount = 15;
    // Rest the presents on the illuminated ice plane in winter-particles.
    const floorY = (config.giftFloorY ?? -config.treeHeight / 2 - 0.25) + 0.02;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const root = new THREE.Group();
    root.name = 'winter-decorations';
    scene.add(root);

    const brass = reflectiveFinish(true);
    const baubleMaterial = reflectiveFinish(false);
    const satinMaterial = velvetFinish(true);

    const batches = [];
    function instanced(geometry, material, count) {
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        root.add(mesh);
        batches.push(mesh);
        return mesh;
    }

    const giftParts = createWinterGifts(THREE, giftCount, compact, instanced, part);
    const knots = instanced(createKnotGeometry(), velvetFinish(false), bowCount);
    const sphere = new THREE.SphereGeometry(1, compact ? 16 : 24, compact ? 12 : 18);
    // Mismatched heirloom baubles alternate between satin pearls and silvered glass.
    const coatings = [0.96, 0.66, 0.42, 0.19, 0.72, 0.9, 1, 0.58, 0.15, 0.86];
    const gloss = Float32Array.from({ length: baubleCount }, (_, i) => coatings[i % coatings.length]);
    sphere.setAttribute('finish', new THREE.InstancedBufferAttribute(gloss, 1));
    const baubles = instanced(sphere, baubleMaterial, baubleCount);
    const caps = instanced(createCapGeometry(), brass, baubleCount);
    const eyelets = instanced(new THREE.TorusGeometry(0.14, 0.026, 4, 10), brass, baubleCount);
    const wires = instanced(createWireGeometry(), new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false
    }), baubleCount);
    const up = new THREE.Vector3(0, 1, 0);
    const bows = instanced(createSatinGeometry('bow'), satinMaterial, bowCount);
    const tails = instanced(createSatinGeometry('tails'), satinMaterial, bowCount - 1);
    const shadowMaterial = new THREE.MeshBasicMaterial({
        color: 0x130718, map: createShadowMap(), transparent: true,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1
    });
    const shadowGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const shadows = instanced(shadowGeometry, shadowMaterial, giftCount);
    shadows.renderOrder = -1;
    // Multiply only the tree already drawn in WebGL. Preserve the alpha of the
    // transparent canvas so a hanging ornament can't cast a halo into the sky.
    const contact = instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
        color: 0x000000, map: shadowMaterial.map, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
    }), baubleCount + bowCount);
    contact.renderOrder = -1;

    const jewelColors = [0xd31043, 0xe5933f, 0xf66e9a, 0xffd5ce, 0x9b0d38, 0xf1b966, 0x221321, 0xed568e, 0xffead2, 0xb91850];
    const scratch = new THREE.Object3D();
    const rotation = new THREE.Euler();
    const goalOrientation = new THREE.Quaternion();
    const worldMatrix = new THREE.Matrix4();
    const goal = new THREE.Vector3();
    const cloudGoal = new THREE.Vector3();

    function createKnotGeometry() {
        // A soft, gathered wrap with rounded corners, narrower against the loops.
        const knot = new THREE.SphereGeometry(0.5, 20, 14);
        const p = knot.attributes.position;
        const round = v => Math.sign(v) * 0.5 * Math.pow(2 * Math.abs(v), 0.59);
        for (let i = 0; i < p.count; i++) {
            const x = round(p.getX(i)), y = round(p.getY(i)), z = round(p.getZ(i));
            const crease = 0.05 * Math.cos(12 * x + 2 * y);
            p.setXYZ(i, x * (1 - 0.43 * y * y), y - 0.09 * x, z * (1 + crease));
        }
        knot.computeVertexNormals();
        return knot;
    }

    function createSatinGeometry(style) {
        const positions = [], tones = [], indices = [];
        const crossSteps = compact ? 6 : 10;

        // Loft each wrap and bow from a strip with broad, smooth fabric folds.
        function strip(steps, slice) {
            const start = positions.length / 3;
            for (let row = 0; row <= steps; row++) {
                for (let col = 0; col <= crossSteps; col++) {
                    const u = col * 2 / crossSteps - 1;
                    const selvedge = col === 0 || col === crossSteps;
                    const weave = selvedge ? 1.12 : 0.86 + 0.13 * (1 - u * u);
                    const tuck = style === 'bow' ? Math.sin(Math.PI * row / steps) : row / steps;
                    const tone = weave * (0.51 + 0.49 * Math.min(1, tuck * 3.5));
                    positions.push(...slice(row / steps, u, row));
                    tones.push(tone, tone, tone);
                }
            }
            for (let row = 0; row < steps; row++) {
                for (let col = 0; col < crossSteps; col++) {
                    const a = start + row * (crossSteps + 1) + col;
                    const b = a + crossSteps + 1;
                    indices.push(a, b, a + 1, a + 1, b, b + 1);
                }
            }
        }

        for (const side of [-1, 1]) {
            if (style === 'bow') {
                // A continuous loop, pleated at the centre and rolled over at the edge.
                strip(compact ? 13 : 22, (t, u) => {
                    const angle = t * Math.PI;
                    const width = Math.sin(angle);
                    const pleat = 0.09 * Math.cos(2.5 * Math.PI * u) * (1 - width);
                    const rim = 0.14 * Math.cos(1.4 * Math.PI * u) * width;
                    return [
                        side * (0.06 + width * (0.95 - u * u * 0.06)),
                        0.095 * width + u * (0.11 + 0.33 * width) + 0.06 * Math.sin(angle * 2),
                        0.30 * Math.sin(angle * 2) + pleat + rim - 0.13 * u * u
                    ];
                });
                continue;
            }
            if (style === 'tails') {
                strip(compact ? 9 : 14, (t, u) => {
                    const notch = t ** 7 * (1 - Math.abs(u)) * 0.18;
                    const flare = 0.13 + t * 0.07;
                    return [
                        side * (0.046 + t * 0.54 + 0.14 * Math.sin(t * 4.8) + u * flare),
                        -0.09 - t * (1.04 + side * 0.13) + notch + u * 0.04,
                        0.13 * Math.sin(t * 6.1 - u * 0.5) + 0.44 * t + 0.052 * u * u
                    ];
                });
                continue;
            }
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        return geometry;
    }

    function createCapGeometry() {
        const foil = new THREE.CylinderGeometry(0.34, 0.43, 0.27, compact ? 16 : 32, 1, false);
        const position = foil.getAttribute('position');
        for (let i = 0; i < position.count; i++) {
            const x = position.getX(i), z = position.getZ(i);
            const flute = 1 + 0.081 * Math.cos((compact ? 8 : 16) * Math.atan2(x, z));
            position.setX(i, x * flute);
            position.setZ(i, z * flute);
        }
        foil.computeVertexNormals();
        return foil;
    }

    function createWireGeometry() {
        // Fine champagne-gold wire, shaded where the upper end meets the needles.
        const wire = new THREE.CylinderGeometry(0.0024, 0.0042, 1, 5, 2, true).translate(0, 0.5, 0);
        const p = wire.attributes.position;
        const shades = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
            const t = p.getY(i);
            const shade = 0.74 - 0.55 * t * t + 0.10 * Math.sin(i % 6);
            shades.set([shade, shade * 0.81, shade * 0.53], i * 3);
        }
        wire.setAttribute('color', new THREE.BufferAttribute(shades, 3));
        return wire;
    }

    function hanger(home, size, angle, index) {
        const eye = 1.39 * size;
        const radius = Math.hypot(home.x, home.z);
        const retreat = Math.min(radius * 0.42, size + 0.055);
        const idealX = home.x - Math.cos(angle) * retreat;
        const idealZ = home.z - Math.sin(angle) * retreat;
        const drop = 0.09 + 0.057 * (index % 5) / 4;
        const offset = new THREE.Vector3(idealX - home.x, drop, idealZ - home.z);
        // Resolve once in the tree's rest pose, sampling along each actual twig.
        // The resulting local transform inherits its bauble's growth and yaw.
        const roots = needleAnchors?.roots;
        let best = Infinity;
        if (roots) for (let i = 0; i < roots.length; i += 9) {
            const dy = roots[i + 1] - home.y - eye;
            if (dy < 0.054 || dy > 0.38) continue;
            const dx = roots[i] - idealX, dz = roots[i + 2] - idealZ;
            const score = dx * dx + dz * dz + 1.5 * (dy - drop) ** 2;
            if (score >= best) continue;
            best = score;
            offset.set(roots[i] - home.x, dy, roots[i + 2] - home.z);
        }
        const length = offset.length();
        // Ornament yaw includes the gifts before the baubles in the instance list.
        offset.normalize().applyAxisAngle(up, -(giftCount + index) * goldenAngle);
        const local = new THREE.Matrix4().compose(
            new THREE.Vector3(0, 1.39, 0),
            new THREE.Quaternion().setFromUnitVectors(up, offset),
            new THREE.Vector3(1 / size, length / size, 1 / size)
        );
        return { mesh: wires, index, local };
    }

    function createShadowMap() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 48;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
        gradient.addColorStop(0, 'rgba(255,255,255,0.84)');
        gradient.addColorStop(0.48, 'rgba(255,255,255,0.78)');
        gradient.addColorStop(0.68, 'rgba(255,255,255,0.34)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 48, 48);
        return new THREE.CanvasTexture(canvas);
    }

    function reflectiveFinish(metal) {
        const material = new THREE.MeshPhongMaterial({ specular: 0x473527, shininess: 112 });
        if (metal) material.defines = { BRASS: 1 };
        material.onBeforeCompile = shader => {
            shader.uniforms.village = { value: village };
            shader.vertexShader = `
                #ifndef BRASS
                    attribute float finish;
                #endif
                varying vec2 coating;
            ` + shader.vertexShader.replace('#include <begin_vertex>', `
                #include <begin_vertex>
                #ifdef BRASS
                    coating = vec2(1., position.y);
                #else
                    coating = vec2(finish, position.y);
                #endif
            `);
            shader.fragmentShader = 'uniform sampler2D village; varying vec2 coating;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', `
                #include <envmap_fragment>
                vec3 eye = normalize(vViewPosition);
                vec3 ray = reflect(-eye, normal);
                float gloss = coating.x;
                float edge = 1.0 - clamp(dot(eye, normal), 0.0, 1.0);
                vec2 lakeUV = vec2(0.5 + 0.48 * ray.x, 0.40 + 0.55 * ray.y);
                vec3 lake = texture2D(village, lakeUV, 0.45 - 1.1 * gloss).rgb;
                lake *= 0.42 + 0.58 * smoothstep(-0.91, -0.16, ray.y);
                float key = max(0.0, dot(ray, normalize(vec3(-0.51, 0.58, 0.63))));
                float rim = max(0.0, dot(ray, normalize(vec3(0.95, 0.28, -0.19))));
                vec3 glint = vec3(1.0,0.89,0.69) * (0.19 * pow(key, 12.0) + 0.81 * pow(key, 106.0));
                glint += vec3(0.99,0.69,0.58) * 0.53 * pow(rim, 18.0);
                #ifdef BRASS
                    vec3 foil = vec3(1.,0.76,0.4);
                    float ridge = pow(abs(ray.x), 4.);
                    outgoingLight = foil * (0.13 + 0.34 * ridge + 0.84 * lake) + outgoingLight * 0.19 + glint;
                #else
                    // A tinted silver backing, a clear surface and the shadow of the cap.
                    vec3 tint = diffuseColor.rgb;
                    float cap = 1.0 - 0.52 * smoothstep(0.69, 0.91, coating.y);
                    float bounce = max(0.0, -ray.y);
                    vec3 silver = tint * (0.34 + 0.23 * ray.y + 0.17 * bounce + 0.61 * lake);
                    vec3 pearl = outgoingLight * 0.46 + tint * (0.15 + 0.13 * bounce);
                    vec3 reflected = lake * (0.11 + 0.46 * edge * edge) + tint * 0.12 * edge;
                    vec3 light = mix(pearl, silver, gloss) + reflected + glint * (0.39 + gloss * 0.61);
                    outgoingLight = cap * light;
                #endif
            `);
        };
        return material;
    }

    function velvetFinish(ribbon) {
        const material = new THREE.MeshPhongMaterial({
            vertexColors: ribbon, side: ribbon ? THREE.DoubleSide : THREE.FrontSide, specular: 0x090207, shininess: 10
        });
        material.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', `
                #include <envmap_fragment>
                float grazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
                vec3 pile = mix(diffuseColor.rgb, vec3(1.0, 0.63, 0.55), 0.36);
                outgoingLight = outgoingLight * 0.53 + diffuseColor.rgb * 0.16 + pile * (0.44 * grazing * grazing);
            `);
        };
        return material;
    }

    function part(mesh, index, color, x, y, z, width, height, depth, roll = 0) {
        scratch.position.set(x, y, z);
        scratch.scale.set(width, height, depth);
        scratch.rotation.set(0, 0, roll);
        scratch.updateMatrix();
        mesh.setColorAt(index, new THREE.Color(color));
        return { mesh, index, local: scratch.matrix.clone() };
    }

    function ornament(home, index, size, parts, proportions = [1, 1]) {
        const burstDepth = ((index * 17 + 11) % 61) / 60;
        const spin = index * goldenAngle;
        const treeLevel = THREE.MathUtils.clamp(0.5 + home.y / config.treeHeight, 0, 1);
        const revealAt = index < giftCount
            ? 0.835 + 0.038 * burstDepth
            : 0.073 + 0.842 * (1 - treeLevel) + 0.012 * burstDepth;
        return {
            home,
            index,
            size,
            parts,
            proportions,
            burstDepth,
            burstScale: index < giftCount ? 0.58 + burstDepth * 0.76 : 0.56 + burstDepth * 0.99,
            position: home.clone(),
            orientation: new THREE.Quaternion(),
            spin,
            photoSide: Math.cos(spin) >= 0 ? 1 : -1,
            revealAt,
            openingScale: 1,
            openingLight: 1,
            scale: 1
        };
    }

    const gifts = Array.from({ length: giftCount }, (_, i) => {
        const outside = i < outsideGiftCount;
        const ringIndex = outside ? i : i - outsideGiftCount;
        const ringCount = outside ? outsideGiftCount : giftCount - outsideGiftCount;
        const angle = (ringIndex + (outside ? 0 : 0.43)) * Math.PI * 2 / ringCount + Math.sin(i * 13) * 0.063 - 0.10;
        const ringRadius = outside ? 0.988 + 0.025 * Math.sin(i * 2.2) : 0.722;
        const radius = config.treeRadius * (ringRadius + Math.sin(i * 19) * 0.047);
        const variety = ((i * 11) % 31) / 30;
        const size = outside ? 0.326 + variety * 0.148 : 0.32 + variety * 0.2;
        const height = i === giftParts.featured ? 1.13
            : outside ? 0.77 + ((i * 3) % 7) * 0.103 : 1.02 + ((i * 3) % 7) * 0.098;
        const depth = giftParts.isRound(i) ? 1 / 0.92 : 0.83 + ((i * 7) % 11) * 0.033;
        const home = new THREE.Vector3(radius * Math.sin(angle), floorY, radius * Math.cos(angle));
        const gift = ornament(home, i, size, giftParts.make(i, height), [height, depth]);
        if (i === giftParts.featured) gift.spin = -1.53;
        return gift;
    });
    const finale = giftParts.createFinale(root, gifts, config.treeRadius, floorY, garlandPath);

    const balls = Array.from({ length: baubleCount }, (_, i) => {
        const height = 0.061 + 0.87 * Math.pow(i / baubleCount, 1.45);
        const angle = i * goldenAngle;
        const radius = config.treeRadius * (1 - height) ** 0.925 * (0.898 + (i % 4) * 0.026) + 0.069;
        const home = new THREE.Vector3(Math.cos(angle) * radius, (height - 0.5) * config.treeHeight, Math.sin(angle) * radius);
        const color = jewelColors[i % jewelColors.length];
        const size = (0.043 + Math.pow(((i * 17 + 11) % 61) / 60, 1.53) * 0.102) * (1.1 - height * 0.36);
        return ornament(home, i + giftCount, size, [
            part(baubles, i, color, 0, 0, 0, 1, 1, 1),
            part(caps, i, 0xe1b670, 0, 1.015, 0, 1, 1, 1),
            part(eyelets, i, 0xffe0a1, 0, 1.25, 0, 1, 1, 1),
            hanger(home, size, angle, i)
        ]);
    });
    const ties = Array.from({ length: bowCount }, (_, i) => {
        const topper = i === bowCount - 1;
        const height = 0.12 + 0.79 * (i / (bowCount - 1)) ** 1.37;
        const radius = config.treeRadius * (1 - height) ** 0.92 * 0.96 + 0.10;
        const yaw = i * goldenAngle + 0.43;
        const home = topper ? new THREE.Vector3(0, config.treeHeight / 2 - 0.072, 0.21)
            : new THREE.Vector3(Math.sin(yaw) * radius, (height - 0.5) * config.treeHeight, Math.cos(yaw) * radius);
        const size = topper ? 0.249 : 0.15 + (1 - height) * 0.07;
        const silk = topper ? 0xb70822 : i % 3 === 0 ? 0xc0315a : 0xf67fa2;
        const pieces = [
            part(bows, i, silk, 0, 0, 0, 1, 1, 1),
            part(knots, i, topper ? 0xe52034 : 0xd88f62, 0, 0, 0.111, 0.32, 0.42, 0.35, -0.085)
        ];
        if (!topper) pieces.push(part(tails, i, silk, 0, 0, -0.016, 1, 1, 1));
        const tie = ornament(home, giftCount + baubleCount + i, size, pieces);
        tie.spin = topper ? 0 : yaw;
        tie.isTopper = topper;
        return tie;
    });
    const ornaments = gifts.concat(balls, ties);

    const sparkleCanvas = document.createElement('canvas');
    sparkleCanvas.width = sparkleCanvas.height = 64;
    const context = sparkleCanvas.getContext('2d');
    const halo = context.createRadialGradient(32, 32, 0, 32, 32, 31);
    halo.addColorStop(0, 'rgba(255,255,255,0.94)');
    halo.addColorStop(0.18, 'rgba(255,255,255,0.65)');
    halo.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = halo;
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = 'rgba(255,255,255,0.86)';
    context.beginPath();
    context.moveTo(32, 13);
    context.lineTo(35, 29);
    context.lineTo(50, 32);
    context.lineTo(35, 35);
    context.lineTo(32, 51);
    context.lineTo(29, 35);
    context.lineTo(14, 32);
    context.lineTo(29, 29);
    context.closePath();
    context.fill();

    const glowPositions = new Float32Array(ornaments.length * 3);
    const glowColors = new Float32Array(ornaments.length * 3);
    const glowGeometry = new THREE.BufferGeometry();
    glowGeometry.setDrawRange(0, baubleCount);
    glowGeometry.setAttribute('position', new THREE.BufferAttribute(glowPositions, 3).setUsage(THREE.DynamicDrawUsage));
    glowGeometry.setAttribute('color', new THREE.BufferAttribute(glowColors, 3).setUsage(THREE.DynamicDrawUsage));
    const glowPoints = new THREE.Points(glowGeometry, new THREE.PointsMaterial({
        size: 0.26,
        map: new THREE.CanvasTexture(sparkleCanvas),
        vertexColors: true,
        transparent: true,
        opacity: 0.67,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    }));
    glowPoints.frustumCulled = false;
    root.add(glowPoints);
    const glowColor = new THREE.Color();
    const white = new THREE.Color(0xffffff);

    let mode = 'tree';
    let lastTime;
    let firstFrame = true;
    let shadowMix = 1;
    let openingProgress = 1;
    let appliedGrowth = 1;
    let gestureActive = false;
    let gestureScatter = 0;
    let scatterYaw = 0;
    let cloudMode = 'dispersed';
    const { clamp, lerp, smoothstep } = THREE.MathUtils;

    function applyGrowth(progress) {
        if (progress === appliedGrowth) return;
        appliedGrowth = progress;
        for (const item of ornaments) {
            const age = progress - item.revealAt;
            const growth = THREE.MathUtils.smoothstep(age, 0, 0.089);
            const settling = THREE.MathUtils.smoothstep(age, 0.039, 0.124);
            // Each ornament settles from a slight overshoot, with zero velocity at both ends.
            const rebound = Math.sin(Math.PI * settling);
            item.openingScale = growth + 0.044 * rebound * rebound;
            item.openingLight = THREE.MathUtils.smoothstep(age, 0.035, 0.112);
        }
    }

    function setOpeningReveal(value, giftTime = Infinity) {
        finale.setTime(giftTime);
        openingProgress = clamp(value, 0, 1);
        if (gestureActive) return;
        root.visible = openingProgress > 0;
        applyGrowth(openingProgress);
    }

    function setGestureTransition(growth, scatter, active) {
        if (active) finale.setTime(Infinity);
        gestureActive = active;
        gestureScatter = clamp(scatter, 0, 1);
        root.visible = active || openingProgress > 0;
        glowGeometry.setDrawRange(0, active ? ornaments.length : baubleCount);
        applyGrowth(active ? clamp(growth, 0, 1) : openingProgress);
    }

    function update(time, rotationY, animateMotion = true) {
        const delta = lastTime === undefined ? 1 / 60 : Math.min(0.06, Math.max(0, time - lastTime));
        lastTime = time;
        const phaseTime = animateMotion ? time : 0;
        const follow = firstFrame ? 1 : 1 - Math.exp(-5.2 * delta);
        const scatter = gestureActive ? gestureScatter : Number(mode !== 'tree');
        const orbitMode = mode === 'tree' ? cloudMode : mode;
        const nearPhoto = orbitMode === 'photo' || orbitMode === 'gallery';
        const cloudScale = orbitMode === 'gallery' ? 0.4 : nearPhoto ? 0.64 : 0.62;
        const ambient = gestureActive ? smoothstep(scatter, 0.12, 0.95) : 0;
        const turnCos = Math.cos(rotationY);
        const turnSin = Math.sin(rotationY);
        finale.light.rotation.y = rotationY;
        const poseFollow = lerp(1, follow, scatter);
        wires.material.opacity = 0.92 * (1 - smoothstep(scatter, 0, 0.055));
        wires.visible = wires.material.opacity > 0.01;
        contact.material.opacity = 0.69 * (1 - smoothstep(scatter, 0, 0.27));
        contact.visible = contact.material.opacity > 0.01;
        const yawDifference = phaseTime * 0.7 - rotationY;
        // Unwrap the two rotating endpoint poses through a gesture and any reversals.
        scatterYaw = scatter === 0 || scatter === 1 ? Math.atan2(Math.sin(yawDifference), Math.cos(yawDifference))
            : scatterYaw + Math.atan2(Math.sin(yawDifference - scatterYaw), Math.cos(yawDifference - scatterYaw));

        for (const item of ornaments) {
            const home = item.home;
            if (item.isTopper) goal.copy(home);
            else goal.set(home.x * turnCos + home.z * turnSin, home.y, home.z * turnCos - home.x * turnSin);
            if (scatter > 0) {
                // Stagger nearby boxes so that their highlights remain separate.
                const offset = nearPhoto ? 0 : .34 * Math.sin(item.index * 5.31);
                const orbit = item.spin + offset + phaseTime * (0.1 + (item.index % 5) * 0.018);
                const radius = 2.1 + ((item.index * 11) % 29) * 0.084;
                const x = Math.cos(orbit) * radius * 1.2;
                const spreadX = nearPhoto ? item.photoSide * (3.05 + Math.abs(x) * 0.4) : x;
                const y = Math.sin(orbit) * radius * 0.81 - 0.15;
                const z = -3.1 + item.burstDepth * (nearPhoto ? 6.7 : 4.35) + Math.sin(orbit * 1.65) * 0.44;
                cloudGoal.set(spreadX, y, z - (nearPhoto ? 1.5 : 0));
                goal.lerp(cloudGoal, scatter);
            }
            item.position.lerp(goal, poseFollow);
            const targetScale = lerp(1, cloudScale * item.burstScale, scatter);
            item.scale += (targetScale - item.scale) * poseFollow;
            // The opening reveals full-sized surfaces. Only gestures move the packages.
            const solid = !gestureActive && item.index < giftCount ? 1 : lerp(item.openingScale, 1, ambient);
            const size = item.size * item.scale * solid;
            scratch.position.copy(item.position);
            // Keep the bauble's eyelet attached to its branch while the glass grows beneath it.
            const isBauble = item.index >= giftCount && item.index < giftCount + baubleCount;
            if (isBauble && solid !== 1) {
                scratch.position.y += 1.25 * item.size * item.scale * (1 - solid) * (1 - scatter);
            }
            scratch.scale.set(size, size * item.proportions[0], size * item.proportions[1]);
            rotation.set(scatter * Math.sin(phaseTime * 0.54 + item.spin) * 0.55,
                item.spin + (item.isTopper ? 0 : rotationY) + scatter * scatterYaw, scatter * Math.cos(phaseTime * 0.49 + item.spin) * 0.42);
            goalOrientation.setFromEuler(rotation);
            item.orientation.slerp(goalOrientation, poseFollow);
            scratch.quaternion.copy(item.orientation);
            scratch.updateMatrix();
            for (const piece of item.parts) {
                worldMatrix.multiplyMatrices(scratch.matrix, piece.local);
                piece.mesh.setMatrixAt(piece.index, worldMatrix);
            }
            if (contact.visible && item.index >= giftCount) {
                // Tuck the contact patch behind the glass or ribbon, just inside the foliage.
                const width = isBauble ? 3.15 : 2.76;
                worldMatrix.makeScale(width * size, (isBauble ? 3.1 : 2.2) * size, 1);
                worldMatrix.setPosition(scratch.position.x + 0.1 * size, scratch.position.y - 0.19 * size, scratch.position.z - 0.52 * size);
                contact.setMatrixAt(item.index - giftCount, worldMatrix);
            }
            if (isBauble || gestureActive) {
                const index = isBauble ? item.index - giftCount
                    : item.index < giftCount ? baubleCount + item.index : item.index;
                const offset = index * 3;
                glowPositions[offset] = scratch.position.x - size * 0.34;
                glowPositions[offset + 1] = scratch.position.y + size * 0.49;
                glowPositions[offset + 2] = scratch.position.z + size * 0.91;
                const flicker = 0.67 + 0.29 * Math.sin(phaseTime * (1.28 + (index % 7) * 0.19) + item.spin);
                const jewelGlint = isBauble ? Math.min(0.48, item.size * (index % 3 === 0 ? 4.1 : 2.3)) * gloss[index] : 0;
                const glass = lerp(item.openingLight, 1, ambient) * lerp(1, cloudScale, scatter);
                const dust = gestureActive ? 1 - Math.min(1, solid) : 0;
                glowColor.setHex(isBauble ? jewelColors[index % jewelColors.length] : 0xffcd87);
                glowColor.lerp(white, 0.69).multiplyScalar(flicker * (jewelGlint * glass + 0.59 * dust));
                glowColor.toArray(glowColors, offset);
            }
        }

        shadowMix += (1 - scatter - shadowMix) * poseFollow;
        shadows.visible = shadowMix > 0.01;
        if (shadows.visible) {
            shadowMaterial.opacity = shadowMix * 0.85;
            for (let i = 0; i < gifts.length; i++) {
                const gift = gifts[i];
                const { x, z } = gift.home;
                scratch.position.set(x * turnCos + z * turnSin, floorY + 0.001, z * turnCos - x * turnSin);
                const footprint = gift.size * (gestureActive ? Math.min(1, gift.openingScale)
                    : smoothstep(finale.time - gift.arrival, 0.08, 0.64));
                scratch.scale.set(footprint * 2, 1, footprint * gift.proportions[1] * 1.92);
                scratch.rotation.set(0, gift.spin + rotationY, 0);
                scratch.updateMatrix();
                shadows.setMatrixAt(i, scratch.matrix);
            }
        }

        glowGeometry.attributes.position.needsUpdate = true;
        glowGeometry.attributes.color.needsUpdate = true;
        for (const batch of batches) {
            batch.instanceMatrix.needsUpdate = true;
        }
        firstFrame = false;
    }

    update(0, 0);
    return {
        setMode(nextMode) {
            mode = nextMode;
            if (nextMode !== 'tree') cloudMode = nextMode;
        },
        setOpeningReveal, setGestureTransition, update
    };
}
