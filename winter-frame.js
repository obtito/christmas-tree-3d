async function createWinterFrameStyles(THREE, renderer) {
    // Inset, depth, texture coordinate and material for the next face in the cross-section.
    const walnutProfile = [
        [0, -0.13, 0], [0, -0.025, 0.13], [0.004, -0.008, 0.15],
        [0.014, 0.009, 0.20], [0.022, 0.015, 0.24], [0.030, 0.017, 0.26],
        [0.123, 0.013, 0.62], [0.133, 0.010, 0.66], [0.149, -0.001, 0.72],
        [0.162, -0.019, 0.78], [0.170, -0.022, 0.82], [0.173, -0.021, 0.84, 1],
        [0.178, -0.014, 0.86, 1], [0.185, -0.014, 0.89, 1],
        [0.190, -0.020, 0.92, 2], [0.195, -0.032, 0.95, 2],
        [0.195, -0.115, 0.99, 2], [0, -0.13, 1]
    ];
    const metalProfile = [
        [0, -0.135, 0], [0, -0.038, 0.15], [0.002, -0.029, 0.17, 1],
        [0.004, -0.024, 0.19], [0.004, 0.021, 0.27, 1],
        [0.015, 0.033, 0.33, 1], [0.019, 0.035, 0.35],
        [0.080, 0.035, 0.70], [0.084, 0.034, 0.72, 1],
        [0.093, 0.025, 0.77, 2], [0.100, -0.014, 0.84, 2],
        [0.110, -0.026, 0.90, 2], [0.110, -0.115, 0.98, 2], [0, -0.135, 1]
    ];

    // CC0 sources: Poly Haven Black Walnut Veneer 02 and ambientCG Metal 009.
    const loader = new THREE.TextureLoader();
    const [woodMaps, steelMaps] = await Promise.all([
        loadMaps('walnut', () => createWalnutFrameMaps(THREE)),
        loadMaps('steel', () => createBrushedMetalFrameMaps(THREE))
    ]);
    const environment = createStudioEnvironment();
    const walnutSpec = {
        color: new THREE.Color(0x846958).convertSRGBToLinear(),
        envMapIntensity: 0.39, metalness: 0, roughness: 0.72,
        normalScale: new THREE.Vector2(0.44, 0.54),
        clearcoat: 0.32, clearcoatRoughness: 0.65, clearcoatRoughnessMap: woodMaps.roughness,
        clearcoatNormalMap: woodMaps.normal, clearcoatNormalScale: new THREE.Vector2(0.16, 0.20)
    };
    const walnut = {
        profile: walnutProfile, rail: 0.195,
        materials: [
            material(walnutSpec, woodMaps),
            material({ color: 0xc9ab7b, metalness: 0.78, roughness: 0.38, envMapIntensity: 0.72 }),
            material({ color: 0x20150f, roughness: 0.9, envMapIntensity: 0.26 })
        ]
    };
    const metal = {
        profile: metalProfile, rail: 0.110,
        materials: [
            material({
                color: 0xf3f4f6, envMapIntensity: 0.91, metalness: 0.94, roughness: 0.66,
                normalScale: new THREE.Vector2(0.32, 0.58)
            }, steelMaps, true),
            material({ color: 0xbec9d4, envMapIntensity: 0.94, metalness: 0.96, roughness: 0.24 }),
            material({ color: 0x222833, metalness: 0.63, roughness: 0.62, envMapIntensity: 0.36 })
        ]
    };
    const finishes = { walnut, metal };

    async function loadMaps(name, fallback) {
        const names = ['color', 'normal', 'roughness'];
        const results = await Promise.allSettled(names.map(kind => loader.loadAsync(`frame-materials/${name}-${kind}.webp`)));
        const maps = results.every(result => result.status === 'fulfilled')
            ? Object.fromEntries(names.map((kind, index) => [kind, results[index].value]))
            : fallback();
        if (results.some(result => result.status === 'rejected')) {
            for (const result of results) if (result.status === 'fulfilled') result.value.dispose();
        }
        maps.color.encoding = THREE.sRGBEncoding;
        for (const map of Object.values(maps)) {
            map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        }
        return maps;
    }

    function createStudioEnvironment() {
        const width = 256;
        const height = 128;
        const pixels = new Uint8Array(width * height * 4);
        const panels = [
            [0.80, 0.60, 0.055, 0.24, 4.2, 3.696, 3.024],
            [0.67, 0.77, 0.026, 0.13, 2.1, 2.3, 2.8],
            [0.89, 0.45, 0.024, 0.17, 1.3, 1.6, 2.0],
            [0.26, 0.48, 0.054, 0.18, 1.6, 1.9, 2.3]
        ];
        // A warm key and narrower cool strips retain bright edges in the prefiltered map.
        for (let y = 0; y < height; y++) {
            const v = y / height;
            for (let x = 0; x < width; x++) {
                const u = x / width;
                const base = 0.11 + 0.063 * v;
                let r = base;
                let g = base * 1.04;
                let b = base * 1.17;
                for (const [centerU, centerV, spanU, spanV, red, green, blue] of panels) {
                    const deltaU = Math.min(Math.abs(u - centerU), 1 - Math.abs(u - centerU)) / spanU;
                    const deltaV = (v - centerV) / spanV;
                    const glow = Math.exp(-(deltaU ** 4 + deltaV ** 4) * 1.6);
                    r += glow * red;
                    g += glow * green;
                    b += glow * blue;
                }
                const exponent = Math.ceil(Math.log2(Math.max(r, g, b)));
                const factor = 255 * 2 ** -exponent;
                const offset = (y * width + x) * 4;
                pixels[offset] = Math.round(r * factor);
                pixels[offset + 1] = Math.round(g * factor);
                pixels[offset + 2] = Math.round(b * factor);
                pixels[offset + 3] = exponent + 128;
            }
        }
        const source = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
        source.encoding = THREE.RGBEEncoding;
        source.mapping = THREE.EquirectangularReflectionMapping;
        source.needsUpdate = true;
        const generator = new THREE.PMREMGenerator(renderer);
        const result = generator.fromEquirectangular(source);
        generator.dispose();
        source.dispose();
        return result;
    }

    function material(options, maps, brushed = false) {
        const layers = maps ? { map: maps.color, normalMap: maps.normal, roughnessMap: maps.roughness } : {};
        const finish = new THREE.MeshPhysicalMaterial({
            ...layers, ...options, envMap: environment.texture,
            transparent: true, opacity: 0, depthWrite: false
        });
        if (brushed) finish.vertexTangents = true;
        const oiledWalnut = maps === woodMaps;
        finish.customProgramCacheKey = () => brushed ? 'winter-frame-brushed-pbr' :
            (oiledWalnut ? 'winter-frame-oiled-walnut' : 'winter-frame-pbr');
        finish.onBeforeCompile = shader => {
            if (oiledWalnut) {
                // Darker fibers absorb more oil. Keep the reflected light independent of the stain.
                shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
                    #include <map_fragment>
                    float woodLuma = dot(diffuseColor.rgb / diffuse, vec3(0.2126, 0.7152, 0.0722));
                    diffuseColor.rgb *= clamp(pow(woodLuma / 0.18, 1.15), 0.48, 1.52);
                `);
            }
            if (brushed) {
                const reflection = THREE.ShaderChunk.lights_fragment_maps.replace(
                    'geometry.viewDir, geometry.normal, material.specularRoughness, maxMipLevel',
                    'geometry.viewDir, brushedNormal, material.specularRoughness, maxMipLevel'
                );
                shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', `
                    vec3 brushedNormal = geometry.normal;
                    #ifdef USE_TANGENT
                        vec3 brushCross = normalize( cross( geometry.normal, tangent ) );
                        vec3 aligned = cross( cross( brushCross, geometry.viewDir ), brushCross );
                        if ( dot( aligned, aligned ) > 0.00001 ) {
                            float spread = 1.0 - 0.62 * ( 1.0 - material.specularRoughness );
                            brushedNormal = normalize( mix( normalize( aligned ), geometry.normal, spread * spread * spread * spread ) );
                        }
                    #endif
                    ${reflection}
                `);
            }
            if (renderer.outputEncoding === THREE.LinearEncoding) {
                shader.fragmentShader = shader.fragmentShader.replace('#include <encodings_fragment>', `
                    gl_FragColor.rgb = max( gl_FragColor.rgb, vec3(0.0) );
                    gl_FragColor.rgb /= vec3(1.0) + 0.35 * gl_FragColor.rgb;
                    gl_FragColor = LinearTosRGB( gl_FragColor );
                `);
            }
        };
        return finish;
    }

    function miteredFrameGeometry(width, height, profile) {
        const positions = [];
        const normals = [];
        const uvs = [];
        const faces = [[], [], []];
        const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
        const outward = [[0, 1], [1, 0], [0, -1], [-1, 0]];
        const grainOffsets = [0.102, 0.02, 0.226, 0.138];
        const crossSectionNormals = profile.slice(1).map(([inset, depth], i) =>
            new THREE.Vector2(depth - profile[i][1], inset - profile[i][0]).normalize());
        for (let rail = 0; rail < 4; rail++) {
            const ends = [corners[rail], corners[(rail + 1) % 4]];
            const length = rail % 2 === 0 ? width : height;
            const start = positions.length / 3;
            profile.forEach(([inset, depth, textureV], i) => {
                // Both ends of the same moulding share its profile normal, including at the mitres.
                const previous = crossSectionNormals[Math.max(0, i - 1)];
                const next = crossSectionNormals[Math.min(i, crossSectionNormals.length - 1)];
                const normal = previous.clone().add(next).normalize();
                ends.forEach(([signX, signY], endpoint) => {
                    positions.push(signX * (width * 0.5 - inset), signY * (height * 0.5 - inset), depth);
                    normals.push(outward[rail][0] * normal.x, outward[rail][1] * normal.x, normal.y);
                    const fromEnd = rail % 2 === 0 ? endpoint : 1 - endpoint;
                    const along = fromEnd ? length - inset : inset;
                    uvs.push(grainOffsets[rail] + along * 0.73 / 2.21, textureV);
                });
            });
            for (let section = 0; section < profile.length - 1; section++) {
                const a = start + section * 2;
                faces[profile[section][3] ?? 0].push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geometry.setIndex(faces.flat());
        let offset = 0;
        for (const [index, indices] of faces.entries()) {
            geometry.addGroup(offset, indices.length, index);
            offset += indices.length;
        }
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geometry.computeTangents();
        return geometry;
    }

    // A window mount with a shadow under the rail and an exposed bevel at the print.
    // Its aperture follows the photograph, so panoramic and square prints keep their full image.
    const printDepth = -0.049;
    const mounts = new Map();
    function mountForAspect(aspect) {
        if (mounts.has(aspect)) return mounts.get(aspect);
        const printWidth = 1.62 * Math.min(1, aspect);
        const printHeight = 1.62 * Math.min(1, 1 / aspect);
        const openingWidth = printWidth + 0.18;
        const openingHeight = printHeight + 0.18;
        const mount = {
            printWidth, printHeight, openingWidth, openingHeight,
            mat: createMatGeometry(openingWidth, openingHeight, printWidth, printHeight),
            geometries: new Map()
        };
        mounts.set(aspect, mount);
        return mount;
    }

    function railsForMount(mount, finish) {
        if (!mount.geometries.has(finish)) {
            const width = mount.openingWidth + finish.rail * 2;
            const height = mount.openingHeight + finish.rail * 2;
            mount.geometries.set(finish, miteredFrameGeometry(width, height, finish.profile));
        }
        return mount.geometries.get(finish);
    }

    function createMatGeometry(openingWidth, openingHeight, printWidth, printHeight) {
        const halfWidth = printWidth / 2;
        const halfHeight = printHeight / 2;
        const overlap = Math.min(0.004, halfWidth * 0.05, halfHeight * 0.05);
        const rings = [
            [openingWidth / 2 + 0.012, openingHeight / 2 + 0.012, -0.036, 0x948c7c],
            [openingWidth / 2 - 0.018, openingHeight / 2 - 0.018, -0.036, 0xd7d0c1],
            [halfWidth + 0.014, halfHeight + 0.014, -0.036, 0xdad4c6],
            [halfWidth + 0.010, halfHeight + 0.010, -0.036, 0xf1ecdf],
            [halfWidth - overlap, halfHeight - overlap, printDepth + 0.001, 0xc4bdac]
        ];
        const positions = [], colors = [], indices = [];
        for (const [w, h, depth, hex] of rings) {
            const color = new THREE.Color(hex);
            if (renderer.outputEncoding === THREE.sRGBEncoding) color.convertSRGBToLinear();
            for (const [x, y] of [[-w, h], [w, h], [w, -h], [-w, -h]]) {
                positions.push(x, y, depth);
                colors.push(color.r, color.g, color.b);
            }
        }
        for (let band = 0; band < rings.length - 1; band++) {
            for (let side = 0; side < 4; side++) {
                const a = band * 4 + side, b = band * 4 + (side + 1) % 4;
                indices.push(a, a + 4, b, a + 4, b + 4, b);
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setIndex(indices);
        return geometry;
    }

    // One shared pane. Reflections stay in view space as the rails turn under the light.
    const glassGeometry = new THREE.PlaneGeometry(1, 1);
    function createGlass(mount) {
        const glass = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false,
            vertexShader: `
                varying vec3 eye, facing;
                varying vec2 paneUV;
                void main() {
                    vec4 point = modelViewMatrix * vec4(position, 1.0);
                    eye = -point.xyz;
                    facing = normalMatrix * normal;
                    paneUV = uv;
                    gl_Position = projectionMatrix * point;
                }
            `,
            fragmentShader: `
                varying vec3 eye, facing;
                varying vec2 paneUV;
                uniform float opacity;
                void main() {
                    vec3 v = normalize(eye);
                    vec3 n = normalize(facing);
                    vec3 light = reflect(-v, n);
                    float rim = pow(1.0 - clamp(dot(v, n), 0.0, 1.0), 4.0);
                    float stripe = light.x + 0.55 * light.y + 0.33;
                    float panel = smoothstep(-0.18, -0.14, stripe) * (1.0 - smoothstep(-0.12, 0.08, stripe));
                    float glint = 1.0 - smoothstep(0.0, 0.022, abs(stripe - 0.018));
                    float bounce = smoothstep(0.0, 1.0, paneUV.y);
                    float shine = 0.006 + 0.15 * rim + bounce * (0.070 * panel + 0.027 * glint);
                    gl_FragColor = vec4(0.88, 0.94, 1.0, opacity * shine);
                }
            `,
            uniforms: { opacity: { value: 1 } }
        });
        const pane = new THREE.Mesh(glassGeometry, glass);
        pane.scale.set(mount.openingWidth, mount.openingHeight, 1);
        pane.position.z = -0.032;
        pane.renderOrder = 1;
        return pane;
    }

    function copyShaderSettings(target, source) {
        target.onBeforeCompile = source.onBeforeCompile;
        target.customProgramCacheKey = source.customProgramCacheKey;
        target.vertexTangents = source.vertexTangents;
        return target;
    }

    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 154;
    const halo = haloCanvas.getContext('2d');
    halo.shadowBlur = 19;
    halo.shadowColor = '#edbe87';
    halo.fillStyle = '#fff2ce';
    halo.fillRect(28, 33, 72, 88);

    return {
        mountForAspect, createGlass, printDepth,
        createBody(name, mount) {
            const finish = finishes[name];
            const materials = finish.materials.map(source => copyShaderSettings(source.clone(), source));
            return new THREE.Mesh(railsForMount(mount, finish), materials);
        },
        setBodyFinish(body, mount, name, opacity) {
            const finish = finishes[name];
            body.geometry = railsForMount(mount, finish);
            finish.materials.forEach((source, index) => {
                const current = body.material[index];
                copyShaderSettings(current.copy(source), source);
                current.opacity = opacity;
                current.needsUpdate = true;
            });
        },
        matMaterial: new THREE.MeshBasicMaterial({
            vertexColors: true, toneMapped: false, transparent: true, opacity: 0, depthWrite: false
        }),
        haloMaterial: new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(haloCanvas), blending: THREE.AdditiveBlending,
            transparent: true, opacity: 0, depthWrite: false
        })
    };
}
