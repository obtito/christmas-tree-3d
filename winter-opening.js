function createWinterOpening(THREE, renderer, camera, { needleAnchors, topperCenter, garlandPath }) {
    const { treeHeight } = needleAnchors;
    const scene = new THREE.Scene();
    const film = new THREE.Group();
    scene.add(film);
    // The particle skeleton and the finished branches share a projection throughout the show.
    const scale = treeHeight / 3.52;
    const offset = treeHeight * 0.5 - 1.72 * scale;
    film.scale.setScalar(scale);
    film.position.y = offset;
    const starTarget = { y: (topperCenter.y - offset) / scale, z: topperCenter.z / scale };
    const trails = new THREE.Group();
    film.add(trails);
    const dust = createOpeningDust(THREE, trails, needleAnchors, garlandPath);
    const atmosphere = createOpeningAtmosphere(THREE, film, starTarget);
    const handoffAt = 9.65;
    const growthSeconds = 9.2;
    const giftsAt = 17.8; // Last lamp arrives at the foot of the spiral.
    const duration = giftsAt + 3.4;
    let encoreTime = null;

    function materializeAt(seconds) {
        return THREE.MathUtils.clamp((seconds - handoffAt) / growthSeconds, 0, 1);
    }

    // The blades take time to unfurl. Give the lamp just a small head start.
    function foliageAt(progress) {
        return THREE.MathUtils.clamp((progress - 0.014) / 0.986, 0, 1);
    }

    function render(seconds, interactiveScene, rotation) {
        encoreTime = null;
        trails.visible = true;
        const growth = foliageAt(materializeAt(seconds));
        // Give the ribbons a gentler lift, then wind down the tree a little
        // faster. The spark follows the same clock until the first lamp lights.
        const t = seconds / handoffAt;
        const cue = seconds < handoffAt ? 5.8 * t * (0.88 + 0.12 * t)
            : 5.8 + 7 * (seconds - handoffAt) / (growthSeconds + 0.45);
        const parent = seconds >= handoffAt ? interactiveScene : scene;
        if (film.parent !== parent) parent.add(film);
        dust.update(cue, renderer.domElement.height, rotation, growth);
        // Keep the fireworks on their original beat, then answer the last bow with a glint.
        atmosphere.update(cue, growth, true, seconds - giftsAt);
        renderer.render(parent, camera);
    }

    renderer.compile(scene, camera);
    return {
        duration, handoffAt, giftsAt, materializeAt, foliageAt, render,
        // Play the same four rose-gold bursts again without moving the tree
        // or constructing hundreds of individual firework meshes on every tap.
        celebrate(interactiveScene) {
            if (encoreTime !== null) return;
            encoreTime = 10.35;
            trails.visible = false;
            interactiveScene.add(film);
        },
        updateCelebration(delta, showStar) {
            if (encoreTime === null) return;
            encoreTime += delta;
            atmosphere.update(encoreTime, 1, showStar);
            if (encoreTime >= 13) {
                film.parent?.remove(film);
                encoreTime = null;
            }
        },
        createGestureDust(interactiveScene) {
            const layer = new THREE.Group();
            layer.scale.setScalar(scale);
            layer.position.y = offset;
            const gestureDust = dust.createGestureDust();
            layer.add(gestureDust.object);
            interactiveScene.add(layer);
            return gestureDust;
        },
        detach() {
            encoreTime = null;
            film.parent?.remove(film);
        }
    };
}
