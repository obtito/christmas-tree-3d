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

        const printWidth = 1.42;
        const printHeight = 1.80;
        const printAspect = printWidth / printHeight;
        const imageAspect = photograph.image.width / photograph.image.height;
        photograph.repeat.set(Math.min(1, printAspect / imageAspect), Math.min(1, imageAspect / printAspect));
        photograph.offset.set((1 - photograph.repeat.x) / 2, (1 - photograph.repeat.y) / 2);

        const printGeometry = new THREE.PlaneGeometry(printWidth, printHeight);
        const printMaterial = new THREE.MeshBasicMaterial({ map: photograph, toneMapped: false });
        const backingGeometry = new THREE.BoxGeometry(1.506, 1.886, 0.018);
        const backingMaterial = new THREE.MeshStandardMaterial({ color: 0x242625, metalness: 0, roughness: 0.84 });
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
            const rails = styles.createBody(view.dataset.finish);
            for (const material of rails.material) {
                material.transparent = false;
                material.opacity = 1;
                material.depthWrite = true;
                material.envMapIntensity = 0.68;
            }
            const liner = new THREE.Mesh(styles.matGeometry, linerMaterial);
            liner.position.z = -0.028;
            const print = new THREE.Mesh(printGeometry, printMaterial);
            print.position.z = -0.024;
            const backing = new THREE.Mesh(backingGeometry, backingMaterial);
            backing.position.z = -0.087;
            object.add(rails, liner, print, backing);
            scene.add(object);
            return object;
        });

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
            const fitDistance = Math.max(styles.height * 0.62, styles.width * 0.61 / narrowestAspect) / halfTangent;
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

startFrameStudio();
