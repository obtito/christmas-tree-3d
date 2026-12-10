'use strict';

function createFrameStudioControls(views, actions, invalidate) {
    const initialPose = { yaw: -0.29, pitch: 0.07, zoom: 1 };
    const pose = { ...initialPose };
    const minZoom = 0.75;
    const maxZoom = 1.7;
    const maxPitch = 0.85;
    const keyStep = 0.13;
    const zoomStep = 1.16;
    let drag = null;

    function updateButtons() {
        actions.zoomIn.disabled = pose.zoom >= maxZoom;
        actions.zoomOut.disabled = pose.zoom <= minZoom;
        actions.reset.disabled = pose.yaw === initialPose.yaw && pose.pitch === initialPose.pitch && pose.zoom === initialPose.zoom;
    }

    function setPose(yaw, pitch, zoom) {
        pitch = Math.min(maxPitch, Math.max(-maxPitch, pitch));
        zoom = Math.min(maxZoom, Math.max(minZoom, zoom));
        if (pose.yaw === yaw && pose.pitch === pitch && pose.zoom === zoom) return;
        Object.assign(pose, { yaw, pitch, zoom });
        updateButtons();
        invalidate();
    }

    function zoomBy(factor) {
        setPose(pose.yaw, pose.pitch, pose.zoom * factor);
    }

    function reset() {
        setPose(initialPose.yaw, initialPose.pitch, initialPose.zoom);
    }

    function startDrag(event) {
        if (drag || event.button !== 0 || !event.isPrimary) return;
        const view = event.currentTarget;
        view.setPointerCapture(event.pointerId);
        drag = { view, id: event.pointerId, x: event.clientX, y: event.clientY };
        view.classList.add('is-dragging');
        view.focus({ preventScroll: true });
        event.preventDefault();
    }

    function moveDrag(event) {
        if (!drag || event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        drag.x = event.clientX;
        drag.y = event.clientY;
        setPose(pose.yaw + dx * 0.009, pose.pitch + dy * 0.008, pose.zoom);
    }

    function endDrag(event) {
        if (!drag || event.pointerId !== drag.id) return;
        drag.view.classList.remove('is-dragging');
        drag = null;
    }

    function handleWheel(event) {
        if (event.deltaY === 0) return;
        const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? event.currentTarget.clientHeight : 1;
        event.preventDefault();
        zoomBy(Math.exp(-event.deltaY * scale * 0.002));
    }

    function handleKey(event) {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        switch (event.key) {
            case 'ArrowLeft': setPose(pose.yaw - keyStep, pose.pitch, pose.zoom); break;
            case 'ArrowRight': setPose(pose.yaw + keyStep, pose.pitch, pose.zoom); break;
            case 'ArrowUp': setPose(pose.yaw, pose.pitch - keyStep, pose.zoom); break;
            case 'ArrowDown': setPose(pose.yaw, pose.pitch + keyStep, pose.zoom); break;
            case '+':
            case '=': zoomBy(zoomStep); break;
            case '−':
            case '-': zoomBy(1 / zoomStep); break;
            case 'Home': reset(); break;
            default: return;
        }
        event.preventDefault();
    }

    for (const view of views) {
        view.addEventListener('pointerdown', startDrag);
        view.addEventListener('pointermove', moveDrag);
        view.addEventListener('pointerup', endDrag);
        view.addEventListener('pointercancel', endDrag);
        view.addEventListener('lostpointercapture', endDrag);
        view.addEventListener('wheel', handleWheel, { passive: false });
        view.addEventListener('keydown', handleKey);
    }
    actions.zoomIn.addEventListener('click', () => zoomBy(zoomStep));
    actions.zoomOut.addEventListener('click', () => zoomBy(1 / zoomStep));
    actions.reset.addEventListener('click', reset);
    updateButtons();
    return { pose };
}
