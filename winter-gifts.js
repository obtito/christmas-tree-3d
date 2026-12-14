/* The gift shop shares one print atlas and three instanced batches across both rings. */
function createWinterGifts(THREE, count, compact, instanced, part) {
    const snow = 0, stars = 1, plaid = 2, stripe = 3;
    // Paper, lid, satin, print. The light packages break up the darker velvets.
    const collection = [
        [0xbc1237, 0x8d0b2c, 0xffc36b, snow],
        [0xf3dec2, 0xffebd5, 0xb40d3c, stripe],
        [0x0f4947, 0x083531, 0xffc676, stars],
        [0xe592a4, 0xbb455c, 0xffe2b0, plaid],
        [0x611337, 0x400d29, 0xffa8a9, stars],
        [0xd82342, 0xac1232, 0xffc775, plaid],
        [0xf6b9c4, 0xf693a9, 0xa91144, snow],
        [0x24223c, 0x17132c, 0xffc66e, stars],
        [0xd83a6f, 0xa91c4b, 0xffd6ae, stripe],
        [0xf2d8b3, 0x971735, 0xc0183b, stars],
        [0x205350, 0x143035, 0xffcc85, plaid],
        [0xa90734, 0x7d112b, 0xffbd76, snow],
        [0xf098a8, 0xdd667d, 0xffdda6, stripe]
    ];
    // Allocate the two shapes independently, leaving the scene's gift order intact.
    const isRound = i => i % 5 === 1;
    let roundCount = 0, boxCount = 0;
    const slots = Array.from({ length: count }, (_, i) => isRound(i) ? roundCount++ : boxCount++);
    const featured = 14;
    const clock = { value: 4 };
    const paper = createPaper();
    const boxes = packages(roundedBox(), boxCount);
    const tins = packages(new THREE.CylinderGeometry(0.5, 0.5, 1, compact ? 24 : 32), roundCount);
    const bows = instanced(createRibbons(), createSilk(), count);

    function packages(geometry, amount) {
        geometry.setAttribute('wrapping', new THREE.InstancedBufferAttribute(new Float32Array(amount * 2 * 4), 4));
        return instanced(geometry, paper, amount * 2);
    }

    for (const mesh of [boxes, tins, bows]) {
        mesh.geometry.setAttribute('arrival', new THREE.InstancedBufferAttribute(new Float32Array(mesh.count), 1));
    }

    function make(i, height) {
        const [base, lid, satin, print] = i === featured ? [0x0d0916, 0x1c1123, 0xff508b, 4]
            : collection[(i + 2 * Math.floor(i / collection.length)) % collection.length];
        const round = isRound(i);
        const mesh = round ? tins : boxes;
        const index = 2 * slots[i];
        // One repeat per flat face or quarter circumference. Keep snowflakes
        // circular on both tall hatboxes and short parcels.
        const aspect = 0.70 * height * (round ? 4 / Math.PI : 1);
        const printScale = print === snow ? 1.24 * aspect : 1;
        const wrapping = mesh.geometry.attributes.wrapping;
        wrapping.setXYZW(index, print, 0, Number(round), printScale);
        wrapping.setXYZW(index + 1, print, 1, Number(round), 1);
        return [
            part(mesh, index, base, 0, 0.35, 0, 1, 0.70, 0.92),
            part(mesh, index + 1, lid, 0, 0.755, 0, 1.075, 0.16, 0.989),
            part(bows, i, satin, 0, 0, 0, 1, 1, 1)
        ];
    }

    // Keep a flat centre on each face, with shared normals along the folded corners.
    function roundedBox() {
        const geometry = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
        const { position, normal, uv } = geometry.attributes;
        const p = new THREE.Vector3(), n = new THREE.Vector3();
        const bevel = 0.032;
        for (let i = 0; i < position.count; i++) {
            p.fromBufferAttribute(position, i);
            n.set(Math.round(2 * p.x), Math.round(2 * p.y), Math.round(2 * p.z)).normalize();
            p.set(Math.sign(p.x), Math.sign(p.y), Math.sign(p.z)).multiplyScalar(0.5 - bevel);
            p.addScaledVector(n, bevel);
            position.setXYZ(i, p.x, p.y, p.z);
            normal.setXYZ(i, n.x, n.y, n.z);
        }
        for (let i = 0; i < uv.array.length; i++) {
            const v = uv.array[i];
            if (v > 0 && v < 1) uv.array[i] = v < 0.5 ? bevel : 1 - bevel;
        }
        return geometry;
    }

    // R is the dyed cloth, G the foil plate, B the pale ink. Mipmaps keep the
    // filigree legible as the camera sees the same gift from different distances.
    function printAtlas() {
        const sheet = document.createElement('canvas');
        sheet.width = sheet.height = 512;
        const ctx = sheet.getContext('2d');
        const foil = '#00ff00', ink = '#0000ff';
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, 0, 512, 512);
        ctx.lineCap = ctx.lineJoin = 'round';
        function tile(id, draw) {
            ctx.save();
            ctx.translate(id % 2 * 256, Math.floor(id / 2) * 256);
            ctx.beginPath();
            ctx.rect(0, 0, 256, 256);
            ctx.clip();
            draw();
            ctx.restore();
        }
        function star(x, y, r) {
            ctx.fillStyle = foil;
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const radius = i % 2 ? r * 0.27 : r;
                const angle = i * Math.PI / 4;
                ctx.lineTo(x + radius * Math.sin(angle), y + radius * Math.cos(angle));
            }
            ctx.closePath();
            ctx.fill();
        }
        tile(snow, () => {
            for (const x of [58, 198]) {
                ctx.save();
                ctx.translate(x, 127);
                ctx.scale(1, 1.24);
                ctx.lineWidth = 5.5;
                ctx.strokeStyle = ink;
                for (let arm = 0; arm < 6; arm++) {
                    ctx.rotate(Math.PI / 3);
                    ctx.beginPath();
                    ctx.moveTo(0, 0); ctx.lineTo(0, 47);
                    ctx.moveTo(-11, 37); ctx.lineTo(0, 28); ctx.lineTo(11, 37);
                    ctx.moveTo(-9, 21); ctx.lineTo(0, 14); ctx.lineTo(9, 21);
                    ctx.stroke();
                }
                ctx.restore();
                star(x, 127, 14);
                for (const y of [40, 214]) star(x, y, 11);
                for (const dx of [-38, 38]) {
                    for (const y of [66, 188]) star(x + dx, y, 7);
                }
            }
        });
        tile(stars, () => {
            for (let row = 0; row < 5; row++) {
                for (let x = row % 2 ? 57 : 26; x < 256; x += 64) {
                    const y = 28 + row * 51;
                    star(x, y, row % 2 ? 21 : 8);
                    ctx.fillRect(x + 26, y - 16, 5, 5);
                }
            }
        });
        tile(plaid, () => {
            for (let axis = 0; axis < 2; axis++) {
                for (let x = 0; x < 256; x += 96) {
                    ctx.fillStyle = 'rgba(25,0,0,0.48)';
                    ctx.fillRect(x + 16, 0, 35, 256);
                    ctx.fillStyle = 'rgba(0,0,255,0.4)';
                    ctx.fillRect(x + 22, 0, 3, 256);
                    ctx.fillRect(x + 42, 0, 3, 256);
                    ctx.fillStyle = foil;
                    ctx.fillRect(x + 78, 0, 4, 256);
                }
                ctx.translate(256, 0);
                ctx.rotate(Math.PI / 2);
            }
        });
        tile(stripe, () => {
            ctx.transform(1, 0, -0.61, 1, 0, 0);
            for (let x = 0; x < 450; x += 54) {
                ctx.fillStyle = '#c80000';
                ctx.fillRect(x, 0, 18, 256);
                ctx.fillStyle = 'rgba(0,255,0,0.72)';
                ctx.fillRect(x + 24, 0, 3.5, 256);
            }
        });
        const pixels = ctx.getImageData(0, 0, 512, 512);
        for (let i = 0; i < pixels.data.length; i += 4) {
            pixels.data[i] *= 0.875 + Math.random() * 0.115;
        }
        ctx.putImageData(pixels, 0, 0);
        const atlas = new THREE.CanvasTexture(sheet);
        atlas.flipY = false;
        return atlas;
    }

    // Fold a short, spatially stable band of gold dust into the opaque pass.
    // This keeps the two rings correctly depth-sorted even across the box lids.
    function addReveal(shader) {
        shader.uniforms.giftClock = clock;
        shader.vertexShader = 'attribute float arrival; uniform float giftClock; varying float vAge;\n' +
            shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAge = giftClock - arrival;');
        shader.fragmentShader = `
            varying float vAge;
            void revealGift(float height, vec2 surface, float delay, float edge, inout vec3 light) {
                if (vAge > 1.33) return;
                vec2 cell = floor(surface * 74.);
                vec3 seed = fract(cell.xyx * vec3(.1031,.1030,.0973));
                seed += dot(seed, seed.yzx + 33.33);
                float grain = fract((seed.x + seed.y) * seed.z);
                float ripple = .035 * sin(6.4 * surface.x + height * 3.1);
                float age = vAge - delay - .38 * height - ripple;
                float coverage = smoothstep(.065,.19,age);
                if (coverage <= grain) discard;
                float gold = 1. - smoothstep(.12,.32,age);
                float sweep = 1. - smoothstep(.0,.09,abs(vAge - .97 - .25 * surface.x + .07 * height));
                light *= .49 + .51 * smoothstep(.02,.39,age);
                light += vec3(1.,.65,.26) * (gold * (.46 + .31 * grain + edge * .52) + edge * .68 * sweep);
            }
        ` + shader.fragmentShader.replace('void main() {', 'void main() {\nif (vAge < 0.) discard;');
    }

    function createPaper() {
        const material = new THREE.MeshPhongMaterial({
            map: printAtlas(), shininess: 32, specular: 0x191013
        });
        material.extensions = { derivatives: true };
        material.onBeforeCompile = shader => {
            const varyings = 'varying vec4 vWrap; varying vec3 vLocal;\n';
            shader.vertexShader = 'attribute vec4 wrapping;\n' + varyings + shader.vertexShader.replace(
                '#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position; vWrap = wrapping;'
            );
            shader.fragmentShader = varyings + shader.fragmentShader
                .replace('#include <map_fragment>', '')
                .replace('#include <envmap_fragment>', `
                // Shade in package space so that the contact shadows follow each present.
                float lid = vWrap.y;
                float side = 1.0 - smoothstep(0.47, 0.5, abs(vLocal.y));
                vec2 sheet = vec2(mix(vUv.x, fract(4.0*vUv.x), vWrap.z), vUv.y);
                sheet.y = clamp((sheet.y - 0.5) * vWrap.w + 0.5, 0., 1.);
                vec2 tile = vec2(mod(vWrap.x, 2.0), floor(vWrap.x * 0.5));
                vec3 print = texture2D(map, (tile + 0.022 + 0.956 * sheet) * 0.5).rgb;
                print = mix(vec3(0.94,0.,0.), print, side * (1.0-lid));
                float h = vLocal.y + 0.5;
                float trim = mix(0.056, 0.18, lid);
                float width = mix(0.012, 0.065, lid);
                float aa = max(0.002, fwidth(h) * 0.55);
                float gilt = 1.0 - smoothstep(width-aa, width+aa, abs(h-trim));
                gilt += lid * (1.0-smoothstep(0.026-aa, 0.026+aa, abs(h-0.79))) * 0.74;
                gilt *= side;
                vec3 viewDir = normalize(vViewPosition);
                vec3 ray = reflect(-viewDir, normal);
                float fresnel = pow(1.0-clamp(dot(normal,viewDir),0.,1.), 3.0);
                float shine = pow(max(0.0, 1.0-abs(ray.x + 0.32 + sheet.x * 0.54 - h * 0.26)), 5.);
                vec3 gold = vec3(1.0,0.71,0.34) * (0.77 + shine*0.72 + 0.24*ray.y) + 0.18*shine;
                vec3 card = outgoingLight * (0.85 - 0.50*max(normal.y,0.0)) + diffuseColor.rgb*0.22;
                card += vec3(1.,0.66,0.6) * (0.041*shine + fresnel*0.14);
                card *= 0.78 + 0.20*h + 0.10*sin(3.14*sheet.x);
                card += vec3(0.051,0.016,0.012) * (1.0-h);
                card = card * print.r + gold * print.g + vec3(1.,0.88,0.72) * print.b * 0.88;
                if (vWrap.x > 3.5) {
                    // Black velvet pile: dark broad faces, plum grazing light and champagne piping.
                    float nap = texture2D(map, fract(sheet * 0.37)).r;
                    float sheen = (0.025 + 0.105 * shine + 0.22 * fresnel) * (0.7 + 0.3 * nap);
                    card = diffuseColor.rgb * (0.53 + 0.43 * nap) + vec3(.85,.54,.83) * sheen;
                    float hem = 1. - smoothstep(.009,.019,abs(abs(sheet.x - .5) - .458));
                    gilt += hem * side * (1.0 - lid) * .72;
                    gold = mix(gold,vec3(1.,.85,.61),.35);
                }
                card = mix(card, gold, min(gilt,1.0));
                float margin = min(abs(vLocal.x), abs(vLocal.z));
                float shade = 0.56 + 0.44*smoothstep(0.072, 0.158, margin);
                float edge = (1.0-smoothstep(0.79, 0.988, h)*0.53) * (0.67+0.33*smoothstep(0.,0.21,h));
                shade *= mix(edge, 0.78 + 0.22*smoothstep(0.,0.25,h), lid);
                shade *= 1.0 - lid * (1.0-side) * 0.7 * (1.-smoothstep(0.05,0.49,length(vLocal.xz*vec2(0.92,1.52))));
                outgoingLight = card * shade;
                float level = mix(.70*h, .675+.16*h, lid);
                revealGift(level, vec2(sheet.x-.5,level), .055, min(gilt,1.), outgoingLight);
            `);
            addReveal(shader);
        };
        return material;
    }

    function createRibbons() {
        const positions = [], uv = [], indices = [];
        const steps = compact ? 4 : 6;
        // Each row of the strip is a cross-section of fabric, with u running
        // from hem to hem. The second UV coordinate carries the fold shadow.
        function strip(rows, columns, sample) {
            const start = positions.length / 3;
            for (let row = 0; row <= rows; row++) {
                for (let col = 0; col <= columns; col++) {
                    const u = 2 * col / columns - 1;
                    const [x, y, z, shade] = sample(row / rows, u, row);
                    positions.push(x, y, z);
                    uv.push(u, shade);
                    if (row && col) {
                        const i = start + row * (columns + 1) + col;
                        const j = i - columns - 1;
                        indices.push(j - 1, i - 1, j, j, i - 1, i);
                    }
                }
            }
        }

        // Trace one half of the band from underneath the package to the knot.
        const profile = [
            [0, -0.005, 0.77], [0.444, -0.005, 0.7], [0.464, 0.012, 0.66],
            [0.465, 0.07, 0.86], [0.465, 0.57, 1], [0.465, 0.625, 0.73],
            [0.498, 0.677, 0.86], [0.501, 0.704, 1], [0.501, 0.813, 1],
            [0.495, 0.836, 1], [0.478, 0.842, 1], [0.23, 0.842, 0.85], [0, 0.842, 0.54]
        ];
        for (const sign of [-1, 1]) {
            for (const cross of [false, true]) {
                strip(profile.length - 1, compact ? 2 : 4, (t, u, row) => {
                    const [edge, height, shade] = profile[row];
                    const roll = 0.009 * (1 - u * u);
                    const w = u * 0.091;
                    const d = sign * (edge + (row >= 2 && row < 10 ? roll : 0));
                    const y = height + (row >= 10 ? roll : 0);
                    return cross ? [d / 0.92, y + (row < 2 ? -0.006 : 0.011), w, shade] : [w, y, d, shade];
                });
            }

            // The loop returns under itself. Its upper surface twists out of
            // the knot and fans open, exposing the darker lining as it turns.
            const loop = new THREE.CatmullRomCurve3([
                [0.025, 0.941], [0.155, 1.038], [0.303, 1.117 + 0.021 * sign],
                [0.387, 1.057], [0.366, 0.951], [0.272, 0.905],
                [0.14, 0.904], [0.03, 0.926]
            ].map(([x, y]) => new THREE.Vector3(x, y, 0)));
            strip(compact ? 12 : 16, steps, (t, u) => {
                const p = loop.getPoint(t);
                const flare = Math.sin(Math.PI * t);
                const fold = Math.cos(2 * Math.PI * u) * (1 - flare) * 0.017;
                const twist = 0.081 * u * Math.sin(5.2 * t + 0.5) * flare;
                return [
                    sign * (p.x - 0.034 * u * u * flare),
                    p.y + fold + twist - u * u * flare * 0.018,
                    u * (0.058 + 0.11 * flare) - sign * 0.064 * flare,
                    0.54 + 0.46 * Math.sin(Math.PI * Math.min(t * 1.2, 1))
                ];
            });

            // Split ends curl over opposite sides of the lid.
            const tail = new THREE.CatmullRomCurve3([
                [0.01, 0.915, 0.05], [0.114, 0.91, 0.168], [0.21, 0.875, 0.30],
                [0.233, 0.898, 0.449], [0.212, 0.843, 0.54],
                [0.20, 0.756, 0.55], [0.235, 0.662 + sign * 0.053, 0.576]
            ].map(p => new THREE.Vector3(...p)));
            strip(compact ? 9 : 12, 4, (t, u) => {
                const p = tail.getPoint(t - 0.085 * (1 - Math.abs(u)) * t ** 8);
                return [
                    sign * (p.x + u * (0.047 + 0.045 * t)),
                    p.y + u * 0.025 * Math.sin(7 * t) + 0.015 * u * u,
                    sign * (p.z - u * 0.045 * (1 - t) - u * u * 0.012),
                    0.52 + 0.47 * Math.sin(t * 2.24)
                ];
            });
        }

        // A gathered cylindrical knot, with raised edges where the silk folds.
        strip(compact ? 8 : 12, 6, (t, u) => {
            const a = 2 * Math.PI * t;
            const end = Math.abs(u) === 1;
            const radius = end ? 0 : 0.076 + 0.014 * u * u + 0.006 * Math.cos(2 * Math.PI * u);
            const x = end ? 0.075 * u : 0.112 * u + 0.009 * Math.sin(a);
            return [x, 0.947 + radius * Math.sin(a), 1.19 * radius * Math.cos(a), end ? 0.58 : 1];
        });
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        return geometry;
    }

    function createSilk() {
        const silk = new THREE.MeshPhongMaterial({
            side: THREE.DoubleSide, specular: 0x492e1c, shininess: 36
        });
        silk.extensions = { derivatives: true };
        silk.onBeforeCompile = shader => {
            shader.vertexShader = 'varying vec2 vSilk; varying vec3 vRibbon;\n' + shader.vertexShader.replace(
                '#include <begin_vertex>', '#include <begin_vertex>\nvSilk = uv; vRibbon = position;'
            );
            shader.fragmentShader = 'varying vec2 vSilk; varying vec3 vRibbon;\n' + shader.fragmentShader.replace('#include <envmap_fragment>', `
                vec3 eye = normalize(vViewPosition);
                vec3 ray = reflect(-eye, normal);
                float u = vSilk.x;
                float grazing = 1.0 - abs(dot(eye,normal));
                float flash = pow(max(dot(ray,normalize(vec3(-0.38,0.53,0.76))),0.), 11.);
                float band = ray.x*0.72 + ray.y*0.51 + 0.46*u;
                float thread = exp(-16.*(band+0.23)*(band+0.23));
                float aa = max(0.002, fwidth(u)*0.45);
                float piping = 1.-smoothstep(0.055-aa,0.055+aa,abs(abs(u)-0.84));
                vec3 dyed = diffuseColor.rgb;
                vec3 glow = mix(dyed, vec3(1.,0.89,0.67), 0.60);
                vec3 silk = outgoingLight * (0.58 - 0.31*max(normal.y,0.)) + dyed * vec3(0.36,0.25,0.21);
                silk *= 0.89 + u * 0.11 - 0.12*u*u;
                silk += glow * (0.45*thread + 0.37*grazing*grazing + 0.77*flash);
                silk = mix(silk, vec3(1.,0.81,0.49)*(0.81+0.5*thread), 0.83*piping);
                outgoingLight = silk * vSilk.y;
                revealGift(vRibbon.y, vec2(vRibbon.x + vRibbon.z*.47, vRibbon.y + u*.11),
                    .24, .50 + .50 * piping, outgoingLight);
            `);
            addReveal(shader);
        };
        return silk;
    }

    function createFinale(root, gifts, radius, floorY, garland) {
        const lastLamp = garland.getPoint(0);
        // All coordinates are in the rotating tree's space. Split the last lamp
        // into two trails on the ice and meet at the parcel facing the audience.
        const positions = [], targets = [], seeds = [];
        let seed = 571;
        const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
        function grain(x, y, z, toX, toY, toZ, start, kind, size) {
            positions.push(x, y, z);
            targets.push(toX, toY, toZ);
            seeds.push(start, kind, size, random());
        }
        const rim = radius * 1.20;
        const landing = .41, sweep = 1.27;
        const samples = compact ? 240 : 385;
        for (let j = 0; j < 72; j++) {
            const t = j / 71;
            const r = THREE.MathUtils.lerp(lastLamp.x, rim, t);
            const y = THREE.MathUtils.lerp(lastLamp.y, floorY + .03, t*t);
            const z = lastLamp.z + .14 * Math.sin(Math.PI * t);
            grain(r, y, z, r, y, z, t * landing, 0, .049);
        }
        for (const side of [-1, 1]) {
            for (let j = 0; j <= samples; j++) {
                const t = j / samples;
                const x = Math.cos(t * Math.PI), z = side * Math.sin(t * Math.PI);
                const start = landing + sweep * t;
                const r = rim + .018 * Math.sin(t * 16 + side);
                const y = floorY + .022;
                grain(x*r, y, z*r, x*r, y, z*r, start, 0, .047);
                // A softer reflection on the ice, with a few grains of blue light.
                if (j % 4 === 0) grain(x*r, y, z*r, x*r, y, z*r, start, 1, .26);
                const drift = r + (random() - .5) * .32;
                grain(x*drift, y + random()*.04, z*drift,
                    x*drift + .19*z, y + random()**3*.42, z*drift - .19*x, start, 2, .025 + random()**3*.063);
            }
        }
        // Echo the last turn of bulbs with falling sparks. The end of the
        // actual wire is at the back, often hidden behind the lower branches.
        for (let j = 0; j < (compact ? 140 : 260); j++) {
            const t = random();
            const point = garland.getPoint(t / 7.25);
            const r = Math.hypot(point.x,point.z);
            const spread = (r + .18 + random()*.38) / r;
            const x = point.x * spread, z = point.z * spread;
            const start = .09 - .21*t + random()*.45;
            grain(point.x,point.y,point.z,x,floorY+.024,z,start,5,.035+.057*random());
            if (j % 3 === 0) grain(x,floorY+.02,z,x,floorY+.02,z,start+.51,6,.3+.37*random());
        }
        for (const gift of gifts) {
            const { x, z } = gift.home;
            const distance = Math.hypot(x,z);
            const arc = Math.acos(THREE.MathUtils.clamp(x/distance,-1,1)) / Math.PI;
            const inner = distance < radius * .83;
            const start = landing + sweep * arc + (inner ? 0 : .115);
            gift.arrival = start;
            for (const piece of gift.parts) {
                piece.mesh.geometry.attributes.arrival.setX(piece.index, start);
            }

            const c = Math.cos(gift.spin), s = Math.sin(gift.spin);
            const height = gift.size * gift.proportions[0];
            const round = isRound(gift.index);
            const count = compact ? 54 : 92;
            for (let j = 0; j < count; j++) {
                // Trace the actual perimeter of each lid, base and upright seam.
                const band = j % 4, u = random()*4;
                const v = band === 0 ? .042 : band === 1 ? random()*.8 : .80;
                const a = round ? u : band === 1 ? Math.floor(u) : u;
                const dx = round ? Math.cos(a*Math.PI/2) : Math.max(-1, Math.min(1, 2*Math.abs(a-1.5)-2));
                const dz = round ? Math.sin(a*Math.PI/2) : Math.max(-1, Math.min(1, 2*Math.abs(a-2.5)-2));
                const width = gift.size * (v > .67 ? .544 : .505);
                const depth = width * .92 * gift.proportions[1];
                const tx = x + dx*width*c + dz*depth*s;
                const tz = z + dz*depth*c - dx*width*s;
                const offset = random() - .5;
                grain((x*rim + z*offset)/distance, floorY+.02, (z*rim - x*offset)/distance,
                    tx, floorY+v*height, tz, start + .09*v + random()*.09, 3, .028+.034*random());
                if (j % 6 === 0) {
                    grain(tx, floorY + height*.8, tz, tx + .55*offset, floorY + height + .19 + random()*.69,
                        tz+.35*random(), 2.03+.35*arc+random()*.30, 4, .037 + .055*random());
                }
            }
        }

        // The lit patch rests above the tree's contact decal, below the box shadows.
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const pool = ctx.createRadialGradient(64,64,0,64,64,64);
        pool.addColorStop(0,'#ffcc80');
        pool.addColorStop(.38,'rgba(255,148,71,.54)');
        pool.addColorStop(1,'rgba(255,93,32,0)');
        ctx.fillStyle = pool;
        ctx.fillRect(0,0,128,128);
        const reflection = new THREE.Mesh(new THREE.PlaneGeometry(5.1,3.35), new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending
        }));
        reflection.rotation.x = -Math.PI/2;
        reflection.position.set(0, floorY+.0005, .89);
        reflection.renderOrder = -1.45;
        reflection.visible = false;
        root.add(reflection);

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
        geometry.setAttribute('destination', new THREE.Float32BufferAttribute(targets,3));
        geometry.setAttribute('grain', new THREE.Float32BufferAttribute(seeds,4));
        const pixels = { value: 800 };
        const light = new THREE.Points(geometry, new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            uniforms: { clock, pixels },
            vertexShader: `
                uniform float clock, pixels;
                attribute vec3 destination;
                attribute vec4 grain;
                varying vec3 tint;
                varying float fade;
                void main() {
                    float t = clock - grain.x;
                    float kind = grain.y, size = grain.z, seed = grain.w;
                    vec3 p = position;
                    tint = vec3(1.,.63,.27);
                    if (kind < 1.5) {
                        float crest = 1. - smoothstep(.0,.095,abs(t));
                        fade = smoothstep(-.046,0.,t) * (1.-smoothstep(.06,.57,t));
                        if (kind < .5) {
                            tint = mix(tint,vec3(1.,.91,.63),crest);
                            size *= 1.+crest*1.1;
                            fade *= .38+.52*crest;
                        } else {
                            fade *= .055+.13*crest;
                        }
                    } else if (kind > 4.5) {
                        float u = clamp(t / (.46 + .25*seed),0.,1.);
                        p = mix(position,destination,vec3(sin(u*1.57),u*u,sin(u*1.57)));
                        fade = smoothstep(.0,.18,t) * (1. - smoothstep(.49,.78,t));
                        if (kind < 5.5) {
                            fade *= .58+.38*sin(19.*t+seed*21.);
                            tint = mix(tint,vec3(.83,.91,1.),seed*seed);
                        } else {
                            fade *= .09;
                        }
                    } else {
                        float drift = kind < 2.5 ? .79 : .83;
                        float gather = kind > 2.5 && kind < 3.5 ? 1. : 0.;
                        float u = smoothstep(-.05,mix(drift,.21,gather),t);
                        p = mix(p,destination,u);
                        p.y += .15 * sin(u*3.14159) * seed * gather;
                        p.x += sin(u*4.+seed*6.)*.085*sin(u*3.14159);
                        fade = smoothstep(-.07,.09,t) * (1.-smoothstep(.26,mix(drift,.54,gather),t));
                        fade *= .75 + .23*sin(18.*t+seed*42.);
                        if (seed < .19) tint = vec3(.47,.77,1.);
                        else tint = mix(tint,vec3(1.,.93,.73),seed);
                        if (kind > 3.5) fade *= .85 * (1.-smoothstep(3.03,3.39,clock));
                    }
                    vec4 eye = modelViewMatrix * vec4(p,1.);
                    gl_Position = projectionMatrix * eye;
                    gl_PointSize = clamp(pixels * size/max(.5,-eye.z),1.5,80.);
                }`,
            fragmentShader: `
                varying vec3 tint;
                varying float fade;
                void main() {
                    vec2 uv = gl_PointCoord*2.-1.;
                    float r = dot(uv,uv);
                    if (fade < .001 || r > 1.) discard;
                    float core = exp(-10.*r);
                    float alpha = fade * (core*.8 + .27*exp(-3.*r));
                    gl_FragColor = vec4(tint,alpha);
                }`
        }));
        const viewport = new THREE.Vector2();
        light.onBeforeRender = renderer => { pixels.value = renderer.getDrawingBufferSize(viewport).y; };
        light.name = 'gift-stardust';
        light.frustumCulled = false;
        light.visible = false;
        light.renderOrder = 1;
        root.add(light);
        return {
            light,
            get time() { return clock.value; },
            setTime(seconds) {
                clock.value = Math.min(4, seconds);
                light.visible = seconds > -.15 && seconds < 3.4;
                reflection.visible = seconds > -.3 && seconds < 2.76;
                if (reflection.visible) {
                    const { smoothstep } = THREE.MathUtils;
                    reflection.material.opacity = .53 * smoothstep(seconds,-.3,.68)
                        * (1-smoothstep(seconds,1.5,2.76));
                }
            }
        };
    }

    return { isRound, make, featured, createFinale };
}
