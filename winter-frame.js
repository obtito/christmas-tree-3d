async function createWinterFrameStyles(THREE, renderer) {
    const walnutWidth = 1.83;
    const walnutHeight = 2.21;
    const openingWidth = 1.44;
    const openingHeight = 1.82;
    const metalWidth = 1.66;
    const metalHeight = 2.04;

    // Inset, depth, texture coordinate and material for the next face in the cross-section.
    const walnutProfile = [
        [0, -0.13, 0], [0, -0.04, 0.055], [0.006, -0.01, 0.10],
        [0.02, 0.018, 0.158], [0.041, 0.044, 0.24], [0.067, 0.059, 0.36],
        [0.097, 0.063, 0.50], [0.129, 0.059, 0.64], [0.152, 0.046, 0.75],
        [0.168, 0.026, 0.82, 1], [0.175, 0.018, 0.86, 1], [0.179, 0.011, 0.89],
        [0.185, 0.015, 0.92], [0.191, 0.009, 0.947, 2],
        [0.195, -0.031, 0.972, 2], [0.195, -0.105, 0.985, 2], [0, -0.13, 1]
    ];
    const metalProfile = [
        [0, -0.112, 0], [0, -0.028, 0.075], [0.003, -0.008, 0.13, 1],
        [0.008, 0.017, 0.205, 1], [0.019, 0.039, 0.29, 1], [0.023, 0.044, 0.344],
        [0.030, 0.045, 0.39], [0.071, 0.045, 0.70], [0.078, 0.044, 0.748, 2],
        [0.081, 0.031, 0.78, 2], [0.086, 0.031, 0.817, 2], [0.089, 0.038, 0.85, 1],
        [0.094, 0.039, 0.88, 1], [0.103, 0.019, 0.922, 1], [0.109, 0.01, 0.951, 2],
        [0.11, -0.035, 0.973, 2], [0.11, -0.1, 0.989, 2], [0, -0.112, 1]
    ];

    // CC0 sources: Poly Haven Black Walnut Veneer 02 and ambientCG Metal 009.
    const loader = new THREE.TextureLoader();
    const [woodMaps, steelMaps] = await Promise.all([
        loadMaps('walnut', () => createWalnutFrameMaps(THREE)),
        loadMaps('steel', () => createBrushedMetalFrameMaps(THREE))
    ]);
    const environment = createStudioEnvironment();
    const walnutSpec = {
        color: new THREE.Color(0x865e49).convertSRGBToLinear(),
        envMapIntensity: 0.39, metalness: 0, roughness: 0.72,
        normalScale: new THREE.Vector2(0.44, 0.54),
        clearcoat: 0.56, clearcoatRoughness: 0.52, clearcoatRoughnessMap: woodMaps.roughness,
        clearcoatNormalMap: woodMaps.normal, clearcoatNormalScale: new THREE.Vector2(0.16, 0.20)
    };
    const walnut = {
        geometry: miteredFrameGeometry(walnutWidth, walnutHeight, walnutProfile),
        materials: [
            material(walnutSpec, woodMaps),
            material({
                ...walnutSpec, color: new THREE.Color(0x664731).convertSRGBToLinear(),
                roughness: 0.8, clearcoat: 0.48
            }, woodMaps),
            material({ color: 0x20150f, roughness: 0.9, envMapIntensity: 0.26 })
        ]
    };
    const metal = {
        geometry: miteredFrameGeometry(metalWidth, metalHeight, metalProfile),
        materials: [
            material({
                color: 0xf3f4f6, envMapIntensity: 0.91, metalness: 0.92, roughness: 0.79,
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
        const uvs = [];
        const faces = [[], [], []];
        const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
        const grainOffsets = [0.102, 0.02, 0.226, 0.138];
        for (let rail = 0; rail < 4; rail++) {
            const ends = [corners[rail], corners[(rail + 1) % 4]];
            const span = (rail % 2 === 0 ? width : height) / walnutHeight;
            const start = positions.length / 3;
            for (const [inset, depth, textureV] of profile) {
                ends.forEach(([signX, signY], endpoint) => {
                    positions.push(signX * (width * 0.5 - inset), signY * (height * 0.5 - inset), depth);
                    const along = rail % 2 === 0 ? endpoint : 1 - endpoint;
                    uvs.push(grainOffsets[rail] + along * span * 0.73, textureV);
                });
            }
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
        geometry.computeVertexNormals();
        geometry.computeTangents();
        return geometry;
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
        width: walnutWidth,
        height: walnutHeight,
        createBody(name) {
            const finish = finishes[name];
            const materials = finish.materials.map(source => copyShaderSettings(source.clone(), source));
            return new THREE.Mesh(finish.geometry, materials);
        },
        setBodyFinish(body, name, opacity) {
            const finish = finishes[name];
            body.geometry = finish.geometry;
            finish.materials.forEach((source, index) => {
                const current = body.material[index];
                copyShaderSettings(current.copy(source), source);
                current.opacity = opacity;
                current.needsUpdate = true;
            });
        },
        matGeometry: new THREE.PlaneGeometry(openingWidth + 0.04, openingHeight + 0.04),
        matMaterial: new THREE.MeshBasicMaterial({
            color: 0x17191d, transparent: true, opacity: 0, depthWrite: false
        }),
        haloMaterial: new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(haloCanvas), blending: THREE.AdditiveBlending,
            transparent: true, opacity: 0, depthWrite: false
        })
    };
}
