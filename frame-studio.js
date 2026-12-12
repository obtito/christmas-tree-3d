async function startFrameStudio() {
    'use strict';

    const comparison = document.getElementById('studio-comparison');
    const status = document.getElementById('studio-status');
    const views = [...comparison.querySelectorAll('.studio-view')];

    try {
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000, 0);
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.9;
        renderer.autoClear = false;
        renderer.domElement.className = 'studio-canvas';
        renderer.domElement.setAttribute('aria-hidden', 'true');
        comparison.append(renderer.domElement);

        const [styles, photograph] = await Promise.all([
            createWinterFrameStyles(THREE, renderer),
            new THREE.TextureLoader().loadAsync('frame-materials/studio-photo.webp')
        ]);
        photograph.encoding = THREE.sRGBEncoding;
        photograph.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

        const mount = styles.mountForAspect(photograph.image.width / photograph.image.height);
        const printGeometry = new THREE.PlaneGeometry(mount.printWidth, mount.printHeight);
        const printMaterial = new THREE.MeshBasicMaterial({ map: photograph, toneMapped: false });
        const backing = createFrameBacking(mount);
        const linerMaterial = styles.matMaterial.clone();
        linerMaterial.transparent = false;
        linerMaterial.opacity = 1;
        linerMaterial.depthWrite = true;

        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xf4f1ed, 0x343a41, 0.53));
        const key = new THREE.DirectionalLight(0xffefe0, 0.88);
        key.position.set(-3, 4, 4.6);
        scene.add(key);
        const fill = new THREE.DirectionalLight(0xe4eeff, 0.43);
        fill.position.set(3.5, 0.4, 2.5);
        scene.add(fill);
        const edge = new THREE.DirectionalLight(0xffffff, 0.33);
        edge.position.set(1.8, 3, -4);
        scene.add(edge);
        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 28);

        const models = views.map(view => {
            const object = new THREE.Group();
            const rails = styles.createBody(view.dataset.finish, mount);
            for (const material of rails.material) {
                material.transparent = false;
                material.opacity = 1;
                material.depthWrite = true;
            }
            const liner = new THREE.Mesh(mount.mat, linerMaterial);
            const print = new THREE.Mesh(printGeometry, printMaterial);
            print.position.z = styles.printDepth;
            object.add(rails, liner, print, backing.clone(), styles.createGlass(mount));
            scene.add(object);
            return object;
        });

        const frameBounds = new THREE.Box3().setFromObject(models[0]).getSize(new THREE.Vector3());
        let frameRequested = false;
        let canvasWidth = 0;
        let canvasHeight = 0;
        const controls = createFrameStudioControls(views, {
            zoomOut: document.getElementById('studio-zoom-out'),
            zoomIn: document.getElementById('studio-zoom-in'),
            reset: document.getElementById('studio-reset')
        }, invalidate);

        function invalidate() {
            if (frameRequested) return;
            frameRequested = true;
            requestAnimationFrame(draw);
        }

        function draw() {
            frameRequested = false;
            const bounds = comparison.getBoundingClientRect();
            const width = Math.round(bounds.width);
            const height = Math.round(bounds.height);
            if (width < 1 || height < 1) return;
            if (width !== canvasWidth || height !== canvasHeight) {
                canvasWidth = width;
                canvasHeight = height;
                renderer.setSize(width, height, false);
            }
            const viewBounds = views.map(view => view.getBoundingClientRect());
            if (viewBounds.some(view => view.width < 1 || view.height < 1)) return;
            const narrowestAspect = Math.min(...viewBounds.map(view => view.width / view.height));
            const halfTangent = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
            const fitDistance = Math.max(frameBounds.y * 0.62, frameBounds.x * 0.61 / narrowestAspect) / halfTangent;
            const { yaw, pitch, zoom } = controls.pose;
            camera.position.set(0, 0, fitDistance / zoom);
            for (const model of models) model.rotation.set(pitch, yaw, 0, 'YXZ');

            renderer.setScissorTest(false);
            renderer.clear();
            renderer.setScissorTest(true);
            for (const [index, view] of viewBounds.entries()) {
                const left = Math.round(view.left - bounds.left);
                const right = Math.round(view.right - bounds.left);
                const bottom = height - Math.round(view.bottom - bounds.top);
                const top = height - Math.round(view.top - bounds.top);
                const viewWidth = right - left;
                const viewHeight = top - bottom;
                camera.aspect = viewWidth / viewHeight;
                camera.updateProjectionMatrix();
                renderer.setViewport(left, bottom, viewWidth, viewHeight);
                renderer.setScissor(left, bottom, viewWidth, viewHeight);
                models.forEach((model, modelIndex) => { model.visible = index === modelIndex; });
                renderer.render(scene, camera);
            }
            if (!status.hidden) {
                status.hidden = true;
                comparison.setAttribute('aria-busy', 'false');
            }
        }

        const resize = new ResizeObserver(invalidate);
        resize.observe(comparison);
        for (const view of views) resize.observe(view);
        invalidate();
    } catch (error) {
        comparison.setAttribute('aria-busy', 'false');
        status.textContent = '无法加载 3D 预览，请刷新页面重试。';
        console.error('Frame studio initialization failed:', error);
    }
}

// The studio allows a full turn. Share the rear hardware across the two display frames.
function createFrameBacking(mount) {
    // Pressed fibre and the shallow contact shadow beneath the recessed back.
    const backingMaterial = new THREE.MeshStandardMaterial({ color: 0x332b24, roughness: 0.94 });
    backingMaterial.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec2 boardUV;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nboardUV = uv;'
        );
        shader.fragmentShader = 'varying vec2 boardUV;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
            #include <map_fragment>
            vec2 paper = boardUV;
            vec2 cell = floor(paper * vec2(320.0, 620.0));
            float grain = fract(52.982 * fract(dot(cell, vec2(0.06711, 0.00584))));
            vec2 edges = min(paper, 1.0 - paper);
            float light = smoothstep(0.0, 0.035, min(edges.x, edges.y));
            diffuseColor.rgb *= (0.84 + grain * 0.32) * mix(0.36, 1.0, light);
        `);
    };
    const board = new THREE.Mesh(
        new THREE.BoxGeometry(mount.openingWidth + 0.018, mount.openingHeight + 0.018, 0.04),
        backingMaterial
    );
    board.position.z = -0.096;
    const back = new THREE.Group();
    back.position.z = -0.02;
    back.rotation.y = Math.PI;
    board.add(back);

    const brass = new THREE.MeshStandardMaterial({ color: 0xc7a368, metalness: 0.57, roughness: 0.42 });
    const black = new THREE.MeshStandardMaterial({ color: 0x313031, roughness: 0.64 });
    const head = new THREE.CylinderGeometry(0.016, 0.019, 0.008, 16);
    head.rotateX(Math.PI / 2);
    const slot = new THREE.BoxGeometry(0.023, 0.004, 0.001);
    function screw(x, y, depth, angle) {
        const cap = new THREE.Mesh(head, brass);
        cap.position.set(x, y, depth);
        const cut = new THREE.Mesh(slot, black);
        cut.position.z = 0.004;
        cut.rotation.z = angle;
        cap.add(cut);
        back.add(cap);
    }

    const tab = new THREE.BoxGeometry(0.145, 0.046, 0.011);
    for (const sign of [-1, 1]) {
        const edge = sign * mount.openingWidth / 2;
        for (const y of [-0.29, 0.29]) {
            const clip = new THREE.Mesh(tab, black);
            clip.position.set(edge - sign * 0.02, y * mount.openingHeight, 0.019);
            back.add(clip);
            screw(edge + sign * 0.027, clip.position.y, 0.028, sign + y);
        }
    }

    // A bevelled brass hanger with a recessed, notched opening.
    const plate = new THREE.Shape();
    plate.moveTo(-0.154, -0.046);
    plate.lineTo(0.154, -0.046);
    plate.absarc(0.154, 0, 0.046, -Math.PI / 2, Math.PI / 2, false);
    plate.lineTo(-0.154, 0.046);
    plate.absarc(-0.154, 0, 0.046, Math.PI / 2, 1.5 * Math.PI, false);
    const hole = new THREE.Path();
    hole.moveTo(-0.11, -0.025);
    for (let tooth = 0; tooth < 11; tooth++) {
        hole.lineTo(-0.10 + 0.02 * tooth, -0.012);
        hole.lineTo(-0.09 + 0.02 * tooth, -0.025);
    }
    hole.lineTo(0.11, 0.022);
    hole.lineTo(-0.11, 0.022);
    hole.closePath();
    plate.holes.push(hole);
    const hanger = new THREE.Mesh(new THREE.ExtrudeGeometry(plate, {
        depth: 0.012, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2
    }), brass);
    hanger.position.set(0, mount.openingHeight / 2 - 0.115, 0.003);
    back.add(hanger);
    for (const side of [-1, 1]) screw(side * 0.154, hanger.position.y, 0.02, side * 0.35);
    return board;
}

startFrameStudio();
