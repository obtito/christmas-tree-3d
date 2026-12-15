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
    const handoffAt = 8.55;
    const growthSeconds = 9.2;
    const giftsAt = handoffAt + 8.15; // Last lamp arrives at the foot of the spiral.
    const duration = giftsAt + 3.4;
    let encoreTime = null;

    function liftCue(t) {
        const beat=t/handoffAt;
        // Match the light's velocity to the first lamp as the outline fills.
        const finalRate=7/(growthSeconds+.45);
        return 5.8*beat+(handoffAt*finalRate-5.8)*beat*beat*(beat-1);
    }

    // Same lift and radius as the four zero-delay grains in the opening vertex shader.
    // The screen-space trail follows these heads through the start of their ascent.
    function traceLights(seconds,rotation,points,width,height) {
        const beat=liftCue(seconds);
        const lift=THREE.MathUtils.smoothstep(beat,-.62,2.08);
        for(let k=0;k<4;k++) {
            const angle=k*Math.PI*.5+3.58*beat+.38*Math.sin(beat*2.8+k);
            const radius=(1-lift)*(1.57+.24*Math.sin(angle*1.5-beat))+.09;
            const y=THREE.MathUtils.lerp(-1.53+.30*Math.sin(angle+k*.95),1.79,lift);
            const p=points[k];
            p.set(radius*Math.cos(angle-rotation),y,radius*Math.sin(angle-rotation));
            p.applyMatrix4(film.matrixWorld).project(camera);
            p.x=(p.x+1)*width*.5;
            p.y=(1-p.y)*height*.5;
        }
    }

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
        const cue = seconds < handoffAt ? liftCue(seconds)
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
        duration, handoffAt, giftsAt, materializeAt, foliageAt, render, traceLights,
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
