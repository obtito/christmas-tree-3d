/* Christmas ornaments for the winter scene, shared by its tree and scatter modes. */
function createWinterDecor(THREE, scene, config) {
    const outsideGiftCount = 20;
    const giftCount = 32;
    const baubleCount = 62;
    const floorY = config.giftFloorY ?? -config.treeHeight / 2 - 0.25;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const root = new THREE.Group();
    root.name = 'winter-decorations';
    scene.add(root);

    const boxGeometry = createBoxGeometry();
    const wrapMaterial = new THREE.MeshPhongMaterial({
        color: 0xf4f8ff, emissive: 0x151025, emissiveIntensity: 0.29,
        specular: 0x59677a, shininess: 42
    });
    const ribbonMaterial = new THREE.MeshPhongMaterial({
        color: 0xffffff, emissive: 0x493827, emissiveIntensity: 0.67,
        specular: 0xffffff, shininess: 59
    });
    const satinMaterial = ribbonMaterial.clone();
    satinMaterial.side = THREE.DoubleSide;
    satinMaterial.vertexColors = true;
    satinMaterial.shininess = 31;
    const baubleMaterial = new THREE.MeshPhongMaterial({
        color: 0xffffff, emissive: 0x262430, emissiveIntensity: 0.25,
        specular: 0xf1f7ff, shininess: 79
    });
    addFoilPrint(wrapMaterial);
    addGlassReflections(baubleMaterial);

    function instanced(geometry, material, count) {
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        root.add(mesh);
        return mesh;
    }

    const boxes = instanced(boxGeometry, wrapMaterial, giftCount * 2);
    const ribbons = instanced(createSatinGeometry(), satinMaterial, giftCount);
    const knots = instanced(boxGeometry, ribbonMaterial, giftCount);
    const baubles = instanced(new THREE.SphereGeometry(1, 24, 16), baubleMaterial, baubleCount);
    const caps = instanced(createCapGeometry(), ribbonMaterial, baubleCount);
    const eyelets = instanced(new THREE.TorusGeometry(0.14, 0.026, 5, 13), ribbonMaterial, baubleCount);
    const shadowMaterial = new THREE.MeshBasicMaterial({
        color: 0x100e1e, map: createShadowMap(), transparent: true, opacity: 0.46,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1
    });
    const shadowGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const shadows = instanced(shadowGeometry, shadowMaterial, giftCount);
    shadows.renderOrder = -1;
    const batches = [boxes, ribbons, knots, baubles, caps, eyelets, shadows];

    const paperColors = [0xa8142e, 0x07766c, 0xc62036, 0x066477, 0x8f152c, 0x0e897e, 0xc12438, 0xd1e5e2];
    const ribbonColors = [0xffe6b8, 0xdbffff, 0xfff4d9, 0xd7faff, 0xffdc99, 0xfff6d7, 0xffebd7, 0xa2153b];
    const jewelColors = [0xb51935, 0xe4b62d, 0xf5df73, 0xd6ecff, 0x4fc4df, 0x127c74, 0xc5314b, 0xe8ba42, 0xf7e3ac];
    const scratch = new THREE.Object3D();
    const rotation = new THREE.Euler();
    const goalOrientation = new THREE.Quaternion();
    const worldMatrix = new THREE.Matrix4();
    const goal = new THREE.Vector3();
    const cloudGoal = new THREE.Vector3();

    function createBoxGeometry() {
        const bevel = 0.032;
        const edge = 0.5 - bevel;
        const shape = new THREE.Shape();
        shape.moveTo(-edge, -edge);
        shape.lineTo(edge, -edge);
        shape.lineTo(edge, edge);
        shape.lineTo(-edge, edge);
        shape.closePath();
        return new THREE.ExtrudeGeometry(shape, {
            depth: 2 * edge, steps: 1, bevelEnabled: true,
            bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel
        }).translate(0, 0, -edge);
    }

    function createSatinGeometry() {
        const positions = [], tones = [], indices = [];
        const crossSteps = 4;

        // Loft each wrap and bow from a strip with broad, smooth fabric folds.
        function strip(steps, slice) {
            const start = positions.length / 3;
            for (let row = 0; row <= steps; row++) {
                for (let col = 0; col <= crossSteps; col++) {
                    const u = col * 2 / crossSteps - 1;
                    const tone = 0.79 + 0.16 * (1 - u * u) + 0.048 * (col === 0 || col === crossSteps);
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

        const perimeter = [
            [0.006, -0.424], [0.025, -0.465], [0.045, -0.465], [0.650, -0.465],
            [0.677, -0.494], [0.700, -0.503], [0.807, -0.503], [0.830, -0.491],
            [0.840, -0.467], [0.842, 0], [0.840, 0.467], [0.830, 0.491], [0.807, 0.503],
            [0.700, 0.503], [0.677, 0.494], [0.650, 0.465], [0.045, 0.465],
            [0.025, 0.465], [0.006, 0.424], [0.006, -0.424]
        ];
        for (const cross of [false, true]) {
            strip(perimeter.length - 1, (_, u, row) => {
                const [height, edge] = perimeter[row];
                const width = u * 0.068;
                return cross ? [edge * 1.088, height + 0.004, -width] : [width, height, edge];
            });
        }

        for (const side of [-1, 1]) {
            strip(18, (t, u) => {
                const arch = Math.sin(t * Math.PI);
                const fold = u * u * 0.018 + u * Math.sin(t * Math.PI * 2) * 0.022;
                return [
                    side * (0.028 + 0.244 * Math.pow(arch, 0.84)),
                    0.882 + 0.114 * arch + arch * (0.035 * Math.sin(t * Math.PI * 2) + fold),
                    u * (0.022 + arch * 0.054) + side * arch * 0.017
                ];
            });
            strip(10, (t, u) => {
                const notch = t ** 6 * (1 - Math.abs(u)) * 0.044;
                return [
                    side * (0.034 + 0.20 * t - 0.03 * u),
                    0.86 + 0.033 * Math.sin(t * Math.PI) + 0.014 * u * t,
                    side * (0.052 + 0.231 * t + 0.049 * u - notch)
                ];
            });
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        return geometry;
    }

    function createCapGeometry() {
        const foil = new THREE.CylinderGeometry(0.34, 0.43, 0.27, 32, 1, false);
        const position = foil.getAttribute('position');
        for (let i = 0; i < position.count; i++) {
            const x = position.getX(i), z = position.getZ(i);
            const flute = 1 + 0.081 * Math.cos(16 * Math.atan2(x, z));
            position.setX(i, x * flute);
            position.setZ(i, z * flute);
        }
        foil.computeVertexNormals();
        return foil;
    }

    function createShadowMap() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 48;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
        gradient.addColorStop(0, 'rgba(255,255,255,0.84)');
        gradient.addColorStop(0.42, 'rgba(255,255,255,0.59)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 48, 48);
        return new THREE.CanvasTexture(canvas);
    }

    function addFoilPrint(material) {
        material.onBeforeCompile = shader => {
            shader.vertexShader = 'varying vec3 paperPosition;\n' + shader.vertexShader.replace(
                '#include <begin_vertex>', '#include <begin_vertex>\npaperPosition = position;'
            );
            shader.fragmentShader = 'varying vec3 paperPosition;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
                #include <color_fragment>
                vec2 wrapSheet = vec2(paperPosition.x + paperPosition.z, paperPosition.y + paperPosition.z * 0.42);
                vec2 imprint = abs(fract(wrapSheet * 5.5 + vec2(wrapSheet.y * 0.8, 0.0)) - 0.5);
                float foilStamp = 1.0 - smoothstep(0.073, 0.14, imprint.x + imprint.y);
                float paperGrain = 0.976 + 0.024 * sin((wrapSheet.x + wrapSheet.y * 0.65) * 116.0);
                diffuseColor.rgb = diffuseColor.rgb * paperGrain + vec3(0.099, 0.067, 0.038) * foilStamp;
            `);
        };
    }

    function addGlassReflections(material) {
        material.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', `
                #include <envmap_fragment>
                vec3 jewelView = normalize(vViewPosition);
                vec3 jewelRay = reflect(-jewelView, normal);
                float collar = pow(1.0 - max(dot(jewelView, normal), 0.0), 2.4);
                float overhead = pow(max(dot(jewelRay, normalize(vec3(-0.44, 0.63, 0.64))), 0.0), 9.0);
                float needle = pow(max(dot(jewelRay, normalize(vec3(-0.47, 0.65, 0.59))), 0.0), 62.0);
                float horizon = 1.0 - smoothstep(0.018, 0.128, abs(jewelRay.y + 0.22 + jewelRay.x * 0.24));
                horizon *= smoothstep(-0.52, 0.72, jewelRay.z);
                outgoingLight *= 0.73 + max(jewelRay.y, 0.0) * 0.20;
                outgoingLight += diffuseColor.rgb * overhead * 0.22;
                outgoingLight += vec3(1.0, 0.83, 0.59) * (overhead * 0.15 + needle * 0.54);
                outgoingLight += vec3(0.19, 0.46, 0.66) * (horizon * 0.32 + collar * 0.15);
            `);
        };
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
            : 0.015 + 0.81 * (1 - treeLevel) + 0.018 * burstDepth;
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
        const colorIndex = i % paperColors.length;
        const paper = paperColors[colorIndex];
        const stripe = ribbonColors[colorIndex];
        const outside = i < outsideGiftCount;
        const ringIndex = outside ? i : i - outsideGiftCount;
        const ringCount = outside ? outsideGiftCount : giftCount - outsideGiftCount;
        const angle = (ringIndex + (outside ? 0 : 0.43)) * Math.PI * 2 / ringCount + Math.sin(i * 13) * 0.075;
        const radius = config.treeRadius * ((outside ? 0.97 : 0.73) + Math.sin(i * 19) * 0.036);
        const variety = ((i * 11) % 31) / 30;
        const size = outside ? 0.16 + variety * 0.23 : 0.25 + variety * 0.2;
        const height = outside ? 0.74 + ((i * 3) % 7) * 0.12 : 1.02 + ((i * 3) % 7) * 0.095;
        const depth = 0.78 + ((i * 7) % 11) * 0.038;
        const home = new THREE.Vector3(radius * Math.sin(angle), floorY, radius * Math.cos(angle));
        const pieces = [
            part(boxes, i * 2, paper, 0, 0.38, 0, 1, 0.76, 0.92),
            part(boxes, i * 2 + 1, paper, 0, 0.755, 0, 1.075, 0.16, 0.99),
            part(ribbons, i, stripe, 0, 0, 0, 1, 1, 1),
            part(knots, i, stripe, 0, 0.891, 0, 0.117, 0.082, 0.145, -0.19)
        ];
        return ornament(home, i, size, pieces, [height, depth]);
    });

    const balls = Array.from({ length: baubleCount }, (_, i) => {
        const height = 0.045 + 0.88 * Math.pow(i / baubleCount, 1.31);
        const angle = i * goldenAngle;
        const radius = config.treeRadius * (1 - height) * (0.86 + (i % 4) * 0.035) + 0.06;
        const home = new THREE.Vector3(Math.cos(angle) * radius, (height - 0.5) * config.treeHeight, Math.sin(angle) * radius);
        const color = jewelColors[i % jewelColors.length];
        const size = 0.042 + Math.pow(((i * 17 + 11) % 61) / 60, 1.68) * 0.122;
        return ornament(home, i + giftCount, size, [
            part(baubles, i, color, 0, 0, 0, 1, 1, 1),
            part(caps, i, 0xe1b670, 0, 1.015, 0, 1, 1, 1),
            part(eyelets, i, 0xffe0a1, 0, 1.25, 0, 1, 1, 1)
        ]);
    });
    const ornaments = gifts.concat(balls);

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
        size: 0.36,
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

    function setOpeningReveal(value) {
        openingProgress = clamp(value, 0, 1);
        if (gestureActive) return;
        root.visible = openingProgress > 0;
        applyGrowth(openingProgress);
    }

    function setGestureTransition(growth, scatter, active) {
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
        const cloudScale = orbitMode === 'gallery' ? 0.4 : nearPhoto ? 0.64 : 1;
        const ambient = gestureActive ? smoothstep(scatter, 0.12, 0.95) : 0;
        const turnCos = Math.cos(rotationY);
        const turnSin = Math.sin(rotationY);
        const poseFollow = lerp(1, follow, scatter);
        const yawDifference = phaseTime * 0.7 - rotationY;
        // Unwrap the two rotating endpoint poses through a gesture and any reversals.
        scatterYaw = scatter === 0 || scatter === 1 ? Math.atan2(Math.sin(yawDifference), Math.cos(yawDifference))
            : scatterYaw + Math.atan2(Math.sin(yawDifference - scatterYaw), Math.cos(yawDifference - scatterYaw));

        for (const item of ornaments) {
            const home = item.home;
            goal.set(home.x * turnCos + home.z * turnSin, home.y, home.z * turnCos - home.x * turnSin);
            if (scatter > 0) {
                const orbit = item.spin + phaseTime * (0.1 + (item.index % 5) * 0.018);
                const radius = 2.1 + ((item.index * 11) % 29) * 0.084;
                const x = Math.cos(orbit) * radius * 1.2;
                const spreadX = nearPhoto ? item.photoSide * (3.05 + Math.abs(x) * 0.4) : x;
                const y = Math.sin(orbit) * radius * 0.81 - 0.15;
                const z = -3.1 + item.burstDepth * 6.7 + Math.sin(orbit * 1.65) * 0.44;
                cloudGoal.set(spreadX, y, z - (nearPhoto ? 1.5 : 0));
                goal.lerp(cloudGoal, scatter);
            }
            item.position.lerp(goal, poseFollow);
            const targetScale = lerp(1, cloudScale * item.burstScale, scatter);
            item.scale += (targetScale - item.scale) * poseFollow;
            const solid = lerp(item.openingScale, 1, ambient);
            const size = item.size * item.scale * solid;
            scratch.position.copy(item.position);
            // Keep the bauble's eyelet attached to its branch while the glass grows beneath it.
            const isBauble = item.index >= giftCount;
            if (isBauble && solid !== 1) {
                scratch.position.y += 1.25 * item.size * item.scale * (1 - solid) * (1 - scatter);
            }
            scratch.scale.set(size, size * item.proportions[0], size * item.proportions[1]);
            rotation.set(scatter * Math.sin(phaseTime * 0.54 + item.spin) * 0.55,
                item.spin + rotationY + scatter * scatterYaw, scatter * Math.cos(phaseTime * 0.49 + item.spin) * 0.42);
            goalOrientation.setFromEuler(rotation);
            item.orientation.slerp(goalOrientation, poseFollow);
            scratch.quaternion.copy(item.orientation);
            scratch.updateMatrix();
            for (const piece of item.parts) {
                worldMatrix.multiplyMatrices(scratch.matrix, piece.local);
                piece.mesh.setMatrixAt(piece.index, worldMatrix);
            }
            if (isBauble || gestureActive) {
                const index = isBauble ? item.index - giftCount : baubleCount + item.index;
                const offset = index * 3;
                glowPositions[offset] = scratch.position.x - size * 0.34;
                glowPositions[offset + 1] = scratch.position.y + size * 0.49;
                glowPositions[offset + 2] = scratch.position.z + size * 0.91;
                const flicker = 0.67 + 0.29 * Math.sin(phaseTime * (1.28 + (index % 7) * 0.19) + item.spin);
                const jewelGlint = isBauble ? Math.min(1.3, item.size * (index % 3 === 0 ? 10 : 6.1)) : 0;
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
            shadowMaterial.opacity = shadowMix * 0.46;
            for (let i = 0; i < gifts.length; i++) {
                const gift = gifts[i];
                const { x, z } = gift.home;
                scratch.position.set(x * turnCos + z * turnSin, floorY + 0.024, z * turnCos - x * turnSin);
                const footprint = gift.size * Math.min(1, gift.openingScale);
                scratch.scale.set(footprint * 1.64, 1, footprint * gift.proportions[1] * 1.6);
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
