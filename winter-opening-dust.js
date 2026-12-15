// Four trails rise in counterpoint, then unspool from the tip onto the branches.
function createOpeningDust(THREE, group, needleAnchors, garlandPath) {
    const compact = Math.min(window.innerWidth, window.innerHeight) < 540;
    const count = compact ? 25000 : 46000;
    const tree = new Float32Array(count * 3);
    const cloud = new Float32Array(count * 3);
    const grains = new Float32Array(count * 4);
    const tau = Math.PI * 2;
    const tiers = 11;
    const { roots, tips, treeHeight, treeRadius, growthProfile } = needleAnchors;
    const scale = treeHeight / 3.52;
    const offsetY = treeHeight * 0.5 - 1.72 * scale;
    const lamp = new THREE.Vector3();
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
            // Sample the actual drape, including the tighter turn at the foot.
            // This keeps the stardust and the incoming string light on the same helix.
            const distance = random();
            garlandPath.getPointAt(distance, lamp);
            angle = Math.atan2(lamp.z, lamp.x) + normal() * 0.007;
            radius = Math.hypot(lamp.x, lamp.z) / scale + 0.009 * normal();
            h = ((lamp.y - offsetY) / scale + 1.8) / 3.52 + normal() * 0.0017;
            strandWeight = 0.41 + 0.46 * (0.5 + 0.5 * Math.cos(distance * tau * 128)) ** 5;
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
    // Reserve one unscattered point at the head of each ribbon.
    for (let lane = 0; lane < 4; lane++) {
        grains.set([lane / 4, 0.5, 0, -2], lane * 4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(tree, 3));
    geometry.setAttribute('nebula', new THREE.BufferAttribute(cloud, 3));
    geometry.setAttribute('grain', new THREE.BufferAttribute(grains, 4));

    // Build a local spatial index once. The cinematic tree uses a different unit scale and origin.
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
        buds[i * 4 + 3] = Math.min(growthProfile.lastBud, growthProfile.descent * down + growthProfile.radial * reach);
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
        // Only grains on the near side should shine through the developing foliage.
        depthTest: true,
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
            varying float flare;
            #ifdef GESTURE_DUST
                varying vec4 mote;
            #endif
            float ribbonAngle(float lane, float beat, float descent) {
                return lane * 1.5707963 + 3.58 * beat + 0.38 * sin(beat * 2.8 + lane) + 9.5 * descent;
            }
            void main() {
                flare = 0.0;
                float level = clamp((position.y + 1.8) / 3.52, 0.0, 1.0);
                vec3 branch = position;
                float belowTip = 1.0 - level;
                float branchAngle = atan(branch.z, branch.x);
                float bindingProgress = solidProgress;
                float voice = floor(grain.x * 4.0);
                vec3 rose = vec3(1.0, 0.15, 0.44);
                vec3 pearl = vec3(1.0, 0.78, 0.71);
                vec3 gold = vec3(1.0, 0.58, 0.19);
                vec3 ice = vec3(0.32, 0.61, 1.0);
                vec3 ribbon = voice < 1.0 ? rose : voice < 2.0 ? gold : voice < 3.0 ? ice : pearl;
                #ifdef GESTURE_DUST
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
                // Borrow a section of each trail for each branch. The leading
                // grains skim the tip first, with the longest tails winding down last.
                float tail = fract(grain.x * 4.0);
                float delay = (0.12 + 1.52 * belowTip) * tail;
                float beat = seconds - delay;
                float lift = smoothstep(-0.62, 2.08, beat);
                float descentTime = 3.25 - 1.52 * tail;
                // Round the crest so the tip turns into the first descending loop
                // without a sudden reversal of its vertical and angular velocity.
                float crown = beat - 2.08;
                float ease = clamp(crown + .24, 0., .48);
                float down = (ease * ease / .96 + max(0., crown - .24)) / descentTime;
                float arrival = 2.08 + 3.25 * belowTip + 0.12 * tail + 0.16 * grain.z;
                float gather = smoothstep(arrival - 0.38, arrival + 0.12, seconds);
                float settle = smoothstep(arrival - 0.19, arrival + 0.17, seconds);
                float angle = ribbonAngle(voice, beat, down);
                float riseRadius = 1.57 + 0.24 * sin(angle * 1.5 - beat);
                float radius = (1.0 - lift) * riseRadius + 0.09 + 1.38 * down;
                radius -= .081 * (1.0 - smoothstep(0.0, .48, abs(crown)));
                float y = mix(-1.53 + 0.30 * sin(angle + voice * 0.95), 1.79, lift) - 3.52 * down;
                // Tight filaments sit inside a much wider spray of drifting sparks.
                float feather = 0.013 + 0.17 * pow(grain.z, 5.0) + 0.024 * tail;
                float fold = floor(7.0 * grain.y) - 3.0;
                float weave = beat * 5.3 + voice + 0.8 * fold;
                if (grain.w < -1.0) {
                    vec4 head = modelViewMatrix * vec4(radius * cos(angle), y, radius * sin(angle), 1.0);
                    gl_Position = projectionMatrix * head;
                    gl_PointSize = clamp(0.84 * pixelHeight / max(1.0, -head.z), 1.0, 140.0);
                    flare = 1.0;
                    tint = ribbon;
                    opacity = 1.0 - smoothstep(4.95, 5.36, seconds);
                    gem = 0.0;
                    haze = 0.0;
                    return;
                }
                radius += 0.020 * fold * sin(weave) + feather * nebula.x;
                y += 0.020 * fold * cos(weave) + feather * nebula.y;
                // Pick the turn once at the arrival beat. Picking the shortest arc
                // each frame would snap a grain when it crossed the opposite meridian.
                float landing = arrival - delay;
                float target = ribbonAngle(voice, landing, (landing - 2.08) / descentTime);
                float turns = floor((target - branchAngle) / 6.283185 + 0.5);
                angle = mix(angle, branchAngle + turns * 6.283185, gather);
                radius = mix(radius, length(branch.xz), gather);
                y = mix(y, branch.y, gather);
                vec3 p = vec3(radius * cos(angle), y, radius * sin(angle));
                #endif
                float catchBud = 0.0;
                float sprout = 0.0;
                float consumed = 0.0;
                if (bindingProgress > 0.0) {
                    float birth = needleBud.w;
                    catchBud = smoothstep(max(0.0, birth - 0.09), birth + 0.030, bindingProgress);
                    sprout = smoothstep(birth, birth + ${growthProfile.duration}, bindingProgress);
                    vec3 bud = needleBud.xyz;
                    // Bright grains ride the exact outward-growing tip for about a second.
                    // Quieter grains distribute themselves along the blade behind it.
                    float alongBlade = mix(0.20 + 0.79 * grain.z, 1.0, smoothstep(0.80, 0.99, grain.y));
                    vec3 growingNeedle = mix(bud, needleTip, alongBlade * sprout);
                    vec3 separation = bud - p;
                    vec3 tangent = vec3(-separation.z, 0.12 * length(separation.xz), separation.x);
                    p = mix(p, growingNeedle, catchBud) + tangent * (0.19 * sin(3.14159 * catchBud));
                    consumed = smoothstep(birth + 0.063, min(1.0, birth + 0.141), bindingProgress);
                }
                vec4 eye = modelViewMatrix * vec4(p, 1.);
                float whorlDepth = smoothstep(-1.15, 1.15, eye.z - modelViewMatrix[3].z);
                float flicker = 0.5 + 0.5 * sin(grain.x * 45.0 + seconds * (1.2 + 1.7 * grain.z));
                gem = max(0.0, grain.w) * settle;
                float rib = max(0.0, -grain.w) * settle;
                haze = step(0.992, grain.y) * (1.0 - settle);
                float wide = pow(grain.y, 5.0);
                float size = mix(0.012 + 0.044 * wide, 0.010 + 0.021 * wide + gem * 0.013 + rib * 0.017, settle);
                #ifndef GESTURE_DUST
                size += haze * (1.0 - gather) * (0.13 + 0.12 * grain.z);
                #endif
                float px = size * pixelHeight * 1.207 / max(0.65, -eye.z);
                gl_PointSize = clamp(px, 1.0, 42.0);
                gl_Position = projectionMatrix * eye;
                vec3 branchTint = mix(vec3(0.33, 0.48, 0.82), vec3(1.0, 0.53, 0.70), grain.z);
                vec3 wireTint = mix(vec3(0.60, 0.67, 1.0), pearl, grain.z);
                tint = mix(ribbon, mix(branchTint, wireTint, step(0.01, grain.w)), settle);
                float airy = (0.29 + 0.49 * grain.z) * (0.73 + 0.27 * flicker);
                float woven = (0.29 + 0.50 * grain.z + gem * 0.38 + rib * 0.38) * (0.48 + 0.52 * whorlDepth);
                #ifndef GESTURE_DUST
                // Preserve the hue at the crossing and let each head trail off softly.
                float head = 1.0 - smoothstep(0.0, 0.078, tail);
                float travel = 0.26 + 0.46 * (1.0 - tail) + 0.48 * head;
                float crest = smoothstep(0.02, 0.68, radius);
                // Reveal each trailing grain only as it reaches the incoming arc.
                airy *= smoothstep(-.05,.14,beat) * travel * mix(0.33, 1.18, crest);
                airy *= 1.0 + 0.8 * smoothstep(0.90, 1.0, grain.z);
                #endif
                opacity = mix(airy, woven * (0.83 + 0.17 * flicker), settle);
                // Leave the unlit cable as fine pearl dust. Its warmer bulbs must
                // only become conspicuous when the travelling light reaches them.
                opacity *= 1.0 - 0.55 * settle * step(0.01, grain.w);
                opacity *= min(px, 1.);
                opacity *= mix(1., 0.13, haze);
                // Leave a quiet space ahead of the needles for the travelling lamp.
                float amberBud = catchBud * (1.0 - sprout);
                tint = mix(tint, vec3(1., 0.79, 0.43), amberBud * 0.80);
                vec3 freshNeedle = mix(vec3(0.22, 0.65, 0.42), vec3(0.55, 0.87, 0.64), grain.z);
                tint = mix(tint, freshNeedle, sprout * 0.92);
                opacity *= (1.0 - consumed) * (1.0 - 0.38 * amberBud);
                float nearWire = smoothstep(0.0, 0.11, bindingProgress)
                               * (1.0 - smoothstep(0.01, 0.23, needleBud.w - bindingProgress));
                opacity *= 1.0 - nearWire * mix(0.40, 0.86, step(0.01, grain.w));
                #ifdef GESTURE_DUST
                // Preserve the free 3D cloud. Bound the apparent core size separately
                // from its glow, so a close pass never becomes a large opaque disk.
                float dust = smoothstep(.015,.72,spread);
                float nearEye = smoothstep(-14.,-4.,eye.z);
                float magnitude = pow(grain.y,6.);
                float sparkle = smoothstep(.994,.9999,grain.y);
                float phase = grain.z*57. + seconds*(.76+grain.x*1.67);
                float pulse = .5+.5*sin(phase);
                float focus = smoothstep(.92,.98,grain.x)*(.21+.79*abs(nearEye*2.-1.));
                float unit = clamp(pixelHeight / ${compact ? '1110.' : '900.'},.80,3.);
                float depth = .64+.75*nearEye;
                float core = (.47 + .84*magnitude + .26*sparkle) * depth;
                float halo = 2.15 + 3.15*magnitude + sparkle*(2.0+3.5*pulse);
                float extent = mix(core*halo, 5.0+7.6*magnitude, focus);
                gl_PointSize = mix(gl_PointSize, max(2.,2.*unit*extent), dust);
                mote = vec4(dust,gl_PointSize/(2.*core*unit),sparkle,focus);
                vec3 champagne = vec3(1.,.72,.33);
                vec3 frost = vec3(.42,.73,1.);
                vec3 blush = vec3(1.,.51,.72);
                vec3 glow = mix(frost,blush,smoothstep(.32,.57,grain.z));
                glow = mix(glow,champagne,smoothstep(.60,.77,grain.z));
                tint = mix(tint,glow,dust);
                float intensity = (.12+.34*grain.x+.67*magnitude+.70*sparkle) *
                    (.68+.45*pulse) * (.64+.59*nearEye);
                opacity = mix(opacity,intensity,dust)*layerWeight;
                #endif
            }`,
        fragmentShader: `
            varying vec3 tint;
            varying float opacity;
            varying float haze;
            varying float gem;
            varying float flare;
            #ifdef GESTURE_DUST
                varying vec4 mote;
            #endif
            void main() {
                vec2 uv = gl_PointCoord * 2. - 1.;
                float rr = dot(uv,uv);
                if (rr > 1.) discard;
                #ifdef GESTURE_DUST
                if (mote.x > .001) {
                    vec2 p = abs(uv)*mote.y;
                    float d = length(p);
                    float core = 1. - smoothstep(.25,1.12,d);
                    float glow = .31 * exp(-1.07*d) + .090*exp(-.50*d);
                    float rays = .0;
                    if (mote.z > .0) {
                        rays = exp(-3.65*min(p.x,p.y) - .23*d)*mote.z;
                    }
                    float pin = core + (glow + .84*rays)*(1.-rr);
                    float blur = .30*exp(-5.6*rr);
                    float power = mix(pin,blur,mote.w);
                    vec3 color = mix(tint,vec3(1.,.98,.92),(.57*core+.23*mote.z)*(1.-mote.w));
                    gl_FragColor = vec4(color,opacity*mix(exp(-4.4*rr),power,mote.x));
                    return;
                }
                #endif
                if (flare > 0.5) {
                    float radius = sqrt(rr);
                    float rays = exp(-abs(uv.x * uv.y) * 115.0 - 3.6 * radius);
                    float bloom = exp(-radius * 5.0);
                    float core = 1.0 - smoothstep(0.0, 0.16, radius);
                    gl_FragColor = vec4(mix(tint, vec3(1.0, 0.98, 0.89), core),
                        opacity * (0.86 * bloom + 1.28 * rays + core) * (1.0 - rr));
                    return;
                }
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
            particles.visible = solidProgress < 1;
            uniforms.seconds.value = seconds;
            uniforms.pixelHeight.value = pixelHeight;
            uniforms.solidProgress.value = solidProgress;
            particles.rotation.y = rotation;
        }
    };
}
