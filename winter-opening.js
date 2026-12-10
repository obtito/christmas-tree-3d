function createWinterOpening(THREE, renderer, camera, { needleAnchors, topperCenter }) {
    const { treeHeight } = needleAnchors;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060c);
    const film = new THREE.Group();
    scene.add(film);
    // The skeleton uses a smaller local coordinate system. Register it to the
    // interactive tree before the first frame so both share one fixed camera.
    const scale = treeHeight / 3.52;
    const offset = treeHeight * 0.5 - 1.72 * scale;
    film.scale.setScalar(scale);
    film.position.y = offset;
    const starTarget = { y: (topperCenter.y - offset) / scale, z: topperCenter.z / scale };
    const dust = createOpeningDust(THREE, film, needleAnchors);
    const atmosphere = createOpeningAtmosphere(THREE, film, starTarget);
    const title = createTitle();
    film.add(title);

    const bufferSize = new THREE.Vector2();
    const { smoothstep: smooth, clamp } = THREE.MathUtils;
    const handoffAt = 20.65;
    const duration = handoffAt + 7;

    function materializeAt(seconds) {
        return clamp((seconds - handoffAt) / (duration - handoffAt - 0.14), 0, 1);
    }

    function createTitle() {
        const canvas = document.createElement('canvas');
        canvas.width = 1400;
        canvas.height = 340;
        const ctx = canvas.getContext('2d');
        const text = 'Merry Christmas';
        const face = '"Snell Roundhand", "Apple Chancery", "URW Chancery L", "Brush Script MT", cursive';
        ctx.font = '168px ' + face;
        const fontSize = Math.min(200, 168 * 1160 / ctx.measureText(text).width);
        ctx.font = fontSize + 'px ' + face;
        ctx.textAlign = 'center';
        const metrics = ctx.measureText(text);
        const baseline = (canvas.height + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
        ctx.shadowColor = 'rgba(255, 192, 119, .85)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#ffe9c7';
        ctx.fillText(text, 700, baseline);
        const material = new THREE.ShaderMaterial({
            uniforms: {
                lettering: { value: new THREE.CanvasTexture(canvas) },
                center: { value: new THREE.Vector2() }, span: { value: new THREE.Vector2() },
                opacity: { value: 1 }
            },
            vertexShader: `
                uniform vec2 center, span;
                varying vec2 letterUV;
                void main() {
                    letterUV = uv;
                    gl_Position = vec4(center + position.xy * span, 0.0, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D lettering;
                uniform float opacity;
                varying vec2 letterUV;
                void main() {
                    vec4 ink = texture2D(lettering, letterUV);
                    gl_FragColor = vec4(ink.rgb, ink.a * opacity);
                }
            `,
            transparent: true, depthTest: false, depthWrite: false
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
        mesh.frustumCulled = false;
        mesh.renderOrder = 100;
        return mesh;
    }

    function render(seconds, interactiveScene, rotation) {
        renderer.getDrawingBufferSize(bufferSize);
        const aspect = bufferSize.x / bufferSize.y;
        const progress = materializeAt(seconds);
        const backdrop = smooth(seconds, handoffAt, duration - 0.2);
        const sharingScene = seconds >= handoffAt;
        const parent = sharingScene ? interactiveScene : scene;
        if (film.parent !== parent) parent.add(film);
        dust.update(seconds, bufferSize.y, rotation, progress);
        atmosphere.update(seconds, { progress, backdrop });

        const endTitle = seconds >= 19;
        const text = title.material.uniforms;
        text.opacity.value = endTitle ? smooth(seconds, 19.25, 20) * (1 - smooth(progress, 0, 0.63)) : 1 - smooth(seconds, 0.93, 1.55);
        title.visible = text.opacity.value > 0.001;
        const narrow = aspect < 0.95;
        text.center.value.set(endTitle ? (narrow ? 0.37 : 0.53) : 0, endTitle ? (narrow ? 0.79 : 0.65) : 0.09);
        const width = endTitle ? (narrow ? 0.98 : 0.65) : (narrow ? 1.69 : 0.96);
        text.span.value.set(width, width * aspect * 340 / 1400);

        renderer.render(parent, camera);
    }

    renderer.compile(scene, camera);
    return {
        duration, handoffAt, materializeAt, render,
        createGestureDust(interactiveScene) {
            const layer = new THREE.Group();
            layer.scale.setScalar(scale);
            layer.position.y = offset;
            const gestureDust = dust.createGestureDust();
            layer.add(gestureDust.object);
            interactiveScene.add(layer);
            return gestureDust;
        },
        detach() { film.parent?.remove(film); }
    };
}
