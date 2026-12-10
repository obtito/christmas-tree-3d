'use strict';

function createWinterCardArt() {
    const width = 512;
    const height = 640;

    function polarGlow(ctx, x, y, radius, color) {
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    function polygon(ctx, points, color) {
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (const point of points.slice(1)) ctx.lineTo(...point);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }

    function sparkle(ctx, x, y, radius, color) {
        polygon(ctx, [
            [x, y - radius], [x + radius * 0.17, y - radius * 0.18],
            [x + radius * 0.72, y], [x + radius * 0.17, y + radius * 0.18],
            [x, y + radius], [x - radius * 0.17, y + radius * 0.18],
            [x - radius * 0.72, y], [x - radius * 0.17, y - radius * 0.18]
        ], color);
    }

    function speckles(ctx, seed, count, extent = height) {
        function random() {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 0x100000000;
        }

        for (let i = 0; i < count; i++) {
            const x = 30 + random() * (width - 60);
            const y = 24 + random() * extent;
            const radius = 0.6 + random() * 2.15;
            ctx.fillStyle = `rgba(212, 232, 254, ${0.12 + random() * 0.64})`;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function makeCard(top, bottom, draw) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        const background = ctx.createLinearGradient(0, 0, width * 0.4, height);
        background.addColorStop(0, top);
        background.addColorStop(1, bottom);
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, width, height);
        draw(ctx);

        ctx.strokeStyle = 'rgba(246, 211, 152, 0.36)';
        ctx.lineWidth = 2;
        ctx.strokeRect(16, 16, width - 32, height - 32);
        ctx.strokeStyle = 'rgba(246, 211, 152, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(22, 22, width - 44, height - 44);
        return canvas;
    }

    const detective = makeCard('#091630', '#190e22', ctx => {
        polarGlow(ctx, 246, 273, 300, 'rgba(79, 158, 245, 0.68)');
        polarGlow(ctx, 250, 440, 156, 'rgba(204, 43, 73, 0.48)');
        speckles(ctx, 37, 190);

        ctx.save();
        ctx.translate(256, 306);
        ctx.rotate(-0.12);
        for (const radius of [184, 195, 214]) {
            ctx.strokeStyle = 'rgba(172, 218, 255, 0.18)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash(radius === 195 ? [3, 7] : []);
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.setLineDash([]);

        ctx.strokeStyle = '#f9d895';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-166, -57);
        ctx.lineTo(-126, -38);
        ctx.moveTo(-30, -38);
        ctx.quadraticCurveTo(0, -68, 30, -38);
        ctx.moveTo(126, -38);
        ctx.lineTo(166, -57);
        ctx.stroke();

        for (const x of [-80, 80]) {
            const glass = ctx.createLinearGradient(x - 55, -92, x + 52, 56);
            glass.addColorStop(0, '#58b5ec');
            glass.addColorStop(0.38, '#184e91');
            glass.addColorStop(1, '#091733');
            ctx.beginPath();
            ctx.arc(x, -25, 55, 0, Math.PI * 2);
            ctx.fillStyle = glass;
            ctx.fill();
            ctx.lineWidth = 7;
            ctx.strokeStyle = '#fff1c9';
            ctx.stroke();
            ctx.save();
            ctx.clip();
            polygon(ctx, [[x - 69, -3], [x + 18, -87], [x + 36, -80], [x - 62, 16]], 'rgba(215, 247, 255, 0.23)');
            polygon(ctx, [[x - 46, 23], [x + 50, -68], [x + 54, -56], [x - 35, 27]], 'rgba(215, 247, 255, 0.27)');
            ctx.restore();
        }

        const silk = ctx.createLinearGradient(-100, 69, 15, 143);
        silk.addColorStop(0, '#ff8c9d');
        silk.addColorStop(0.5, '#ed3657');
        silk.addColorStop(1, '#8c133a');
        polygon(ctx, [[-113, 64], [-14, 91], [15, 90], [114, 62], [107, 141], [13, 114], [-13, 115], [-105, 143]], silk);
        polygon(ctx, [[-112, 64], [-8, 96], [-12, 105], [-107, 83]], 'rgba(255, 175, 179, 0.5)');
        polygon(ctx, [[114, 63], [11, 96], [14, 104], [112, 80]], 'rgba(255, 175, 179, 0.5)');
        ctx.fillStyle = '#f75a72';
        ctx.fillRect(-16, 90, 32, 27);
        ctx.restore();

        sparkle(ctx, 368, 151, 33, '#ffe4a9');
        sparkle(ctx, 103, 450, 24, '#c3ecff');
        sparkle(ctx, 361, 495, 13, '#ffe4a9');
        sparkle(ctx, 161, 119, 14, '#c3ecff');
    });

    const lantern = makeCard('#07142a', '#173249', ctx => {
        polarGlow(ctx, 355, 201, 285, 'rgba(46, 138, 205, 0.64)');
        speckles(ctx, 526, 140, 362);
        ctx.fillStyle = '#c9edff';
        ctx.beginPath();
        ctx.arc(330, 145, 34, 0, Math.PI * 2);
        ctx.fill();
        polarGlow(ctx, 330, 145, 102, 'rgba(172, 220, 255, 0.35)');

        polygon(ctx, [[16, 371], [126, 239], [174, 282], [208, 247], [253, 320], [340, 229], [401, 285], [496, 230], [496, 624], [16, 624]], '#244f78');
        polygon(ctx, [[96, 276], [126, 239], [174, 282], [208, 247], [232, 285], [211, 273], [198, 286], [174, 300], [143, 266], [124, 273]], '#8bb8d3');
        polygon(ctx, [[307, 264], [340, 229], [401, 285], [432, 267], [401, 305], [361, 276], [346, 261], [332, 268]], '#9cc9e1');
        polygon(ctx, [[16, 468], [134, 400], [241, 414], [321, 382], [496, 420], [496, 624], [16, 624]], '#5f8caf');
        polygon(ctx, [[16, 518], [98, 495], [170, 502], [237, 485], [327, 513], [451, 492], [496, 508], [496, 624], [16, 624]], '#92bad0');

        function pine(x, y, scale, color) {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(scale, scale);
            polygon(ctx, [[0, -143], [24, -96], [15, -99], [40, -62], [29, -63], [58, -18], [6, -20], [6, 0], [-6, 0], [-6, -20], [-58, -18], [-30, -63], [-40, -62], [-15, -99], [-24, -96]], color);
            polygon(ctx, [[0, -143], [23, -98], [7, -102], [-7, -96], [-24, -96]], '#8dbbd6');
            polygon(ctx, [[-24, -72], [-29, -62], [-7, -64], [3, -72], [33, -69], [26, -80], [11, -80], [2, -75]], '#6e9bb9');
            ctx.restore();
        }

        pine(77, 519, 1.95, '#0c263f');
        pine(133, 482, 0.92, '#173852');
        pine(374, 482, 1.06, '#193b56');
        pine(448, 562, 2.11, '#0b233c');
        pine(405, 576, 1.12, '#102e44');

        polarGlow(ctx, 258, 478, 173, 'rgba(255, 174, 70, 0.6)');
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#775350';
        ctx.beginPath();
        ctx.arc(260, 364, 27, Math.PI, Math.PI * 2);
        ctx.stroke();
        polygon(ctx, [[218, 381], [302, 381], [321, 410], [199, 410]], '#3e2734');
        polygon(ctx, [[220, 413], [300, 413], [291, 508], [226, 508]], '#ffb764');
        polarGlow(ctx, 261, 463, 60, 'rgba(255, 237, 182, 0.86)');
        polygon(ctx, [[222, 511], [296, 511], [306, 531], [210, 531]], '#462936');
        ctx.strokeStyle = '#654149';
        ctx.lineWidth = 7;
        ctx.strokeRect(223, 410, 73, 100);
        ctx.beginPath();
        ctx.moveTo(260, 410);
        ctx.lineTo(260, 510);
        ctx.stroke();
        polygon(ctx, [[259, 485], [251, 472], [260, 446], [270, 465], [270, 476]], '#fff6d5');
        sparkle(ctx, 276, 420, 12, '#fff1bf');
        speckles(ctx, 482, 62, 520);
    });

    const atlas = makeCard('#11152d', '#0c1530', ctx => {
        polarGlow(ctx, 260, 258, 315, 'rgba(91, 79, 210, 0.56)');
        polarGlow(ctx, 400, 450, 254, 'rgba(33, 155, 202, 0.39)');
        speckles(ctx, 2026, 290);

        const x = 256;
        const y = 332;
        ctx.strokeStyle = 'rgba(167, 207, 248, 0.28)';
        ctx.lineWidth = 1.2;
        for (const radius of [73, 118, 161, 201, 215]) {
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        for (let i = 0; i < 72; i++) {
            const theta = i * Math.PI / 36;
            const inner = i % 6 === 0 ? 183 : 194;
            ctx.beginPath();
            ctx.moveTo(x + inner * Math.cos(theta), y + inner * Math.sin(theta));
            ctx.lineTo(x + 201 * Math.cos(theta), y + 201 * Math.sin(theta));
            ctx.stroke();
        }

        const trail = [[168, 534], [179, 452], [113, 456], [225, 402], [179, 390], [145, 374], [255, 330], [196, 320], [243, 281], [220, 254], [277, 216], [264, 179], [295, 146]];
        ctx.strokeStyle = 'rgba(129, 211, 255, 0.68)';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(...trail[0]);
        for (const point of trail.slice(1)) ctx.lineTo(...point);
        ctx.stroke();
        const branches = [[311, 449], [362, 442], [329, 388], [353, 363], [289, 351], [332, 317], [293, 302], [321, 248], trail[10], trail[12]];
        ctx.beginPath();
        ctx.moveTo(...branches[0]);
        for (const point of branches.slice(1)) ctx.lineTo(...point);
        ctx.stroke();
        for (const [sx, sy] of [...trail, ...branches]) {
            polarGlow(ctx, sx, sy, 19, 'rgba(124, 198, 255, 0.48)');
            sparkle(ctx, sx, sy, 9, '#d9f4ff');
        }
        polarGlow(ctx, 295, 146, 51, 'rgba(255, 168, 95, 0.55)');
        sparkle(ctx, 295, 146, 27, '#ffda93');
        sparkle(ctx, 380, 159, 14, '#ffe8b8');
        sparkle(ctx, 118, 231, 17, '#d1eaff');
        sparkle(ctx, 391, 469, 24, '#ffe8b8');
        sparkle(ctx, 241, 557, 13, '#d1eaff');
    });

    return [detective, lantern, atlas];
}
