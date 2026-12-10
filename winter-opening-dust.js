// Each grain leaves the cloud and settles on a branch as the crown grows downwards.
function createOpeningDust(THREE, group, needleAnchors) {
    const compact = Math.min(window.innerWidth, window.innerHeight) < 540;
    const count = compact ? 25000 : 46000;
    const tree = new Float32Array(count * 3);
    const cloud = new Float32Array(count * 3);
    const grains = new Float32Array(count * 4);
    const tau = Math.PI * 2;
    const tiers = 11;
    let seed = 1357911;
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    function normal() {
        return Math.sqrt(-2 * Math.log(Math.max(0.00001, random()))) * Math.cos(tau * random());
    }
    function radiusAt(h) {
        return 1.32 * Math.pow(Math.max(0, 1 - h), 0.86);
    }
    function branchRim(tier, angle) {
        // Each whorl droops between its branch tips.
        return (tier + 0.19 * Math.sin(angle * 7 + tier * 0.76) +
            0.055 * Math.sin(angle * 13 - tier)) / tiers;
    }
    for (let i = 0; i < count; i++) {
        const tier = Math.min(tiers - 1, Math.floor((1 - Math.sqrt(random())) * tiers));
        const strand = random();
        const across = random();
        let angle = random() * tau;
        let h;
        let radius;
        // Positive values are the light strand, negative values are the structural branches.
        let strandWeight = 0;
        if (strand < 0.31) {
            // Paired fine rims separate the boughs, leaving air between adjacent levels.
            const inner = random() < 0.24;
            strandWeight = inner ? -0.55 : -0.9;
            h = branchRim(tier, angle) + (inner ? 0.022 : 0) + normal() * 0.004;
            radius = radiusAt(h) * (inner ? 0.86 : 0.995) + normal() * 0.013;
        } else if (strand < 0.69) {
            // Curved ribs converge inwards and upwards. Small sprays split away from them.
            const twig = Math.floor(random() * 14);
            strandWeight = -0.78;
            const anchor = twig * tau / 14 + tier * 0.394;
            angle = anchor + 0.27 * across ** 1.3 + 0.03 * Math.sin(across * 3.14);
            const split = random() < 0.46 ? (random() - 0.5) * Math.sin(across * Math.PI) : 0;
            angle += split * 0.26 + normal() * 0.009;
            h = branchRim(tier, anchor) + (across * (0.83 + 0.26 * across) + Math.abs(split) * 0.44) / tiers;
            radius = radiusAt(h) * (0.99 - 0.26 * Math.sin(across * Math.PI)) + normal() * 0.012;
        } else if (strand < 0.88) {
            // A continuous strand of beads wraps the skeleton. Its width tapers with height.
            h = 1 - Math.sqrt(random());
            const turn = h * 4.22;
            angle = turn * tau + 0.16 * Math.sin(turn * 1.93) + normal() * 0.008;
            radius = radiusAt(h) * 1.048 + (0.009 + (1 - h) * 0.009) * normal();
            h += normal() * 0.0027;
            strandWeight = 0.52 + 0.48 * (0.5 + 0.5 * Math.cos(turn * tau * 69)) ** 5;
        } else {
            // Looser grains sit behind the branches and keep the silhouette translucent.
            h = branchRim(tier, angle) + across * 0.71 / tiers;
            radius = radiusAt(h) * (0.60 + 0.34 * Math.sqrt(random())) + normal() * 0.015;
        }
        h = Math.min(1, Math.max(0, h));
        tree.set([radius * Math.cos(angle), -1.8 + h * 3.52, radius * Math.sin(angle)], i * 3);

        const orbit = random() * tau;
        const depth = normal();
        const reach = Math.min(2.9, Math.sqrt(-2 * Math.log(Math.max(0.0001, random()))));
        const whirl = orbit + reach * 0.92 + 0.20 * Math.sin(depth * 3.0);
        const folds = 1 + 0.20 * Math.cos(orbit * 3.0 + depth * 1.35 + reach * 1.2);
        cloud.set([
            Math.cos(whirl) * reach * 1.73 * folds,
            Math.sin(whirl) * reach * 1.18 * folds + depth * 0.27,
            Math.max(-3.8, Math.min(3.8, depth * 1.46 + 0.62 * Math.sin(orbit * 2 + reach)))
        ], i * 3);
        grains.set([random(), random(), random(), strandWeight], i * 4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(tree, 3));
    geometry.setAttribute('nebula', new THREE.BufferAttribute(cloud, 3));
    geometry.setAttribute('grain', new THREE.BufferAttribute(grains, 4));

    // Build a local spatial index once. The cinematic tree uses a different unit scale and origin.
    const { roots, tips, treeHeight, treeRadius } = needleAnchors;
    const scale = treeHeight / 3.52;
    const offsetY = treeHeight * 0.5 - 1.72 * scale;
    const cell = treeHeight / 32;
    const halfXZ = Math.ceil(treeRadius / cell) + 3;
    const halfY = Math.ceil(treeHeight / (2 * cell)) + 3;
    const nx = halfXZ * 2 + 1;
    const ny = halfY * 2 + 1;
    const bins = new Int32Array(nx * ny * nx).fill(-1);
    const needleCount = roots.length / 3;
    const next = new Int32Array(needleCount);
    const useCount = new Uint16Array(needleCount);
    const middles = new Float32Array(roots.length);
    function coord(value, half) {
        return Math.max(0, Math.min(half * 2, Math.floor(value / cell) + half));
    }
    for (let n = 0; n < needleCount; n++) {
        const j = n * 3;
        for (let k = j; k < j + 3; k++) middles[k] = (roots[k] + tips[k]) * 0.5;
        const bin = coord(middles[j], halfXZ) + nx * (coord(middles[j + 1], halfY) + ny * coord(middles[j + 2], halfXZ));
        next[n] = bins[bin];
        bins[bin] = n;
    }

    function nearestNeedle(x, y, z) {
        const bx = coord(x, halfXZ), by = coord(y, halfY), bz = coord(z, halfXZ);
        let best = -1, score = Infinity;
        for (let reach = 0; reach <= Math.max(nx, ny); reach++) {
            for (let iz = Math.max(0, bz - reach); iz <= Math.min(nx - 1, bz + reach); iz++) {
                for (let iy = Math.max(0, by - reach); iy <= Math.min(ny - 1, by + reach); iy++) {
                    for (let ix = Math.max(0, bx - reach); ix <= Math.min(nx - 1, bx + reach); ix++) {
                        if (Math.max(Math.abs(ix - bx), Math.abs(iy - by), Math.abs(iz - bz)) !== reach) continue;
                        for (let n = bins[ix + nx * (iy + ny * iz)]; n !== -1; n = next[n]) {
                            const j = n * 3;
                            const dx = x - middles[j], dy = y - middles[j + 1], dz = z - middles[j + 2];
                            // Adjacent grains spread among neighboring needles instead of piling on one tip.
                            const crowd = useCount[n] * cell * 0.26;
                            const distance = dx * dx + dy * dy + dz * dz + crowd * crowd;
                            if (distance < score) { score = distance; best = n; }
                        }
                    }
                }
            }
            if (score <= (reach * cell) ** 2) break;
        }
        useCount[best]++;
        return best * 3;
    }
    const buds = new Float32Array(count * 4);
    const ends = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const j = i * 3;
        const n = nearestNeedle(tree[j] * scale, tree[j + 1] * scale + offsetY, tree[j + 2] * scale);
        const down = Math.max(0, Math.min(1, 0.5 - roots[n + 1] / treeHeight));
        const reach = Math.min(1, Math.hypot(roots[n], roots[n + 2]) / Math.max(0.12, treeRadius * down));
        // Same bud time and coordinate transform as the foliage shader's growing triangle.
        buds[i * 4] = roots[n] / scale;
        buds[i * 4 + 1] = (roots[n + 1] - offsetY) / scale;
        buds[i * 4 + 2] = roots[n + 2] / scale;
        buds[i * 4 + 3] = 0.76 * down + 0.052 * reach;
        ends[j] = tips[n] / scale;
        ends[j + 1] = (tips[n + 1] - offsetY) / scale;
        ends[j + 2] = tips[n + 2] / scale;
    }
    geometry.setAttribute('needleBud', new THREE.BufferAttribute(buds, 4));
    geometry.setAttribute('needleTip', new THREE.BufferAttribute(ends, 3));
    const uniforms = { seconds: { value: 0 }, pixelHeight: { value: 540 }, solidProgress: { value: 0 } };
    const material = new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        // Keep the glow visible on the tips of the translucent, partly grown needles.
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
            uniform float seconds;
            uniform float pixelHeight;
            uniform float solidProgress;
            #ifdef GESTURE_DUST
                uniform float scatterAmount;
                uniform float layerWeight;
            #endif
            attribute vec3 nebula;
            attribute vec4 grain;
            attribute vec4 needleBud;
            attribute vec3 needleTip;
            varying vec3 tint;
            varying float opacity;
            varying float haze;
            varying float gem;
            mat2 turn(float a) {
                float s = sin(a), c = cos(a);
                return mat2(c,s,-s,c);
            }
            void main() {
                float level = clamp((position.y + 1.8) / 3.52, 0.0, 1.0);
                vec3 branch = position;
                float belowTip = 1.0 - level;
                float branchAngle = atan(branch.z, branch.x);
                float bindingProgress = solidProgress;
                #ifdef GESTURE_DUST
                float burst = 1.0;
                bindingProgress *= 1.0 - scatterAmount;
                // Keep the same winding direction when the hand reverses midway.
                // Time only adds a little continuous eddy at the dispersed end.
                float loosen = (1.0 - smoothstep(needleBud.w - 0.12, needleBud.w + 0.025, bindingProgress))
                    * smoothstep(0.0, 0.16, bindingProgress);
                float spread = mix(scatterAmount, smoothstep(0.13 * level, 0.86 + 0.14 * level, scatterAmount), 0.55);
                vec3 cloudEnd = nebula * vec3(1.35, 1.42, 0.98);
                float radius = mix(length(branch.xz), length(cloudEnd.xz), spread);
                float arc = mod(atan(cloudEnd.z, cloudEnd.x) - branchAngle + 3.14159, 6.283185) - 3.14159;
                float lift = sin(3.14159 * spread);
                float angle = branchAngle + arc * spread + lift * (0.22 + 0.42 * grain.x);
                radius += lift * (0.10 + 0.21 * grain.y) + loosen * (0.025 + 0.055 * grain.z) * (1.0 - spread);
                angle += spread * 0.13 * sin(seconds * 0.22 + nebula.y * 0.69);
                float y = mix(branch.y, cloudEnd.y, spread) + lift * (0.12 + 0.18 * grain.z);
                y += spread * 0.16 * sin(seconds * 0.34 + nebula.x + grain.z * 3.0);
                vec3 p = vec3(radius * cos(angle), y, radius * sin(angle));
                float gather = 1.0 - spread;
                float settle = gather;
                #else
                float burst = smoothstep(5.92, 6.95 + 0.58 * grain.z, seconds);
                vec3 mist = nebula;
                mist.xy = turn((seconds - 6.0) * (0.075 + 0.026 * nebula.z)) * mist.xy;
                mist.yz = turn(0.11 * sin(seconds * 0.67 + nebula.x)) * mist.yz;
                mist *= 0.025 + 1.33 * (1.0 - pow(1.0 - burst, 2.3));
                float arrival = 10.85 + 4.72 * belowTip + 0.18 * grain.z;
                float gather = smoothstep(arrival - 1.55, arrival - 0.24, seconds);
                float settle = smoothstep(arrival - 0.36, arrival + 0.73, seconds);
                // Feed the growing edge from just above. Its orbit widens on the way down.
                float drift = 1.0 - settle;
                float approachRadius = (0.10 + 0.16 * grain.y) * (0.45 + belowTip);
                float angle = branchAngle - drift * (1.1 + 1.2 * grain.x);
                float radius = length(branch.xz) + drift * approachRadius;
                float y = branch.y + drift * (0.22 + 0.22 * grain.y);
                vec3 orbit = vec3(radius * cos(angle), y, radius * sin(angle));
                mist.xz = turn(sin(3.14159 * gather) * (0.68 + grain.z * 0.55)) * mist.xz;
                vec3 p = mix(mist, orbit, gather);
                #endif
                float catchBud = 0.0;
                float sprout = 0.0;
                float consumed = 0.0;
                if (bindingProgress > 0.0) {
                    float birth = needleBud.w;
                    catchBud = smoothstep(max(0.0, birth - 0.09), birth + 0.030, bindingProgress);
                    sprout = smoothstep(birth, birth + 0.17, bindingProgress);
                    vec3 bud = needleBud.xyz;
                    // Bright grains ride the exact outward-growing tip for about a second.
                    // Quieter grains distribute themselves along the blade behind it.
                    float alongBlade = mix(0.20 + 0.79 * grain.z, 1.0, smoothstep(0.80, 0.99, grain.y));
                    vec3 growingNeedle = mix(bud, needleTip, alongBlade * sprout);
                    vec3 separation = bud - p;
                    vec3 tangent = vec3(-separation.z, 0.12 * length(separation.xz), separation.x);
                    p = mix(p, growingNeedle, catchBud) + tangent * (0.19 * sin(3.14159 * catchBud));
                    consumed = smoothstep(birth + 0.105, min(1.0, birth + 0.228), bindingProgress);
                }
                vec4 eye = modelViewMatrix * vec4(p, 1.);
                float whorlDepth = smoothstep(-1.15, 1.15, eye.z - modelViewMatrix[3].z);
                float flicker = 0.5 + 0.5 * sin(grain.x * 45.0 + seconds * (1.2 + 1.7 * grain.z));
                gem = max(0.0, grain.w) * settle;
                float rib = max(0.0, -grain.w) * settle;
                haze = step(0.987, grain.y) * (1.0 - settle);
                float wide = pow(grain.y, 5.0);
                float size = mix(0.008 + 0.033 * wide, 0.008 + 0.015 * wide + gem * 0.007 + rib * 0.012, settle);
                size += haze * (1.0 - gather) * (0.17 + 0.15 * grain.z);
                #ifdef GESTURE_DUST
                size += spread * (0.006 + 0.061 * pow(grain.y, 17.0));
                #endif
                float px = size * pixelHeight * 1.207 / max(0.65, -eye.z);
                gl_PointSize = clamp(px, 1.0, 42.0);
                gl_Position = projectionMatrix * eye;
                vec3 blue = mix(vec3(0.29, 0.55, 0.94), vec3(0.72, 0.90, 1.), grain.z);
                vec3 gold = mix(vec3(0.91, 0.49, 0.20), vec3(1.0, 0.86, 0.58), grain.z);
                float warm = smoothstep(0.61, 0.83, 0.77 * grain.x + 0.23 * sin(nebula.x + nebula.y) * 0.5 + 0.12);
                tint = mix(blue, gold, warm);
                tint = mix(tint, mix(vec3(0.65,0.88,1.), vec3(1.,0.82,0.50), grain.x), gem * 0.62);
                float airy = (0.29 + 0.49 * grain.z) * (0.73 + 0.27 * flicker);
                float woven = (0.21 + 0.39 * grain.z + gem * 0.30 + rib * 0.30) * (0.48 + 0.52 * whorlDepth);
                // Unbound dust dims while the advancing rim catches the light.
                #ifdef GESTURE_DUST
                float freeDust = 1.0;
                #else
                float freeDust = 1.0 - 0.975 * smoothstep(9.45, 11.60, seconds);
                #endif
                float feeding = smoothstep(0.58, 0.95, gather);
                opacity = mix(airy * mix(freeDust, 1.0, feeding), woven * (0.83 + 0.17 * flicker), settle);
                opacity *= min(px, 1.) * smoothstep(0.015, 0.40, burst);
                opacity *= mix(1., 0.13, haze);
                // Let each light filament linger just beyond the advancing tips of the solid branches.
                float amberBud = catchBud * (1.0 - sprout);
                tint = mix(tint, vec3(1., 0.79, 0.43), amberBud * 0.80);
                vec3 freshNeedle = mix(vec3(0.22, 0.65, 0.42), vec3(0.55, 0.87, 0.64), grain.z);
                tint = mix(tint, freshNeedle, sprout * 0.92);
                opacity *= (1.0 - consumed) * (1.0 + 0.27 * amberBud);
                #ifdef GESTURE_DUST
                opacity *= layerWeight;
                #endif
            }`,
        fragmentShader: `
            varying vec3 tint;
            varying float opacity;
            varying float haze;
            varying float gem;
            void main() {
                vec2 uv = gl_PointCoord * 2. - 1.;
                float rr = dot(uv,uv);
                if (rr > 1.) discard;
                float kernel = exp(-rr * mix(4.4, 5.6, haze)) * (1. - smoothstep(0.64, 1., rr));
                gl_FragColor = vec4(tint * (1. + gem * 0.28), opacity * kernel);
            }`
    });
    const particles = new THREE.Points(geometry, material);
    particles.frustumCulled = false;
    particles.visible = false;
    group.add(particles);
    return {
        createGestureDust() {
            const gestureMaterial = material.clone();
            gestureMaterial.defines = { GESTURE_DUST: 1 };
            // Photos in the foreground should occlude the grains behind their prints.
            gestureMaterial.depthTest = true;
            const live = gestureMaterial.uniforms;
            live.scatterAmount = { value: 0 };
            live.layerWeight = { value: 1 };
            const object = new THREE.Points(geometry, gestureMaterial);
            object.frustumCulled = false;
            object.visible = false;
            return {
                object,
                update({ time, pixelHeight, rotation, growth, scatter, weight = 1 }) {
                    object.visible = weight > 0 && (growth < 1 || scatter > 0);
                    object.rotation.y = rotation;
                    live.seconds.value = time;
                    live.pixelHeight.value = pixelHeight;
                    live.solidProgress.value = growth;
                    live.scatterAmount.value = scatter;
                    live.layerWeight.value = weight;
                }
            };
        },
        update(seconds, pixelHeight, rotation, solidProgress) {
            particles.visible = seconds > 5.92 && solidProgress < 1;
            uniforms.seconds.value = seconds;
            uniforms.pixelHeight.value = pixelHeight;
            uniforms.solidProgress.value = solidProgress;
            particles.rotation.y = rotation;
        }
    };
}
