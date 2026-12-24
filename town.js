"use strict";

/* The playable town. World units: x runs right, y runs down, and the pavement is y = 0.
   Every building opens the article on the page whose id matches its own, so the text lives only in index.html. */
{
    const stage = document.getElementById("stage");
    const canvas = document.getElementById("town");
    const panel = document.getElementById("panel");
    const pop = document.getElementById("pop");
    const enterButton = document.getElementById("enter");
    const intro = document.getElementById("intro");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");

    const INK = "#1d1250";
    const C = { yellow: "#ffd21f", pink: "#ff5fa2", orange: "#ff8a2a", green: "#2fc46b", blue: "#38b6ff", purple: "#8f63f4", red: "#ff4b3e", cream: "#fff3d6", white: "#ffffff", night: "#2b1a78", steel: "#dbe2f4" };
    const FONT = '"Bagel Fat One", "Arial Rounded MT Bold", system-ui, sans-serif';

    let g = canvas.getContext("2d");
    let dusk = 0; // 0 is morning at the start of the street, 1 is evening at the station

    /* ---------- Drawing helpers ---------- */
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const mix = (a, b, t) => {
        const [x, y] = [hex(a), hex(b)];
        return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
    };
    const ramp = (stops, t) => {
        const at = clamp(t, 0, 1) * (stops.length - 1);
        const i = Math.min(stops.length - 2, Math.floor(at));
        return mix(stops[i], stops[i + 1], at - i);
    };
    const paint = (fill, line = 5) => {
        if (fill) { g.fillStyle = fill; g.fill(); }
        if (line) { g.lineWidth = line; g.lineJoin = "round"; g.strokeStyle = INK; g.stroke(); }
    };
    const box = (x, y, w, h, fill, r = 0, line = 5) => { g.beginPath(); g.roundRect(x, y, w, h, r); paint(fill, line); };
    const disc = (x, y, r, fill, line = 5) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); paint(fill, line); };
    const oval = (x, y, rx, ry, fill, line = 5) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); paint(fill, line); };
    const poly = (points, fill, line = 5) => {
        g.beginPath();
        points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        paint(fill, line);
    };
    const stroke = (points, color = INK, width = 5) => {
        g.beginPath();
        points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.lineWidth = width; g.lineCap = g.lineJoin = "round"; g.strokeStyle = color; g.stroke();
    };
    const shade = (x, y, w, h) => { g.fillStyle = "rgba(29,18,80,.16)"; g.fillRect(x, y, w, h); };
    const at = (x, y, draw, { rotate = 0, sx = 1, sy = 1 } = {}) => {
        g.save(); g.translate(x, y); g.rotate(rotate); g.scale(sx, sy); draw(); g.restore();
    };
    const write = (text, x, y, size, color = INK, max = Infinity) => {
        g.font = `${size}px ${FONT}`;
        const wide = g.measureText(text).width;
        if (wide > max) g.font = `${size * max / wide}px ${FONT}`;
        g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color;
        g.fillText(text, x, y);
    };
    const house = (w, h, color) => {
        box(-w / 2, -h, w, h, color, 0, 0);
        shade(w / 2 - w * 0.14, -h, w * 0.14, h);
        box(-w / 2, -h, w, h, null);
    };
    const sign = (text, x, y, w, h, back, front = INK) => { box(x - w / 2, y - h / 2, w, h, back, 8); write(text, x, y + 1, h * 0.62, front, w - 24); };
    const pane = (x, y, w, h) => {
        box(x, y, w, h, mix("#c4f1ff", "#ffe066", dusk), 3);
        if (dusk < 0.6) stroke([[x + w * 0.25, y + h * 0.55], [x + w * 0.55, y + h * 0.2]], "#ffffff", 5);
    };
    const door = (x, w = 74, h = 104, color = C.white) => {
        box(x - w / 2, -h, w, h, color, [10, 10, 0, 0]);
        box(x - w / 2 + 11, -h + 12, w - 22, h * 0.42, mix("#c4f1ff", "#ffe066", dusk), 5, 4);
        disc(x + w / 2 - 15, -h * 0.36, 4.5, INK, 0);
    };
    const awning = (x, y, w, a, b = C.white) => {
        const n = Math.round(w / 34);
        const s = w / n;
        for (let i = 0; i < n; i++) {
            g.beginPath();
            g.moveTo(x - w / 2 + i * s, y); g.lineTo(x - w / 2 + (i + 1) * s, y);
            g.lineTo(x - w / 2 + (i + 1) * s, y + 28);
            g.arc(x - w / 2 + (i + 0.5) * s, y + 28, s / 2, 0, Math.PI);
            g.closePath(); paint(i % 2 ? b : a, 4);
        }
    };
    const note = (x, y, s, color) => at(x, y, () => {
        stroke([[7, 0], [7, -30], [26, -36], [26, -6]], INK, 9);
        stroke([[7, 0], [7, -30], [26, -36], [26, -6]], color, 4);
        oval(1, 0, 8, 6, color, 3); oval(20, -6, 8, 6, color, 3);
    }, { sx: s, sy: s });
    const claw = (x, y, flip, bite) => at(x, y, () => {
        disc(0, 0, 34, C.red);
        for (const side of [-1, 1]) at(6, -16, () => {
            g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(side * 48 - 6, -34, side * 10, -78); g.quadraticCurveTo(side * 4, -40, 6, 0); g.closePath(); paint(C.red);
        }, { rotate: side * bite });
    }, { sx: flip });

    /* ---------- Buildings ---------- */
    const stall = (color, icon) => (t) => {
        for (const x of [-88, 88]) box(x - 5, -176, 10, 176, C.white, 0, 4);
        box(-96, -78, 192, 78, color, 4);
        shade(66, -76, 28, 74);
        box(-104, -90, 208, 16, C.white, 4);
        icon(t);
        awning(0, -196, 220, color);
    };
    const hawker = (color, name, icon) => (t) => {
        box(-108, -236, 216, 236, mix("#fff8e8", "#ffe9b0", dusk), 0, 4);
        box(-100, -228, 200, 88, color, 4);
        icon(t);
        write(name, 0, -122, 24, INK, 196);
        box(-108, -84, 216, 84, C.steel, 0);
        g.fillStyle = color;
        for (let i = 0; i < 6; i++) if (i % 2) g.fillRect(-105 + i * 35, -66, 35, 62);
        box(-114, -98, 228, 18, C.white, 4);
    };

    const PLACES = [
        {
            id: "seagate", name: "Seagate", x: 1500, w: 580, h: 400,
            ledges: [[190, -178, 190, true], [0, -300, 580]],
            draw(t) {
                for (let i = 0; i < 4; i++) poly([[-290 + i * 145, -300], [-290 + i * 145, -376], [-145 + i * 145, -300]], i % 2 ? C.white : C.red);
                house(580, 300, C.yellow);
                // An open hard disk, because that is what the factory makes
                box(-262, -286, 300, 206, C.steel, 18);
                disc(-140, -184, 88, "#f7f9ff");
                at(-140, -184, () => {
                    g.fillStyle = "#b9c5ea";
                    for (const a of [0, Math.PI]) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 82, a, a + 0.75); g.fill(); }
                }, { rotate: t * 3 });
                disc(-140, -184, 26, C.blue); disc(-140, -184, 8, INK, 0);
                at(6, -112, () => { poly([[-10, -12], [-116, -34], [-118, -24], [-10, 12]], C.orange); disc(0, 0, 19, C.orange); disc(0, 0, 6, INK, 0); }, { rotate: 0.12 + Math.sin(t * 2.6) * 0.17 });
                // Conveyor belt
                for (let i = 0; i < 4; i++) {
                    const x = -262 + ((t * 46 + i * 80) % 320);
                    if (x < 24) { box(x, -62, 36, 30, C.orange, 3, 4); stroke([[x + 18, -62], [x + 18, -48]], INK, 4); }
                }
                box(-272, -34, 336, 24, C.night, 12);
                for (let i = 0; i < 7; i++) disc(-256 + i * 50, -22, 7, C.white, 3);
                door(190); awning(190, -178, 190, C.red);
                sign("Seagate", 190, -236, 180, 58, C.white);
            },
        },
        {
            id: "cyberarmy", name: "CyberArmy", x: 2200, w: 360, h: 470,
            ledges: [[20, -170, 170, true], [20, -400, 300]],
            draw(t) {
                // Tangkuban Parahu, the flat-topped volcano outside Bandung
                poly([[-330, 0], [-205, -262], [-160, -246], [-96, -266], [60, 0]], C.green);
                poly([[-205, -262], [-160, -246], [-96, -266], [-120, -214], [-150, -232], [-182, -210]], "#a4ecbd", 4);
                at(20, 0, () => {
                    house(300, 400, C.pink);
                    for (const x of [-132, 82]) for (const y of [-356, -290]) pane(x, y, 50, 50);
                    g.beginPath(); g.moveTo(0, -376); g.quadraticCurveTo(38, -350, 66, -354); g.quadraticCurveTo(70, -258, 0, -222); g.quadraticCurveTo(-70, -258, -66, -354); g.quadraticCurveTo(-38, -350, 0, -376); paint(C.white);
                    stroke([[-28, -318], [-8, -300], [-28, -282]], INK, 9);
                    if (Math.sin(t * 5) > -0.2) stroke([[6, -280], [32, -280]], C.red, 9);
                    sign("CyberArmy", 0, -200, 220, 46, C.yellow);
                });
                door(20); awning(20, -170, 170, C.blue);
                stroke([[90, -400], [90, -462]], INK, 6); disc(90, -462, 9, C.red);
            },
        },
        {
            id: "saf", name: "Singapore Armed Forces", x: 2860, view: 680, w: 520, h: 440,
            ledges: [[90, -210, 300], [-150, -372, 170]],
            draw(t) {
                for (const x of [-205, -95]) stroke([[x, 0], [x + (x < -150 ? 14 : -14), -250]], INK, 16);
                for (const x of [-205, -95]) stroke([[x, 0], [x + (x < -150 ? 14 : -14), -250]], "#a9743f", 7);
                stroke([[-200, -40], [-108, -170]], INK, 7); stroke([[-100, -40], [-192, -170]], INK, 7);
                box(-222, -330, 144, 90, "#6bab4f"); pane(-206, -314, 112, 38);
                // The lookout sweeps the street
                at(-150, -292, () => { box(-30, -12, 60, 22, INK, 8, 0); disc(-28, 0, 14, C.white, 4); disc(28, 0, 14, C.white, 4); }, { rotate: Math.sin(t) * 0.14 });
                poly([[-240, -328], [-196, -372], [-104, -372], [-60, -328]], C.red);
                at(90, 0, () => {
                    box(-150, -210, 300, 210, "#7cc05c", 0, 0);
                    g.save(); g.beginPath(); g.rect(-150, -210, 300, 210); g.clip();
                    for (const [x, y, rx, ry, c] of [[-120, -170, 60, 28, "#4b8a43"], [10, -200, 70, 22, "#b98d4d"], [120, -130, 50, 40, "#4b8a43"], [-90, -50, 66, 26, "#b98d4d"], [90, -20, 70, 30, "#4b8a43"]]) oval(x, y, rx, ry, c, 0);
                    g.restore();
                    shade(108, -210, 42, 210); box(-150, -210, 300, 210, null);
                    door(0); sign("SAF", 0, -152, 150, 58, C.white);
                    pane(-128, -100, 50, 50); pane(76, -100, 50, 50);
                });
                stroke([[214, -210], [214, -404]], INK, 7);
                at(214, -402, () => {
                    // Drawn in upright strips so the whole flag, moon and stars included, ripples together
                    const ripple = (x) => Math.sin(t * 3.4 - x * 0.05) * 5 * (x / 114);
                    const edge = (y) => Array.from({ length: 13 }, (_, i) => [i * 9.5, y + ripple(i * 9.5)]);
                    poly([...edge(0), ...edge(38).reverse()], C.red, 0);
                    poly([...edge(38), ...edge(76).reverse()], C.white, 0);
                    poly([...edge(0), ...edge(76).reverse()], null, 5);
                    const lift = ripple(26);
                    disc(23, 19 + lift, 14, C.white, 0); disc(29, 19 + lift, 13, C.red, 0);
                    for (let i = 0; i < 5; i++) {
                        const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
                        const x = 35 + Math.cos(a) * 8, y = 19.5 + lift + Math.sin(a) * 8;
                        poly(Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 1.4 : 3.6, b = -Math.PI / 2 + k * Math.PI / 5; return [x + Math.cos(b) * r, y + Math.sin(b) * r]; }), C.white, 0);
                    }
                });
            },
        },
        {
            id: "csit", name: "Centre for Strategic Infocomm Technologies", x: 3490, w: 400, h: 480,
            ledges: [[-90, -172, 150, true], [0, -320, 400]],
            draw(t) {
                at(96, -330, () => {
                    stroke([[0, 10], [0, -40]], INK, 14);
                    at(0, -62, () => {
                        g.beginPath(); g.arc(0, 0, 70, -0.3, Math.PI - 0.3); g.closePath(); paint(C.white);
                        stroke([[4, 10], [30, -62]], INK, 6); disc(30, -64, 10, C.red);
                    }, { rotate: Math.sin(t * 0.7) * 0.35 });
                });
                house(400, 320, C.blue);
                // Server racks behind glass
                box(-4, -238, 172, 210, C.night, 8);
                for (let r = 0; r < 6; r++) {
                    box(10, -226 + r * 33, 144, 24, "#4b38a8", 4, 3);
                    for (let c = 0; c < 6; c++) disc(24 + c * 15, -214 + r * 33, 4.5, Math.sin(t * 4 + r * 2.1 + c * 5.3) > 0 ? "#7dffb0" : "#6f5bd0", 0);
                }
                door(-90); awning(-90, -172, 150, C.yellow);
                sign("CSIT", -90, -232, 150, 56, C.white);
                sign("R&D", 82, -274, 120, 40, C.pink);
            },
        },
        {
            id: "discord-bot", name: "Discord Music Bot", x: 4380, w: 460, h: 460,
            ledges: [[0, -172, 210, true], [0, -300, 330]],
            draw(t) {
                const beat = calm.matches ? 0 : Math.abs(Math.sin(t * 5));
                // The shop is wearing headphones
                const band = () => { g.beginPath(); g.ellipse(0, -290, 188, 142, 0, Math.PI, 0); };
                g.lineCap = "butt"; band(); g.lineWidth = 36; g.strokeStyle = INK; g.stroke(); band(); g.lineWidth = 26; g.strokeStyle = C.yellow; g.stroke();
                house(330, 300, C.purple);
                for (const s of [-1, 1]) at(s * 188, -238, () => { box(-32, -66, 64, 132, C.yellow, 26); box(s > 0 ? -40 : 14, -52, 26, 104, C.white, 12); });
                sign("Discord Music Bot", 0, -240, 280, 60, C.white);
                door(0); awning(0, -172, 210, C.pink);
                for (const x of [-116, 116]) {
                    box(x - 36, -120, 72, 120, C.night, 6);
                    disc(x, -88, 15 + beat * 3, C.pink, 4); disc(x, -40, 24 + beat * 4, C.yellow, 4); disc(x, -40, 8, INK, 0);
                }
                for (let i = 0; i < 3; i++) { const p = (t * 0.32 + i / 3) % 1; g.globalAlpha = 1 - p; note(-60 + i * 56 + Math.sin(t * 2 + i) * 14, -330 - p * 120, 1, [C.pink, C.white, C.orange][i]); g.globalAlpha = 1; }
            },
        },
        {
            id: "rift-rush", name: "Rift Rush", x: 5070, w: 480, h: 500,
            ledges: [[-190, -150, 110], [190, -260, 110], [0, -352, 250]],
            draw(t) {
                poly([[-168, 0], [-184, -190], [-126, -240], [-134, -330], [-70, -352], [70, -352], [134, -330], [126, -240], [184, -190], [168, 0]], "#4b35b0");
                poly([[126, -240], [184, -190], [168, 0], [120, 0], [96, -240]], "rgba(29,18,80,.25)", 0);
                for (let i = 3; i >= 0; i--) at(0, -106, () => {
                    g.beginPath();
                    for (let k = 0; k <= 40; k++) {
                        const a = k / 40 * Math.PI * 2;
                        const r = 1 + Math.sin(a * 5 + t * 3 + i) * 0.05;
                        g.lineTo(Math.cos(a) * (28 + i * 19) * r, Math.sin(a) * (42 + i * 20) * r);
                    }
                    g.closePath(); paint([C.white, C.yellow, C.pink, C.red][i], i === 3 ? 6 : 0);
                }, { rotate: Math.sin(t + i) * 0.06 });
                sign("Rift Rush", 0, -272, 210, 62, C.yellow);
                // Sword planted in the roof
                at(0, -352, () => { poly([[-13, 0], [-13, -84], [13, -84], [13, 0]], C.steel); shade(0, -82, 11, 80); box(-40, -98, 80, 16, C.yellow, 8); box(-8, -130, 16, 32, "#a9743f"); disc(0, -136, 11, C.red); });
                for (const [x, y, k] of [[-190, -150, 0], [190, -260, 2]]) at(x, y, () => { poly([[-55, 0], [55, 0], [30, 34], [4, 26], [-20, 42]], "#7b62e6"); box(-57, -4, 114, 14, "#7dffb0", 6); });
                for (let i = 0; i < 5; i++) { const p = (t * 0.5 + i / 5) % 1; disc(Math.sin(i * 9) * 90, -20 - p * 230, 7 * (1 - p), C.yellow, 0); }
            },
        },
        {
            id: "openclaw", name: "Agent Workflows on OpenClaw", x: 5720, w: 420, h: 540,
            ledges: [[0, -172, 180, true], [0, -440, 240]],
            draw(t) {
                const bite = calm.matches ? 0.1 : 0.05 + Math.max(0, Math.sin(t * 3)) * 0.25;
                stroke([[-110, -240], [-168, -262]], INK, 24); stroke([[110, -240], [168, -262]], INK, 24);
                claw(-172, -276, -1, bite); claw(172, -276, 1, bite);
                for (const s of [-1, 1]) at(s * 62, -446, () => { g.beginPath(); g.arc(0, 0, 42, Math.PI, 0); g.closePath(); paint(C.yellow); }, { rotate: s * 0.35 });
                house(240, 440, C.orange);
                disc(0, -330, 88, C.white);
                for (let i = 0; i < 12; i++) at(0, -330, () => stroke([[0, -76], [0, i % 3 ? -70 : -62]], INK, 6), { rotate: i * Math.PI / 6 });
                // Real Singapore time (UTC+8)
                const sg = Date.now() / 1000 + 8 * 3600;
                at(0, -330, () => stroke([[0, 0], [0, -38]], INK, 11), { rotate: (sg / 43200 % 1) * Math.PI * 2 });
                at(0, -330, () => stroke([[0, 0], [0, -60]], INK, 7), { rotate: (sg / 3600 % 1) * Math.PI * 2 });
                at(0, -330, () => stroke([[0, 12], [0, -64]], C.red, 4), { rotate: (Math.floor(sg) / 60 % 1) * Math.PI * 2 });
                disc(0, -330, 7, C.red, 0);
                door(0); awning(0, -172, 180, C.blue);
                sign("OpenClaw", 0, -210, 200, 46, C.white);
            },
        },
        {
            id: "recruiterplus", name: "RecruiterPlus", x: 6320, w: 420, h: 420,
            ledges: [[100, -172, 150, true], [0, -300, 400]],
            draw(t) {
                house(400, 300, C.green);
                // A name badge the size of the building
                poly([[-120, -380], [-96, -380], [-70, -270], [-94, -270]], C.red); poly([[-20, -380], [-44, -380], [-94, -270], [-70, -270]], C.pink);
                box(-164, -278, 164, 214, C.white, 16); box(-104, -264, 44, 12, C.steel, 6, 4);
                disc(-82, -194, 30, C.blue);
                g.beginPath(); g.moveTo(-132, -114); g.quadraticCurveTo(-130, -158, -82, -158); g.quadraticCurveTo(-34, -158, -32, -114); g.closePath(); paint(C.blue);
                stroke([[-128, -90], [-36, -90]], C.steel, 10);
                const yes = Math.sin(t * 1.4) > -0.3;
                disc(-8, -84, 27, yes ? C.yellow : C.steel);
                if (yes) stroke([[-20, -84], [-10, -74], [6, -96]], INK, 7);
                door(100); awning(100, -172, 150, C.orange);
                sign("RecruiterPlus", 100, -234, 186, 56, C.white);
            },
        },
        {
            id: "memory-game", name: "Custom Memory Card Game", x: 6950, w: 480, h: 500,
            ledges: [[-100, -108, 200], [0, -470, 440]],
            draw(t) {
                for (const x of [-206, -120, 60, 130, 200]) box(x - 9, -108, 18, 108, C.white, 0, 4);
                box(-220, -470, 440, 362, C.cream);
                for (const [i, c] of [C.pink, C.yellow, C.blue, C.green].entries()) { g.fillStyle = c; g.fillRect(-217 + i * 108.6, -467, 108.6, 356); }
                shade(166, -467, 51, 356);
                box(-220, -470, 440, 362, null);
                // Windows are cards that keep turning over
                for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
                    const k = (r * 5 + c * 3) % 8;
                    const turn = calm.matches ? (k % 3 ? 1 : -1) : Math.cos(clamp(Math.sin(t * 0.55 + k * 1.7) * 6 + 1, 0, Math.PI));
                    at(-163 + c * 108.6, -424 + r * 84, () => {
                        box(-27, -34, 54, 68, turn > 0 ? "#2f7bd6" : C.white, 6, 4);
                        if (turn > 0) { box(-19, -26, 38, 52, null, 3, 0); poly([[0, -17], [11, 0], [0, 17], [-11, 0]], C.white, 0); }
                        else if (k % 4 === 0) disc(0, 0, 14, C.red, 4);
                        else if (k % 4 === 1) poly([[0, -18], [17, 13], [-17, 13]], C.green, 4);
                        else if (k % 4 === 2) box(-13, -13, 26, 26, C.purple, 3, 4);
                        else poly([[0, -19], [15, 0], [0, 19], [-15, 0]], C.orange, 4);
                    }, { sx: Math.max(0.06, Math.abs(turn)) });
                }
                door(-20, 74, 98); sign("Memory Game", 0, -498, 250, 52, C.white);
            },
        },
        {
            id: "sneeze-bot", name: "Sneeze Bless Bot", x: 7580, w: 210, h: 240, ledges: [[0, -196, 210, true]],
            draw: stall(C.blue, (t) => {
                at(0, -98 + Math.sin(t * 4) * 3, () => { g.beginPath(); g.moveTo(-26, 0); g.quadraticCurveTo(-34, -44, -8, -58); g.quadraticCurveTo(2, -40, 20, -54); g.quadraticCurveTo(30, -24, 24, 0); g.closePath(); paint(C.white, 4); });
                write("Bless you!", 0, -38, 26, INK, 170);
            }),
        },
        {
            id: "marketplace", name: "Marketplace Monitor", x: 7850, w: 210, h: 240, ledges: [[0, -196, 210, true]],
            draw: stall(C.yellow, () => {
                box(-70, -152, 140, 64, C.white, 4, 4);
                stroke([[-56, -104], [-28, -122], [-4, -110], [24, -134], [52, -142]], C.red, 7);
                write("Prices", 0, -38, 26, INK, 170);
            }),
        },
        {
            id: "audio-checker", name: "Audio Checker", x: 8120, w: 210, h: 240, ledges: [[0, -196, 210, true]],
            draw: stall(C.pink, (t) => {
                for (let i = 0; i < 9; i++) { const h = 14 + Math.abs(Math.sin(t * 3 + i * 1.3)) * 34; box(-62 + i * 14, -122 - h / 2, 9, h, C.purple, 4, 3); }
                write("Audio", 0, -38, 26, INK, 170);
            }),
        },
        {
            id: "waste-guard", name: "Smart Waste Guard", x: 8820, w: 228, h: 300, ledges: [],
            draw: hawker(C.green, "Smart Waste Guard", (t) => {
                poly([[-19, -196], [19, -196], [14, -158], [-14, -158]], C.steel, 4);
                at(-20, -198, () => box(0, -8, 40, 8, C.white, 3, 4), { rotate: -Math.max(0, Math.sin(t * 2)) * 0.4 });
                // The camera's detection box
                const k = 1 + Math.sin(t * 4) * 0.05;
                at(0, -184, () => { for (const x of [-1, 1]) for (const y of [-1, 1]) stroke([[x * 38, y * 20], [x * 38, y * 32], [x * 24, y * 32]], C.yellow, 5); }, { sx: k, sy: k });
            }),
        },
        {
            id: "reminiscence", name: "Reminiscence Therapy", x: 9050, w: 228, h: 300, ledges: [],
            draw: hawker(C.pink, "Reminiscence Therapy", (t) => {
                const glad = Math.sin(t * 1.5) > -0.3;
                disc(-22, -184, 25, C.yellow, 4); disc(-30, -190, 3.5, INK, 0); disc(-14, -190, 3.5, INK, 0);
                g.beginPath(); g.moveTo(-33, -176); g.quadraticCurveTo(-22, glad ? -164 : -178, -11, -176); g.lineWidth = 4; g.lineCap = "round"; g.strokeStyle = INK; g.stroke();
                for (let i = 0; i < 4; i++) { const h = 8 + Math.abs(Math.sin(t * 4 + i * 1.3)) * 32; box(15 + i * 11, -184 - h / 2, 7, h, C.white, 3, 3); }
            }),
        },
        {
            id: "vaccine", name: "Vaccine Scheduling", x: 9280, w: 228, h: 300, ledges: [],
            draw: hawker(C.red, "Vaccine Scheduling", () => { box(-15, -218, 30, 68, C.white, 4, 4); box(-34, -199, 68, 30, C.white, 4, 4); box(-13, -197, 26, 26, C.white, 0, 0); }),
        },
        {
            id: "stamps", name: "Stamp Catalogue", x: 9510, w: 228, h: 300, ledges: [],
            draw: hawker(C.green, "Stamp Catalogue", () => {
                box(-32, -220, 64, 72, C.white, 2, 4); box(-23, -211, 46, 54, "#ffd9a8", 0, 3); disc(9, -194, 8, C.red, 0);
                poly([[-22, -159], [-6, -184], [6, -170], [12, -176], [22, -159]], C.purple, 0);
            }),
        },
        {
            id: "concrete", name: "Concrete Strength", x: 9740, w: 228, h: 300, ledges: [],
            draw: hawker(C.orange, "Concrete Strength", (t) => {
                at(-6, -186, () => { poly([[-34, -18], [6, -28], [34, -10], [34, 14], [6, 28], [-34, 18]], C.steel, 4); stroke([[-14, -20], [-2, 24]], INK, 5); stroke([[8, -24], [18, 20]], INK, 5); }, { rotate: Math.sin(t) * 0.08 });
            }),
        },
        {
            id: "textgen", name: "Text Generator", x: 9970, w: 228, h: 300, ledges: [],
            draw: hawker(C.blue, "Text Generator", () => {
                poly([[0, -204], [-48, -216], [-48, -164], [0, -152]], C.white, 4); poly([[0, -204], [48, -216], [48, -164], [0, -152]], C.cream, 4);
                for (const y of [-198, -185, -172]) { stroke([[-38, y - 4], [-10, y + 3]], C.purple, 4); stroke([[38, y - 4], [10, y + 3]], C.red, 4); }
            }),
        },
        {
            id: "c-project", name: "Broadband in C", x: 10200, w: 228, h: 300, ledges: [],
            draw: hawker(C.yellow, "Broadband in C", (t) => {
                box(-46, -220, 92, 70, C.night, 8, 4); write("C", -10, -184, 42, C.white);
                if (Math.sin(t * 5) > 0) box(16, -172, 16, 7, "#7dffb0", 0, 0);
            }),
        },
        {
            id: "contact-card", name: "the station", x: 10880, w: 700, h: 480,
            ledges: [[0, -214, 700], [0, -420, 640]],
            draw(t) {
                for (const x of [-290, 290]) box(x - 22, -200, 44, 200, C.steel);
                // Trains arrive, wait and leave
                const p = calm.matches ? 0.5 : (t * 0.09) % 1;
                const slide = p < 0.25 ? (1 - p / 0.25) ** 2 * 1100 : p > 0.75 ? -(((p - 0.75) / 0.25) ** 2) * 1100 : 0;
                g.save(); g.beginPath(); g.rect(-345, -420, 690, 210); g.clip();
                at(slide, 0, () => {
                    box(-310, -352, 620, 132, C.white, [46, 18, 18, 46]); g.fillStyle = C.red; g.fillRect(-306, -256, 612, 18);
                    for (let i = 0; i < 5; i++) box(-268 + i * 114, -332, 76, 54, mix("#c4f1ff", "#ffe066", dusk), 8, 4);
                });
                g.restore();
                for (const x of [-300, 300]) box(x - 9, -412, 18, 200, C.yellow, 0, 4);
                box(-350, -216, 700, 34, C.white); g.fillStyle = C.yellow; g.fillRect(-347, -213, 694, 9);
                poly([[-350, -392], [-320, -420], [320, -420], [350, -392]], C.red);
                box(-120, -182, 240, 182, C.blue);
                door(0, 96, 112); sign("Get in touch", 0, -148, 208, 44, C.yellow);
                disc(-200, -120, 34, C.white); write("MRT", -200, -119, 24, C.red); stroke([[-200, -86], [-200, 0]], INK, 10);
            },
        },
    ];
    const byId = Object.fromEntries(PLACES.map((p) => [p.id, p]));
    const END = 11330;

    /* ---------- Street furniture ---------- */
    const tree = (x, s) => at(x, 0, () => {
        stroke([[0, -13], [0, -110], [-44, -168]], INK, 26); stroke([[0, -100], [46, -164]], INK, 22);
        stroke([[0, -10], [0, -110], [-44, -168]], "#a9743f", 16); stroke([[0, -100], [46, -164]], "#a9743f", 12);
        for (const [cx, cy, rx, ry, c] of [[-70, -188, 74, 36, "#1fa55a"], [72, -186, 74, 36, "#1fa55a"], [0, -218, 104, 44, C.green]]) oval(cx, cy, rx, ry, c);
        stroke([[-50, -236], [-10, -244]], "#a4ecbd", 7);
    }, { sx: s, sy: s });
    const lamp = (x) => {
        stroke([[x, 0], [x, -236], [x + 46, -250]], INK, 9);
        if (dusk > 0.45) { g.fillStyle = `rgba(255,224,102,${(dusk - 0.45) * 0.55})`; g.beginPath(); g.moveTo(x + 30, -244); g.lineTo(x + 72, -244); g.lineTo(x + 130, 0); g.lineTo(x - 30, 0); g.fill(); }
        box(x + 28, -258, 48, 14, dusk > 0.45 ? "#ffe066" : C.white, 6, 4);
    };
    const roadSign = (x, text) => {
        for (const s of [-1, 1]) stroke([[x + s * 84, 0], [x + s * 84, -190]], INK, 10);
        box(x - 130, -246, 260, 72, "#0c8f56", 10); box(x - 122, -238, 244, 56, null, 6, 0);
        write(text, x, -209, 34, C.white, 226);
    };
    const bench = (x) => { box(x - 60, -44, 120, 12, C.orange, 4, 4); for (const s of [-44, 44]) stroke([[x + s, -32], [x + s, 0]], INK, 8); };
    const FURNITURE = [
        [1060, () => roadSign(1060, "Experience")], [3930, () => roadSign(3930, "Projects")], [8420, () => roadSign(8420, "Earlier work")],
        ...[3180, 4725, 6020, 6630, 7420, 10450].map((x, i) => [x, () => tree(x, 0.95 + (i % 3) * 0.14)]),
        ...[1830, 2520, 3750, 5450, 7310, 8240, 8630].map((x) => [x, () => lamp(x)]),
        ...[4090].map((x) => [x, () => bench(x)]),
    ];
    // Hawker centre roof
    const hawkerRoof = () => {
        for (const x of [8686, 10334]) box(x - 10, -290, 20, 290, C.white, 0, 4);
        poly([[8640, -270], [8710, -340], [10310, -340], [10380, -270]], C.red);
        g.fillStyle = "rgba(29,18,80,.16)"; g.fillRect(8650, -286, 1720, 14);
        for (let x = 8750; x < 10310; x += 90) stroke([[x, -336], [x - 12, -290]], "rgba(29,18,80,.35)", 4);
    };
    const solidLedges = [{ x: 9510, y: -340, w: 1600 }, { x: 4090, y: -44, w: 120 }, 
        { x: 1060, y: -246, w: 260 }, { x: 3930, y: -246, w: 260 }, { x: 8420, y: -246, w: 260 }];

    /* ---------- The name, built from letters you can stand on ---------- */
    const NAME = "Arrick Ang";
    const PLINTH = 40;
    let letters = [];
    let nameSize = 200;
    const layName = () => {
        const old = letters;
        const room = Math.min(viewW - 60, 850);
        g.save(); g.font = `100px ${FONT}`;
        nameSize = clamp(room / g.measureText(NAME).width * 100, 60, 230);
        g.font = `${nameSize}px ${FONT}`; g.textBaseline = "alphabetic"; g.textAlign = "left";
        const colors = [C.red, C.yellow, C.pink, C.green, C.white, C.orange, null, C.pink, C.yellow, C.red];
        letters = [...NAME].map((char, i) => {
            const m = g.measureText(char);
            const letter = old.find((l) => l.i === i) ?? { i, char, color: colors[i], sy: calm.matches ? 1 : 0 };
            return Object.assign(letter, { x: 34 + g.measureText(NAME.slice(0, i)).width, w: m.width, top: m.actualBoundingBoxAscent });
        }).filter((l) => l.char !== " ");
        g.restore();
        letters.plinth = letters.at(-1).x + letters.at(-1).w + 20;
        const g8 = letters.at(-2);
        if (!cups[0].got) Object.assign(cups[0], { x: g8.x + g8.w / 2, y: -PLINTH - g8.top - 90 });
    };
    const drawName = () => {
        box(14, -PLINTH, letters.plinth, PLINTH, C.white, 6); shade(letters.plinth - 26, -PLINTH + 3, 38, PLINTH - 3);
        for (const l of letters) {
            if (l.sy <= 0.01) continue;
            at(l.x, -PLINTH - 2, () => {
                g.font = `${nameSize}px ${FONT}`; g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round";
                g.fillStyle = g.strokeStyle = INK; g.lineWidth = 12; g.strokeText(l.char, 7, 7); g.fillText(l.char, 7, 7);
                g.lineWidth = 10; g.strokeText(l.char, 0, 0); g.fillStyle = l.color; g.fillText(l.char, 0, 0);
            }, { sx: 2 - l.sy > 1.4 ? 1 : 2 - l.sy, sy: l.sy });
        }
    };

    /* ---------- Things to find ---------- */
    // The first is a gift by the name. The rest need a roof, an awning bounce or both.
    const cups = [[0, 0], [1380, -560], [2220, -640], [2710, -600], [3400, -580], [4380, -370], [4880, -420], [5070, -640], [5720, -700], [6320, -560], [6950, -740], [7850, -620], [9100, -590], [9900, -590], [10880, -690]]
        .map(([x, y]) => ({ x, y, got: false, s: 1 }));
    const drawCup = (c, t) => at(c.x, c.y + (calm.matches ? 0 : Math.sin(t * 3 + c.x) * 5), () => {
        // Kopi to go: a plastic bag with a straw and a loop to carry it by
        g.beginPath(); g.ellipse(0, -30, 13, 16, 0, 0, Math.PI * 2); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = C.red; g.stroke();
        stroke([[4, -10], [16, -46]], INK, 9); stroke([[4, -10], [16, -46]], C.white, 4);
        poly([[-14, -20], [14, -20], [21, 18], [-21, 18]], "#fff8ec", 0);
        poly([[-17, -6], [17, -6], [21, 18], [-21, 18]], "#a0592a", 0);
        poly([[-14, -20], [14, -20], [21, 18], [-21, 18]], null, 5);
    }, { sx: c.s, sy: c.s });

    const birds = [1230, 2000, 4180, 5520, 6740, 8260, 10520].flatMap((x) => [0, 34, 74].map((d, i) => ({ home: x + d, x: x + d, y: 0, vx: 0, vy: 0, away: false, i })));
    const drawBird = (b, t) => at(b.x, b.y, () => {
        const flap = b.away ? Math.sin(t * 28 + b.i) : 0;
        const peck = !b.away && Math.sin(t * 2 + b.i * 2) > 0.5 ? 0.5 : 0;
        stroke([[-3, 0], [-3, -8]], C.red, 3); stroke([[4, 0], [4, -8]], C.red, 3);
        oval(0, -15, 14, 9, "#9aa4d8", 3); at(11, -21, () => { disc(3, -3, 6, "#6f7bc4", 3); poly([[9, -4], [16, -1], [9, 0]], C.orange, 0); }, { rotate: peck });
        if (b.away) poly([[-8, -18], [6, -18], [-4, -18 - 22 * flap]], "#c9d0f2", 3);
    }, { sx: b.i % 2 ? -1 : 1 });
    const CAT = 4090;
    const drawCat = (t) => at(CAT + 18, -44, () => {
        const near = Math.abs(player.x - CAT) < 130;
        stroke([[-24, -8], [-40, -14 + Math.sin(t * 2) * 5], [-44, -32 + Math.sin(t * 2) * 8]], INK, 12); stroke([[-24, -8], [-40, -14 + Math.sin(t * 2) * 5], [-44, -32 + Math.sin(t * 2) * 8]], C.orange, 5);
        oval(-4, -14, 25, 15, C.orange, 4);
        poly([[8, -34], [10, -54], [22, -42]], C.orange, 4); poly([[38, -34], [38, -54], [26, -42]], C.orange, 4);
        disc(23, -30, 17, C.orange, 4);
        if (near) { stroke([[13, -31], [17, -34], [20, -31]], INK, 3); stroke([[27, -31], [30, -34], [34, -31]], INK, 3); }
        else { disc(17, -31, 2.8, INK, 0); disc(30, -31, 2.8, INK, 0); }
        if (near) at(24, -78 + Math.sin(t * 4) * 4, () => { g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-26, -6, -12, -22, 0, -8); g.bezierCurveTo(12, -22, 26, -6, 0, 12); paint(C.red, 4); });
    });

    /* ---------- Pompompurin, who comes along for the walk (fan art; the character is Sanrio's) ---------- */
    const drawPurin = (x, y, t, { size = 1, walk = 0, step = 0, pose = "" } = {}) => at(x, y, () => {
        const fur = "#ffe594", shadow = "#f6cd62", brown = "#8a5230";
        const bob = walk ? Math.abs(Math.sin(step)) * 7 : 0;
        const breath = Math.sin(t * 2.2) * 0.02;
        if (pose === "sleep") {
            at(0, 0, () => { oval(18, -25, 58, 25, fur); oval(74, -14, 11, 8, fur, 4); }, { sy: 1 + breath * 2 });
            for (let i = 0; i < 3; i++) { const p = (t * 0.35 + i / 3) % 1; g.globalAlpha = 1 - p; write("z", 6 + p * 34 + i * 4, -84 - p * 46, 16 + p * 14); g.globalAlpha = 1; }
        } else {
            for (const s of [-1, 1]) oval(s * 19, -6 - (walk ? Math.max(0, s * Math.sin(step)) * 9 : 0), 15, 8, fur, 4);
            at(0, -bob, () => oval(0, -33, 35, 29, fur), { sy: 1 + breath });
            const up = pose === "wave" ? 0.75 + Math.sin(t * 7) * 0.35 : 0;
            at(-30, -42 - bob, () => oval(-8, 6, 13, 8, fur, 4), { rotate: -0.6 });
            at(30, -44 - bob, () => oval(10, up ? -4 : 6, 14, 8, fur, 4), { rotate: up ? -up : 0.6 });
        }
        at(pose === "sleep" ? -30 : 0, (pose === "sleep" ? 38 : 0) - bob * 1.3, () => {
            const flop = Math.sin(step * 2) * 0.16 * walk;
            for (const s of [-1, 1]) at(s * 34, -88, () => oval(s * 9, 14, 12, 23, shadow), { rotate: s * (-0.35 - flop) });
            oval(0, -76, 43, 33, fur);
            // The brown beret
            g.beginPath(); g.moveTo(-29, -99); g.quadraticCurveTo(-32, -122, 0, -122); g.quadraticCurveTo(32, -122, 29, -99); g.quadraticCurveTo(0, -109, -29, -99); g.closePath(); paint(brown);
            stroke([[0, -122], [3, -131]], INK, 8); stroke([[0, -122], [3, -130]], brown, 3);
            const shut = pose === "sleep" || (!calm.matches && Math.sin(t * 1.1 + 2) > 0.98);
            for (const s of [-1, 1]) shut ? stroke([[s * 18 - 5, -77], [s * 18, -74], [s * 18 + 5, -77]], INK, 3.5) : disc(s * 18, -78, 3.6, INK, 0);
            oval(0, -71, 5, 3.6, brown, 0);
            g.beginPath(); g.moveTo(-10, -65); g.quadraticCurveTo(-5, -58, 0, -66); g.quadraticCurveTo(5, -58, 10, -65); g.lineWidth = 3.4; g.lineCap = "round"; g.strokeStyle = INK; g.stroke();
        });
    }, { sx: size, sy: size });
    const PURIN = 0.72; // next to Arrick he comes up to the shoulder
    const purin = { x: 0, y: 0, vy: 0, step: 0, walk: 0 };
    const trail = [];
    // The highest thing to stand on at x that is no higher than y
    const floorUnder = (x, y) => ledges.reduce((best, l) => (Math.abs(x - l.x) < l.w / 2 + 6 && l.y >= y - 2 && l.y < best ? l.y : best), 0);
    const movePurin = (dt) => {
        trail.push({ x: player.x, y: player.y });
        if (trail.length > 26) trail.shift();
        const goal = trail[0];
        const gap = goal.x - purin.x;
        const far = Math.abs(gap) > 900;
        if (far) Object.assign(purin, { x: goal.x - 80, y: Math.min(goal.y, 0) });
        const move = Math.abs(gap) > 74 && !far ? (gap - Math.sign(gap) * 74) * Math.min(1, dt * 9) : 0;
        purin.x = Math.max(24, purin.x + move);
        purin.walk = clamp(Math.abs(move) / dt / 120, 0, 1);
        purin.step += Math.abs(move) / 15;
        const floor = floorUnder(purin.x, goal.y);
        if (purin.y > floor) { purin.vy = 0; purin.y += (floor - purin.y) * Math.min(1, dt * 11); if (purin.y - floor < 1) purin.y = floor; }
        else if (purin.y < floor) { purin.vy = Math.min(purin.vy + 2400 * dt, 1400); purin.y = Math.min(floor, purin.y + purin.vy * dt); }
        else purin.vy = 0;
    };

    /* ---------- Player ---------- */
    const player = { x: 60, y: -900, vx: 0, vy: 0, face: 1, jumps: 0, ground: false, sx: 1, sy: 1, step: 0, lean: 0, skid: 0, crouch: 0, spin: 0, prone: 0, turn: 1, air: 1, dust: 0 };
    let super3 = false; // all 15 kopi: a cape and a third jump
    const lerp = (a, b, k) => a + (b - a) * k;
    // Where the knee goes, given a hip, a foot and two equal bones. Knees point forwards.
    const knee = (hx, hy, fx, fy, bone) => {
        const reach = Math.min(Math.hypot(fx - hx, fy - hy), bone * 2 - 0.5);
        const angle = Math.atan2(fy - hy, fx - hx) - Math.acos(reach / (bone * 2));
        return [hx + Math.cos(angle) * bone, hy + Math.sin(angle) * bone];
    };
    const limb = (points, color) => { stroke(points, INK, 15); stroke(points, color, 7); };
    const drawPlayer = (t, who = player) => {
        const { step, lean = 0, skid = 0, crouch = 0, spin = 0, prone = 0, turn = who.face } = who;
        const air = who.air ?? (who.ground ? 0 : 1);
        const run = clamp(Math.abs(who.vx) / 300, 0, 1) * (1 - skid) * (1 - prone);
        const rising = (clamp(-(who.vy ?? 0) / 700, -1, 1) + 1) / 2; // 1 going up, 0 coming down
        const flap = calm.matches ? 0 : Math.sin(t * 24) * 0.22 * (1 - rising);
        const bob = run ? Math.abs(Math.sin(step)) * 5 * run : calm.matches ? 0 : Math.sin(t * 2.4) * 1.5;
        const drop = (crouch * 11 + skid * 6) * (1 - air) - bob * (1 - air);
        const leg = (i) => {
            const phase = step + i * Math.PI;
            const side = i ? 6 : -6;
            // On the ground a foot travels back; in the air it swings forward and up
            let x = side + Math.cos(phase) * 23 * run - side * 0.7 * run, y = -7 - Math.max(0, -Math.sin(phase)) * 16 * run;
            x = lerp(x, i ? 25 : -4, skid); y = lerp(y, -7, skid);
            x = lerp(x, i ? 15 : lerp(-11, -15, rising), air); y = lerp(y, i ? lerp(-5, -22, rising) : lerp(-13, -6, rising), air);
            x = lerp(x, i ? 7 : -5, prone); y = lerp(y, i ? -1 : -5, prone);
            const hip = [side * 0.7, -29 + drop];
            limb([hip, knee(...hip, x, y, 12.5), [x, y]], C.blue);
            oval(x + 4, y + 3, 11, 6, C.white, 4);
        };
        const arm = (i) => {
            let a = Math.cos(step + i * Math.PI) * -0.95 * run + 0.08, bend = 0.25 + 0.95 * run;
            a = lerp(a, i ? -1.2 : 1.5, skid); bend = lerp(bend, 0.3, skid);
            a = lerp(a, (i ? -1 : 1) * (lerp(1.75, 2.5, rising) + flap), air); bend = lerp(bend, i ? -0.3 : 0.3, air);
            a = lerp(a, i ? 1.75 : 2.1, prone); bend = lerp(bend, 1.15, prone); // propped up on the elbows
            const x = i ? -3 : 5, y = -53 + drop;
            const ex = x + Math.sin(a) * 12, ey = y + Math.cos(a) * 12;
            const hx = ex + Math.sin(a + bend) * 12, hy = ey + Math.cos(a + bend) * 12;
            stroke([[x, y], [ex, ey], [hx, hy]], INK, 14); stroke([[x, y], [ex, ey], [hx, hy]], i ? C.red : "#c9332f", 6);
            disc(hx, hy, 5, "#ffcf9f", 3.5);
        };
        const body = () => {
            arm(0); leg(0); leg(1);
            at(0, drop, () => {
                if (super3) poly([[-10, -60], [8, -60], [-26 - Math.min(26, Math.abs(who.vx) / 14), -14 + Math.sin(t * 9) * 5], [-34, -22]], C.yellow, 4); // the kopi cape
                else at(-18, -58, () => box(-8, -2, 15, 32, C.yellow, 7, 4), { rotate: run * Math.sin(step * 2) * 0.09 + air * 0.2 }); // backpack
                box(-17, -64, 34, 42, C.red, 12, 5);
            });
            arm(1);
            at(0, -62 + drop + (run ? Math.sin(step * 2 - 0.9) * 1.6 * run : 0), () => at(-4 * prone, 62 + 4 * prone, () => {
                disc(2, -84, 25, "#ffcf9f", 5);
                g.beginPath(); g.moveTo(-23, -78); g.quadraticCurveTo(-30, -114, 4, -112); g.quadraticCurveTo(32, -110, 26, -90); g.quadraticCurveTo(10, -90, 4, -98); g.quadraticCurveTo(-4, -86, -14, -88); g.closePath(); paint("#2a1f2e", 4);
                const look = air * lerp(3, -3, rising);
                const blink = !calm.matches && Math.sin(t * 1.3) > 0.985;
                for (const x of [9, 20]) blink ? stroke([[x - 2, -82], [x + 2, -82]], INK, 3) : oval(x, -82 + look, 3, 4.5, INK, 0);
                if (air > 0.5 || skid > 0.5) oval(15, -70 + look * 0.5, 4, 4.5, INK, 0); else stroke([[10, -71], [15, -69], [20, -72]], INK, 3);
            }), { rotate: -lean * 0.5 - 1.3 * prone });
        };
        const flip = (Math.abs(turn) < 0.3 ? 0.3 * (Math.sign(turn) || 1) : turn) * who.sx;
        at(who.x, who.y, () => (spin ? at(0, -50, () => at(0, 50, body), { rotate: spin }) : prone > 0.01 ? at(-40 * prone, -17 * prone, body, { rotate: 1.45 * prone }) : body()), { rotate: lean * who.face, sx: flip, sy: who.sy });
    };

    const squash = (sx, sy, ease, duration) => { if (!calm.matches) gsap.fromTo(player, { sx, sy }, { sx: 1, sy: 1, duration, ease, overwrite: "auto" }); };

    /* ---------- Input ---------- */
    const held = { left: false, right: false, down: false };
    let started = false;
    let near = null;
    let walkTo = null; // where a click, or the Play button, is sending the player
    let riding = false;
    const start = () => {
        if (started) return;
        started = true;
        stage.classList.add("started");
    };
    // Down and jump together: slip through the platform underfoot. The pavement is solid.
    let dropped = false;
    const dropThrough = () => {
        if (player.y > -1) return;
        dropped = true;
        for (const side of [-1, 1]) puff(player.x + side * 16, player.y, 7, side * 70);
        Object.assign(player, { y: player.y + 3, vy: 140, ground: false, jumps: 1 });
    };
    const jump = () => {
        start();
        if (riding || player.jumps >= (super3 ? 3 : 2)) return;
        walkTo = null;
        if (held.down && player.ground) { dropThrough(); return; }
        if (player.jumps) {
            for (let i = 0; i < 5; i++) puff(player.x + (i - 2) * 13, player.y, 9 + (i % 2) * 4, (i - 2) * 60);
            if (!calm.matches) gsap.fromTo(player, { spin: -Math.PI * 2 }, { spin: 0, duration: 0.5, ease: "power2.out", overwrite: "auto" });
        } else puff(player.x - player.face * 10, player.y, 10, -player.face * 60);
        player.vy = player.jumps ? -900 : -1000;
        player.jumps++;
        player.ground = false;
        squash(0.72, 1.32, "elastic.out(1, 0.5)", 0.6);
    };
    const KEYS = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowDown: "down", s: "down", S: "down" };
    const typing = (el) => el?.closest?.("input, select, textarea, dialog, summary, .board");
    addEventListener("keydown", (e) => {
        if (!inPlay || riding || document.querySelector("dialog[open]") || e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
        const onControl = e.target.closest?.("a, button");
        if (KEYS[e.key] === "down" && !started) return; // until someone plays, the down arrow scrolls the page
        if (KEYS[e.key]) { held[KEYS[e.key]] = true; walkTo = null; start(); e.preventDefault(); }
        else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || (e.key === " " && !onControl)) { e.preventDefault(); if (!e.repeat) jump(); }
        else if (e.key === "Enter" && near && !onControl) { e.preventDefault(); goInside(near); }
    });
    addEventListener("keyup", (e) => { if (KEYS[e.key]) held[KEYS[e.key]] = false; });
    const letGo = () => { held.left = held.right = held.down = false; };
    addEventListener("blur", letGo);

    for (const button of stage.querySelectorAll("[data-hold]")) {
        const set = (on) => (e) => { e.preventDefault(); held[button.dataset.hold] = on; if (on) { walkTo = null; start(); button.setPointerCapture(e.pointerId); } };
        button.addEventListener("pointerdown", set(true));
        for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, set(false));
        button.addEventListener("contextmenu", (e) => e.preventDefault());
        // Keyboards and screen readers send a click with no pointer. A finger lifting also sends one, which must not count.
        button.addEventListener("click", (e) => { if (e.detail !== 0 || e.pointerType) return; start(); if (button.dataset.hold === "down") { walkTo = null; held.down = !held.down; } else { held.down = false; walkTo = player.x + (button.dataset.hold === "right" ? 420 : -420); } });
    }
    document.getElementById("jump").addEventListener("pointerdown", (e) => { e.preventDefault(); jump(); });
    document.getElementById("jump").addEventListener("click", (e) => { if (e.detail === 0) jump(); });
    document.getElementById("play").addEventListener("click", () => { start(); walkTo = byId.seagate.x - 60; canvas.focus({ preventScroll: true }); });

    const placeUnder = (e) => {
        const r = canvas.getBoundingClientRect();
        const x = (e.clientX - r.left) / scale + camX;
        const y = (e.clientY - r.top) / scale - groundY - camY;
        return PLACES.find((p) => Math.abs(x - p.x) < p.w / 2 && y < 20 && y > -p.h);
    };
    canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") canvas.style.cursor = placeUnder(e) ? "pointer" : "default"; });
    canvas.addEventListener("click", (e) => {
        if (riding) return;
        const p = placeUnder(e);
        if (p) { goInside(p, e); return; }
        start();
        walkTo = (e.clientX - canvas.getBoundingClientRect().left) / scale + camX;
    });
    enterButton.addEventListener("click", () => near && goInside(near));

    /* ---------- Going inside: the page's own article moves into the dialog, then back ---------- */
    let home = null;
    let visit = null; // the room being shown: which place, since when, and the figure walking in
    const putBack = () => { if (home) { home.marker.replaceWith(home.article); home = null; visit = null; } };
    const show = (id, rect) => {
        putBack();
        const article = document.getElementById(id);
        const marker = document.createElement("div");
        marker.hidden = true;
        article.replaceWith(marker);
        home = { article, marker };
        document.getElementById("room").append(article);
        panel.setAttribute("aria-label", article.querySelector("h2, h3").textContent);
        visit = { place: byId[id], since: performance.now() / 1000, canvas: article.querySelector("canvas"), who: { x: 0, y: 0, vx: 0, ground: true, face: 1, sx: 1, sy: 1, step: 0 } };
        Popup.open(panel, rect);
        panel.scrollTop = 0;
        size3(visit.canvas); drawRoom(performance.now() / 1000);
    };
    const DOORS = { seagate: 190, cyberarmy: 20, saf: 90, csit: -90, recruiterplus: 100, "memory-game": -20 }; // how far each door is from the middle
    const zoom = { k: 1, x: 0, y: 0 };
    let entering = false;
    const goInside = (place) => {
        if (entering || riding || panel.open) return;
        entering = true;
        letGo(); start();
        walkTo = null;
        player.vx = 0;
        const box = canvas.getBoundingClientRect();
        const doorX = place.x + (DOORS[place.id] ?? 0);
        zoom.x = (doorX - camX) * scale; zoom.y = (groundY + camY - 62) * scale;
        const open = () => {
            entering = false;
            const w = 74 * scale * zoom.k;
            show(place.id, new DOMRect(box.left + zoom.x - w / 2, box.top + zoom.y - w / 2, w, w));
        };
        if (calm.matches) { open(); return; }
        // Run to the door while the camera pushes in on it, then the room grows out of the doorway
        const gap = doorX - player.x;
        const walks = Math.abs(gap) < 480 && player.y > -60;
        const tl = gsap.timeline({ onComplete: () => Object.assign(player, { vx: 0, sx: 1, sy: 1 }) });
        if (walks) {
            if (Math.abs(gap) > 12) player.face = player.turn = Math.sign(gap);
            Object.assign(player, { y: 0, vy: 0, vx: Math.abs(gap) > 12 ? 300 * player.face : 0, ground: true, air: 0, skid: 0, spin: 0 });
            tl.to(player, { x: doorX, step: `+=${Math.abs(gap) / 26}`, duration: 0.28, ease: "power1.inOut", overwrite: "auto" }, 0)
                .to(player, { sx: 0.55, sy: 0.55, duration: 0.14, ease: "power2.in" }, 0.2);
        }
        tl.to(zoom, { k: 2.3, duration: 0.55, ease: "power2.inOut", overwrite: true }, 0)
            .fromTo(place, { sx: 1.03, sy: 0.96 }, { sx: 1, sy: 1, duration: 0.6, ease: "elastic.out(1.1, 0.4)" }, 0.28)
            .call(open, null, 0.34);
    };
    Popup.wire(panel);
    panel.addEventListener("close", () => { const back = home?.article; putBack(); if (back) drawPictures(); canvas.focus({ preventScroll: true });
        if (calm.matches) { zoom.k = 1; return; }
        gsap.to(zoom, { k: 1, duration: 0.55, ease: "power3.out", overwrite: true });
        gsap.fromTo(player, { sx: 0.6, sy: 0.6 }, { sx: 1, sy: 1, duration: 0.5, ease: "back.out(2.2)", overwrite: "auto" });
    });
    panel.addEventListener("click", (e) => {
        const link = e.target.closest('a[href^="#"]');
        if (link) { e.preventDefault(); show(link.hash.slice(1)); }
    });
    document.addEventListener("visit", (e) => { if (panel.open) { e.preventDefault(); show(e.detail); } });

    /* ---------- The bus back to the start ---------- */
    const busButton = document.getElementById("bus");
    busButton.addEventListener("click", () => {
        if (riding) return;
        letGo(); walkTo = null;
        const home1 = letters.plinth + 60;
        canvas.focus({ preventScroll: true });
        if (calm.matches) { player.x = home1; return; }
        riding = true;
        Object.assign(player, { y: 0, vx: 0, vy: 0, face: -1 });
        gsap.to(player, { x: home1, duration: 4.2, ease: "power2.inOut", onComplete: () => { riding = false; player.face = 1; } });
    });
    const drawBus = (t) => at(player.x, 74 + Math.sin(t * 22) * 1.5, () => {
        box(-190, -168, 380, 140, C.green, [34, 14, 10, 10]);
        g.fillStyle = C.white; g.fillRect(-187, -70, 374, 16);
        for (let i = 0; i < 5; i++) box(-172 + i * 70, -150, 58, 60, "#c4f1ff", 8, 4);
        g.save(); g.beginPath(); g.rect(-100, -148, 54, 56); g.clip(); drawPlayer(t, { x: -73, y: -52, vx: 0, ground: true, face: -1, sx: 0.8, sy: 0.8, step: 0 }); g.restore();
        g.save(); g.beginPath(); g.rect(-30, -148, 54, 56); g.clip(); drawPurin(-3, -60, t, { size: 0.62 }); g.restore();
        box(-190, -52, 26, 14, C.yellow, 6, 3);
        for (const x of [-110, 110]) at(x, -26, () => { disc(0, 0, 28, C.night); disc(0, 0, 11, C.steel, 4); stroke([[-8, 0], [8, 0]], INK, 3); }, { rotate: player.x / 28 });
    });

    /* ---------- Confetti and puffs ---------- */
    let bits = [];
    const burst = (x, y, n, colors, speed) => {
        if (calm.matches) return;
        for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2; const v = speed * (0.4 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.6, spin: Math.random() * 9, size: 6 + Math.random() * 9, life: 0.5 + speed / 700 + Math.random() * 0.5, color: colors[i % colors.length] }); }
    };
    const puff = (x, y, r, vx = 0) => { if (!calm.matches) bits.push({ puff: r, x, y: y - 4, vx, vy: -24, life: 0.38, full: 0.38 }); };
    const PARTY = [C.red, C.yellow, C.pink, C.green, C.blue, C.white];

    /* ---------- Rooms ---------- */
    const monitor = (x, y, w, h, t, seed) => {
        box(x - w / 2, y - h, w, h, C.night, 8);
        const lines = Math.floor((h - 18) / 13);
        for (let i = 0; i < lines; i++) { const len = (0.3 + ((i * 7 + seed * 5) % 6) / 10) * (w - 24) * clamp((t * 1.6 + seed) % (lines + 3) - i, 0, 1); g.fillStyle = ["#7dffb0", C.pink, C.yellow, "#c4f1ff"][(i + seed) % 4]; g.fillRect(x - w / 2 + 12 + (i % 3) * 8, y - h + 13 + i * 13, len, 6); }
    };
    const desk = (x, w, color = "#a9743f") => { box(x - w / 2, -58, w, 14, color, 4); for (const s of [-1, 1]) box(x + s * (w / 2 - 18) - 6, -44, 12, 44, color, 0, 4); };
    const gear = (x, y, r, color, turn) => at(x, y, () => { for (let i = 0; i < 8; i++) at(0, 0, () => box(-r * 0.2, -r * 1.25, r * 0.4, r * 0.5, color, 3), { rotate: i * Math.PI / 4 }); disc(0, 0, r, color); disc(0, 0, r * 0.35, C.white); }, { rotate: turn });
    const tick = (x, y, s, color = INK) => stroke([[x - s, y], [x - s * 0.2, y + s * 0.8], [x + s, y - s * 0.9]], color, s * 0.6);

    const ROOMS = {
        seagate: ["#fff0b3", (t) => {
            for (let i = 0; i < 3; i++) {
                const x = -60 + i * 130;
                box(x - 54, -176, 108, 108, C.steel, 14);
                disc(x, -122, 44, "#f7f9ff"); at(x, -122, () => { g.fillStyle = "#b9c5ea"; for (const a of [0, Math.PI]) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 41, a, a + 0.75); g.fill(); } }, { rotate: t * (3 + i) });
                disc(x, -122, 13, [C.blue, C.pink, C.green][i]);
            }
            box(-140, -36, 420, 22, C.night, 11); for (let i = 0; i < 9; i++) disc(-122 + i * 48, -25, 6, C.white, 3);
            for (let i = 0; i < 4; i++) { const x = -140 + (t * 50 + i * 100) % 390; box(x, -62, 30, 26, C.orange, 3, 4); }
            const drop = Math.max(0, Math.sin(t * 2)) * 26; stroke([[262, -230], [262, -120 + drop]], INK, 16); poly([[240, -120 + drop], [284, -120 + drop], [276, -94 + drop], [248, -94 + drop]], C.red);
        }],
        cyberarmy: ["#ffd3e5", (t) => { desk(80, 360); monitor(-30, -62, 104, 84, t, 1); monitor(90, -62, 116, 100, t, 3); monitor(205, -62, 96, 78, t, 5); disc(90, -196, 16, C.yellow, 4); box(-96, -80, 18, 20, C.red, 3, 4); }],
        saf: ["#dcefc8", (t) => {
            box(-70, -206, 300, 150, "#f7e7b8", 4); poly([[-40, -120], [10, -180], [80, -170], [120, -190], [200, -150], [190, -90], [110, -76], [40, -90]], C.green, 4);
            const pins = [[10, -140], [92, -120], [168, -142]]; stroke(pins, C.red, 4); pins.forEach(([x, y], i) => disc(x, y, 7 + (Math.sin(t * 3 + i * 2) > 0 ? 3 : 0), C.red, 4));
            const x = 80 + Math.sin(t * 0.8) * 90, y = -124 + Math.cos(t * 1.1) * 26; stroke([[x + 22, y + 22], [x + 48, y + 50]], INK, 15); disc(x, y, 30, "rgba(196,241,255,.55)", 7); desk(80, 260);
        }],
        csit: ["#cfe9ff", (t) => {
            for (let k = 0; k < 3; k++) { const x = -80 + k * 86; box(x, -200, 76, 200, C.night, 6); for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) disc(x + 16 + c * 15, -182 + r * 23, 4.5, Math.sin(t * 4 + r * 2 + c * 5 + k) > 0 ? "#7dffb0" : "#5b49b8", 0); }
            box(192, -190, 110, 90, C.white, 10); g.save(); g.beginPath(); g.rect(200, -182, 94, 74); g.clip(); stroke(Array.from({ length: 24 }, (_, i) => [198 + i * 4.3, -145 + Math.sin(i * 0.6 + t * 6) * 22]), C.red, 5); g.restore(); desk(247, 120);
        }],
        "discord-bot": ["#d9c9ff", (t) => {
            const beat = Math.abs(Math.sin(t * 5));
            for (let i = 0; i < 13; i++) { const h = 20 + Math.abs(Math.sin(t * 4 + i * 1.7)) * 84; box(-96 + i * 28, -112 - h, 20, h, [C.pink, C.yellow, C.blue][i % 3], 3, 4); }
            box(-110, -104, 380, 104, C.purple, 10);
            for (const x of [-30, 190]) { disc(x, -52, 42, C.night); at(x, -52, () => { disc(0, 0, 16, C.yellow, 4); stroke([[0, -36], [0, -26]], C.white, 4); }, { rotate: t * 4 }); }
            for (let i = 0; i < 3; i++) { stroke([[56 + i * 24, -76], [56 + i * 24, -30]], INK, 5); box(48 + i * 24, -60 + Math.sin(t * 3 + i * 2) * 13, 16, 12, C.white, 3, 4); }
            stroke([[80, -230], [80, -206 + beat * 3]], INK, 4); disc(80, -190 + beat * 3, 18, C.steel);
        }],
        "rift-rush": ["#54409f", (t) => {
            for (let i = 3; i >= 0; i--) at(200, -112, () => { g.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2, r = 1 + Math.sin(a * 5 + t * 3 + i) * 0.06; g.lineTo(Math.cos(a) * (20 + i * 16) * r, Math.sin(a) * (38 + i * 19) * r); } g.closePath(); paint([C.white, C.yellow, C.pink, C.red][i], i === 3 ? 6 : 0); });
            poly([[-50, -66], [100, -66], [74, -44], [48, -40], [48, -14], [70, 0], [-20, 0], [2, -14], [2, -40], [-26, -46]], "#8d97bd");
            const hit = Math.max(0, Math.sin(t * 5)); at(24, -74, () => { poly([[-70, -8], [56, -8], [76, 0], [56, 8], [-70, 8]], mix(C.orange, "#fff2a8", hit)); box(-82, -16, 12, 32, C.yellow, 4); box(-108, -6, 26, 12, "#a9743f", 3); });
            for (let i = 0; i < 9; i++) { const p = (t * 1.6 + i / 9) % 1; disc(40 + Math.cos(i * 2.4) * p * 90, -84 - Math.sin(p * Math.PI) * (40 + i * 6), 5 * (1 - p), C.yellow, 0); }
        }],
        openclaw: ["#ffe0bf", (t) => {
            gear(-30, -150, 40, C.orange, t); gear(38, -104, 30, C.blue, -t * 1.33 + 0.2); gear(-26, -62, 26, C.pink, t * 1.54);
            box(110, -210, 170, 178, C.white, 8); box(110, -210, 170, 30, C.red, 8); const done = Math.floor(t * 1.2) % 6;
            for (let i = 0; i < 4; i++) { box(126, -168 + i * 33, 22, 22, C.white, 4, 4); stroke([[160, -157 + i * 33], [250 - (i % 2) * 24, -157 + i * 33]], C.steel, 9); if (i < done) tick(137, -158 + i * 33, 9, "#0c8f56"); }
            claw(300, -60, -1, 0.05 + Math.max(0, Math.sin(t * 3)) * 0.25);
        }],
        recruiterplus: ["#d3f7e0", (t) => {
            desk(70, 210); box(20, -92, 70, 34, C.night, 5); drawPlayer(t, { x: 214, y: 0, vx: 0, ground: true, face: -1, sx: 1, sy: 1, step: 0 });
            for (let i = 0; i < 3; i++) { const x = -60 + i * 100; box(x, -214, 82, 86, C.white, 8); disc(x + 41, -184, 14, [C.blue, C.pink, C.orange][i], 4); stroke([[x + 18, -152], [x + 64, -152]], C.steel, 8); if (Math.floor(t * 0.9) % 4 > i) { disc(x + 74, -134, 15, C.yellow, 4); tick(x + 74, -135, 7); } }
        }],
        "memory-game": ["#c9f5d9", (t) => {
            for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) {
                const k = (r * 3 + c * 2) % 5, turn = Math.cos(clamp(Math.sin(t * 0.9 + k * 1.7) * 6 + 1, 0, Math.PI));
                at(-70 + c * 78, -170 + r * 96, () => { box(-30, -40, 60, 80, turn > 0 ? "#2f7bd6" : C.white, 8); if (turn > 0) poly([[0, -20], [14, 0], [0, 20], [-14, 0]], C.white, 0); else [() => disc(0, 0, 17, C.red, 4), () => poly([[0, -20], [20, 15], [-20, 15]], C.green, 4), () => box(-15, -15, 30, 30, C.purple, 3, 4), () => poly([[0, -22], [17, 0], [0, 22], [-17, 0]], C.orange, 4), () => disc(0, 0, 17, C.yellow, 4)][k](); }, { sx: Math.max(0.06, Math.abs(turn)) });
            }
        }],
    };

    // Sets a canvas to its size on screen and gives it 260 units of height to draw in
    const size3 = (c) => { c.width = c.offsetWidth * ratio; c.height = c.offsetHeight * ratio; }; // not getBoundingClientRect: the dialog may still be scaling up
    const drawRoom = (now) => {
        const { place, canvas: c, who } = visit;
        if (!c.width) return;
        const main = [g, dusk];
        g = c.getContext("2d"); dusk = 0;
        const s = c.height / 260, W = c.width / s;
        const t = calm.matches ? 5 : now;
        g.setTransform(s, 0, 0, s, c.width / 2, c.height - 26 * s);
        const room = ROOMS[place.id];
        const stand = -Math.min(W / 2 - 112, 270);
        if (room) {
            g.fillStyle = room[0]; g.fillRect(-W / 2, -240, W, 240);
            g.fillStyle = "rgba(255,255,255,.4)"; for (let x = -Math.ceil(W / 120) * 60; x < W / 2; x += 60) g.fillRect(x, -240, 30, 240);
            g.fillStyle = "#a9743f"; g.fillRect(-W / 2, 0, W, 30); g.fillStyle = INK; g.fillRect(-W / 2, -3, W, 6);
            at(20, 0, () => room[1](t));
        } else {
            // Stalls and the station are open to the street, so show them with their lights on
            g.fillStyle = "#8fdcff"; g.fillRect(-W / 2, -240, W, 240);
            const k = Math.min(1, 226 / place.h, (W - 60) / (place.w + 60));
            at(40, 0, () => place.draw(t), { sx: k, sy: k });
            g.fillStyle = "#ffe2b8"; g.fillRect(-W / 2, 0, W, 30); g.fillStyle = INK; g.fillRect(-W / 2, -3, W, 6);
        }
        const p = calm.matches ? 1 : clamp((now - visit.since) / 0.9, 0, 1);
        const x = -W / 2 - 40 + (stand + W / 2 + 40) * (1 - (1 - p) ** 2);
        who.step += Math.abs(x - who.x) / 26; who.vx = p < 1 ? 420 * (1 - p) : 0; who.x = x;
        drawPurin(x - 66, 0, t, { size: PURIN, walk: p < 1 ? 1 : 0, step: who.step });
        drawPlayer(t, who);
        [g, dusk] = main;
    };

    /* ---------- Simulation ---------- */
    let viewW = 1200, viewH = 720, groundY = 600, scale = 1, camX = 0, camY = 0;
    let visible = true;
    let inPlay = true;
    let ledges = [];
    const kopi = document.getElementById("kopi");

    const buildLedges = () => {
        ledges = [
            { x: 14 + letters.plinth / 2, y: -PLINTH, w: letters.plinth },
            ...letters.map((l) => ({ x: l.x + l.w / 2, y: -PLINTH - l.top, w: l.w, letter: l })),
            ...PLACES.flatMap((p) => p.ledges.map(([x, y, w, bounce]) => ({ x: p.x + x, y, w, bounce }))),
            ...solidLedges,
        ];
    };

    // How the body follows the movement: leaning into a run, back into a skid, and turning round
    const pose = (dir, dt) => {
        const speed = Math.abs(player.vx);
        if (calm.matches) { Object.assign(player, { lean: 0, skid: 0, turn: player.face, air: player.ground ? 0 : 1 }); return; }
        const skidding = player.ground && !held.down && speed > 90 && (!dir || dir * player.vx < 0);
        player.skid += ((skidding ? 1 : 0) - player.skid) * Math.min(1, dt * (skidding ? 26 : 13));
        const ahead = player.vx * player.face / 520;
        const lean = player.ground ? (skidding ? -0.24 * Math.min(1, speed / 260) : ahead * 0.15) : ahead * 0.1;
        player.lean += (lean - player.lean) * Math.min(1, dt * 15);
        player.turn += (player.face - player.turn) * Math.min(1, dt * 24);
        player.air += ((player.ground ? 0 : 1) - player.air) * Math.min(1, dt * 22);
        player.dust += dt;
        if ((skidding || (held.down && player.ground && speed > 120)) && player.dust > 0.03) { player.dust = 0; puff(player.x + Math.sign(player.vx) * 20, player.y, 7 + Math.random() * 5, Math.sign(player.vx) * 70); }
    };
    const step = (dt) => {
        let dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
        const lying = held.down && player.ground;
        if (lying) { if (dir) player.face = dir; dir = 0; walkTo = null; }
        if (walkTo !== null) { dir = Math.sign(walkTo - player.x); if (Math.abs(walkTo - player.x) < 24) { walkTo = null; dir = 0; } }
        const want = dir * 520;
        // Shoes grip less when stopping or turning than when setting off, which leaves room for a skid
        const grip = !player.ground ? 4200 : lying ? 1500 : !dir ? 2500 : dir * player.vx < 0 ? 3300 : 4200;
        player.vx += clamp(want - player.vx, -grip * dt, grip * dt);
        if (dir && (!player.ground || dir * player.vx > -80)) player.face = dir;
        player.prone += ((lying ? 1 : 0) - player.prone) * (calm.matches ? 1 : Math.min(1, dt * 20));
        pose(dir, dt);
        player.x = clamp(player.x + player.vx * dt, 30, END - 40);
        const stride = Math.floor(player.step / Math.PI);
        player.step += Math.abs(player.vx) * dt / 26;
        if (player.ground && Math.abs(player.vx) > 440 && Math.floor(player.step / Math.PI) !== stride) puff(player.x - player.face * 16, player.y, 5, -player.face * 40);

        movePurin(dt);

        const from = player.y;
        player.vy = Math.min(player.vy + 2700 * dt, 1500);
        player.y += player.vy * dt;
        const wasAir = !player.ground;
        player.ground = false;
        if (player.vy >= 0) {
            let floor = { y: 0 };
            for (const l of ledges) if (from <= l.y + 0.5 && player.y >= l.y && Math.abs(player.x - l.x) < l.w / 2 + 10 && l.y < floor.y) floor = l;
            if (player.y >= floor.y) {
                const hit = player.vy;
                player.y = floor.y;
                player.vy = 0;
                player.jumps = 0;
                player.ground = true;
                if (player.spin) { gsap.killTweensOf(player, "spin"); player.spin = 0; }
                if (floor.bounce) { player.vy = -1160; player.jumps = 1; player.ground = false; squash(0.8, 1.25, "elastic.out(1, 0.4)", 0.7); }
                else if (wasAir && hit > 250) {
                    squash(1.3, 0.7, "elastic.out(1, 0.45)", 0.6);
                    for (const side of [-1, 1]) { puff(player.x + side * 14, player.y, 9, side * 130); puff(player.x + side * 8, player.y, 6, side * 60); }
                    if (!calm.matches) gsap.fromTo(player, { crouch: Math.min(1, hit / 1000) }, { crouch: 0, duration: 0.38, ease: "power2.out", overwrite: "auto" });
                    if (floor.letter && !calm.matches) gsap.fromTo(floor.letter, { sy: 0.78 }, { sy: 1, duration: 0.9, ease: "elastic.out(1.2, 0.3)", overwrite: true });
                }
            }
        }
        if (!player.ground && player.jumps === 0 && player.vy > 120) player.jumps = 1; // walked off an edge

        for (const c of cups) if (!c.got && Math.abs(c.x - player.x) < 46 && Math.abs(c.y - (player.y - 50)) < 70) {
            c.got = true;
            if (calm.matches) c.s = 0; else gsap.to(c, { y: "-=90", s: 0, duration: 0.5, ease: "back.in(2)" });
            const n = cups.filter((k) => k.got).length;
            kopi.textContent = n === cups.length ? "All 15 kopi! You can triple jump" : n === 1 ? "First kopi! Find all 15 to triple jump" : `${n} of 15 kopi`;
            burst(c.x, c.y, 12, [C.yellow, C.white, "#a0592a"], 260);
            if (n === cups.length) { super3 = true; burst(player.x, player.y - 80, 170, PARTY, 720); }
            if (!calm.matches) gsap.fromTo(kopi, { scale: 1.35 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.4)", overwrite: true });
        }
        for (const b of bits) { if (!b.puff) b.vy += 900 * dt; b.vx *= 1 - 1.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
        bits = bits.filter((b) => b.life > 0);
        for (const b of birds) {
            if (!b.away && Math.abs(b.x - player.x) < 130 && player.y > -200) { b.away = true; b.vx = Math.sign(b.x - player.x || 1) * (180 + b.i * 60); b.vy = -330 - b.i * 50; }
            if (b.away) { b.x += b.vx * dt; b.y += b.vy * dt; if (b.y < -900 && Math.abs(b.home - player.x) > 900) Object.assign(b, { x: b.home, y: 0, away: false }); }
        }
    };

    const findNear = () => {
        const found = !riding && player.y > -30 ? PLACES.find((p) => Math.abs(player.x - p.x) < Math.min(p.w / 2, 210)) ?? null : null;
        if (found === near) return;
        near = found;
        enterButton.hidden = !near;
        busButton.hidden = near?.id !== "contact-card";
        if (near) {
            enterButton.querySelector("span").textContent = near.name;
            if (!calm.matches) gsap.fromTo(enterButton.parentElement, { scale: 0.85, y: 14 }, { scale: 1, y: 0, duration: 0.35, ease: "back.out(2.2)", overwrite: true });
        }
    };

    /* ---------- Scene ---------- */
    const skyTop = ["#1fb0ff", "#22b2ff", "#5a8cf5", "#6a3fc4"];
    const skyLow = ["#aeeaff", "#ffeeb0", "#ffb46b", "#ff7a6b"];
    // Flats with corridors and laundry, the Flyer, Marina Bay Sands and the supertrees, repeating along the horizon
    const flats = (x, w, h, color, tone, seed) => {
        g.fillStyle = tone(color); g.fillRect(x, -h, w, h + 40);
        g.fillStyle = tone(color, 0.25); g.fillRect(x + w * 0.42, -h - 22, w * 0.2, h + 60);
        for (let y = -h + 20, r = 0; y < -40; y += 38, r++) {
            g.fillStyle = tone("#ffffff", 0.3); g.fillRect(x, y + 20, w, 7);
            g.fillStyle = mix(tone(INK, 0.6), "#ffe066", dusk * 0.8); for (let k = x + 12; k < x + w - 14; k += 28) g.fillRect(k, y + 2, 15, 16);
            if ((r + seed) % 3 === 0) { const p = x + w; g.fillStyle = tone(INK, 0.4); g.fillRect(p, y + 6, 46, 3); [C.red, C.yellow, C.white].forEach((c, i) => { g.fillStyle = tone(c, 0.2); g.fillRect(p + 6 + i * 13, y + 9, 10, 17); }); }
        }
    };
    const skyline = (tone, t, n) => {
        flats(20, 190, 300, C.pink, tone, n + 9); flats(270, 150, 400, C.yellow, tone, n + 10);
        // The Flyer
        at(640, -210, () => {
            g.strokeStyle = tone(INK, 0.45); g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(-70, 230); g.moveTo(0, 0); g.lineTo(70, 230); g.stroke();
            at(0, 0, () => { g.strokeStyle = tone(C.white, 0.15); g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 165, 0, 7); g.stroke(); g.lineWidth = 2.5; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 165, Math.sin(a) * 165); g.stroke(); disc(Math.cos(a) * 165, Math.sin(a) * 165, 12, tone([C.red, C.pink, C.yellow][i % 3], 0.2), 0); } }, { rotate: t * 0.12 });
        });
        flats(860, 170, 250, C.green, tone, n + 11);
        // Marina Bay Sands: three towers and a ship
        for (let i = 0; i < 3; i++) { const x = 1090 + i * 112; poly([[x, 40], [x + 14, -330], [x + 66, -330], [x + 80, 40]], tone(C.blue, 0.42), 0); g.fillStyle = tone(C.white, 0.35); for (let y = -312; y < -20; y += 24) g.fillRect(x + 18, y, 44, 6); }
        g.beginPath(); g.moveTo(1066, -352); g.quadraticCurveTo(1240, -322, 1452, -368); g.quadraticCurveTo(1420, -326, 1370, -326); g.lineTo(1100, -326); g.closePath(); paint(tone(C.white, 0.12), 0);
        // Supertrees
        for (const [x, h] of [[1530, 230], [1620, 300], [1706, 200]]) { poly([[x - 9, 40], [x - 6, -h + 40], [x + 6, -h + 40], [x + 9, 40]], tone(C.purple, 0.35), 0); poly([[x - 6, -h + 60], [x - 62, -h], [x + 62, -h], [x + 6, -h + 60]], tone(C.pink, 0.4), 0); oval(x, -h, 62, 11, tone(C.pink, 0.15), 0); }
        flats(1770, 110, 340, C.orange, tone, n + 12);
    };

    const tip = (text, x, y, reach) => {
        const show = clamp((reach - Math.abs(player.x - x)) / 70, 0, 1);
        if (!show) return;
        g.globalAlpha = show; g.font = `24px ${FONT}`;
        const w = g.measureText(text).width + 40;
        poly([[x - 12, y + 18], [x + 12, y + 18], [x, y + 40]], C.white); box(x - w / 2, y - 24, w, 48, C.white, 24);
        g.fillStyle = C.white; g.fillRect(x - 9, y + 12, 18, 9); write(text, x, y + 1, 24); g.globalAlpha = 1;
    };

    const draw = (t) => {
        dusk = clamp(camX / (END - viewW), 0, 1);
        const sky = g.createLinearGradient(0, 0, 0, viewH);
        sky.addColorStop(0, ramp(skyTop, dusk)); sky.addColorStop(1, ramp(skyLow, dusk));
        g.fillStyle = sky; g.fillRect(0, 0, viewW, viewH);

        const sunY = groundY - 470 + dusk * 330;
        disc(viewW * 0.8, sunY, 74, ramp(["#fff3a8", "#ffe14d", "#ff9a3d"], dusk), 0);
        const words = (intro.offsetLeft + intro.offsetWidth) / scale + 110;
        for (let i = 0; i < 9; i++) {
            const x = ((i * 430 + (calm.matches ? 0 : t * 7) - camX * 0.12) % 3870 + 3870) % 3870 - 300;
            const y = groundY - 430 - (i * 137) % 170;
            g.fillStyle = `rgba(255,255,255,${(0.95 - dusk * 0.45) * clamp((x - words) / 160 + camX / 260, 0, 1)})`;
            g.beginPath(); g.ellipse(x, y, 92, 24, 0, 0, 7); g.ellipse(x - 22, y - 20, 44, 32, 0, 0, 7); g.ellipse(x + 34, y - 12, 36, 24, 0, 0, 7); g.fill();
        }

        g.save(); g.translate(-camX * 0.4, groundY + camY * 0.6);
        const haze = ramp(skyLow, dusk);
        const tone = (c, k = 0.5) => mix(c, haze, k);
        const span = 1900;
        for (let n = Math.floor(camX * 0.4 / span) - 1; n * span < camX * 0.4 + viewW; n++) at(n * span, 0, () => skyline(tone, t, n));
        g.restore();

        g.save(); g.translate(-camX, groundY + camY);
        const low = viewH - groundY - camY + 10;
        g.fillStyle = mix("#ffe2b8", "#c99bd8", dusk); g.fillRect(camX, 0, viewW, 34);
        g.fillStyle = INK; g.fillRect(camX, -3, viewW, 5); g.fillRect(camX, 34, viewW, 5);
        g.fillStyle = mix("#6a5bc0", "#3b2a86", dusk); g.fillRect(camX, 39, viewW, low);
        g.fillStyle = C.yellow; g.fillRect(camX, 48, viewW, 6);
        g.fillStyle = "#ffffff"; for (let x = Math.floor(camX / 160) * 160; x < camX + viewW; x += 160) g.fillRect(x, 92, 80, 8);

        const seen = (x, w) => x + w > camX && x - w < camX + viewW;
        for (const [x, item] of FURNITURE) if (seen(x, 220)) item();
        if (seen(9510, 930)) hawkerRoof();
        if (seen(500, 700)) drawName();
        for (const p of PLACES) if (seen(p.x, p.w / 2 + 160)) at(p.x, 0, () => p.draw(calm.matches ? 5 : t), { sx: p.sx ?? 1, sy: p.sy ?? 1 });
        if (seen(CAT, 100)) drawCat(calm.matches ? 0 : t);
        for (const b of birds) if (seen(b.x, 40)) drawBird(b, calm.matches ? 0 : t);
        for (const c of cups) if (c.s > 0 && seen(c.x, 60)) drawCup(c, t);
        g.fillStyle = "rgba(29,18,80,.22)"; if (player.y > -200) { g.beginPath(); g.ellipse(player.x, 6, 26 * (1 + player.y / 400), 6, 0, 0, 7); g.fill(); }
        if (started && !riding) {
            const lastLetter = letters.at(-1);
            tip("Jump again in the air to go higher", lastLetter.x - 60, -PLINTH - nameSize - 150, 330);
            tip("Bouncy!", byId.seagate.x + 190, -330, 260);
            tip("Hello, cat", CAT, -170, 120);
            if (!dropped && player.ground && player.x > 1150 && player.y < -100) tip("Hold Down and jump to drop", player.x, player.y - 165, 200);
        }
        if (riding) drawBus(t); else { drawPurin(purin.x, purin.y, t, { size: PURIN, walk: purin.walk, step: purin.step }); drawPlayer(t); }
        for (const b of bits) if (b.puff) { const k = b.life / b.full; g.globalAlpha = k * 0.9; disc(b.x, b.y, b.puff * (1.5 - k * 0.8), C.white, 0); g.globalAlpha = 1; } else at(b.x, b.y, () => { g.globalAlpha = clamp(b.life * 3, 0, 1); g.fillStyle = b.color; g.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66); g.globalAlpha = 1; }, { rotate: b.spin + b.life * 7 });
        g.restore();
    };

    /* ---------- Loop ---------- */
    let last = 0;
    let left = 0;
    const frame = (now) => {
        requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - last) / 1000 || 0);
        last = now;
        if (document.hidden) return;
        if (panel.open) {
            if (visit && !calm.matches && !pop.open) drawRoom(now / 1000);
            if (!resized && !gsap.isTweening(zoom)) return; // the street holds still behind a room
        }
        if (alive && !calm.matches) drawPicture(alive, now / 1000);
        if (!calm.matches && !pop.open) for (const pet of pets) if (pet.seen) drawPet(pet, now / 1000);
        if (!visible || (pop.open && !resized)) return;
        resized = false;
        left += dt;
        while (left >= 1 / 120) { if (!entering && !riding && !panel.open) step(1 / 120); left -= 1 / 120; }
        const targetX = clamp(player.x - viewW * (viewW < 800 ? 0.4 : 0.36), 0, END - viewW);
        const targetY = Math.max(0, -player.y - (groundY - 190));
        const ease = calm.matches || riding ? 1 : 1 - Math.exp(-dt * 7);
        camX += (started ? targetX - camX : 0) * ease;
        camY += (started ? targetY - camY : 0) * ease;
        findNear();
        stage.classList.toggle("away", camX > 260);
        g.setTransform(scale * ratio * zoom.k, 0, 0, scale * ratio * zoom.k, zoom.x * (1 - zoom.k) * ratio, zoom.y * (1 - zoom.k) * ratio);
        draw(calm.matches ? 5 : now / 1000);
    };

    let ratio = 1;
    let resized = false; // resizing a canvas wipes it, so it needs one more frame even when paused
    const size = () => {
        const { width, height } = stage.getBoundingClientRect();
        if (!width || !height) return;
        ratio = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
        // Narrow screens see at least 540 units of street; the spare height becomes sky.
        scale = Math.min(height / 720, width / 540);
        viewW = width / scale; viewH = height / scale;
        groundY = viewH - (height < 420 ? 96 / scale : matchMedia("(pointer: coarse)").matches || width <= 640 ? 186 / scale : 104);
        layName(); buildLedges();
        resized = true;
    };

    /* ---------- The same buildings, drawn as pictures for the page below ---------- */
    const fit = (c, w, h) => {
        const W = Math.round(w * ratio), H = Math.round(h * ratio);
        if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
        else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); }
    };
    const risen = new Map(); // how far each picture's building has come up out of the ground
    const drawPicture = (picture, t = 5) => {
        const place = byId[picture.dataset.place];
        const width = picture.offsetWidth, height = picture.offsetHeight;
        if (!width) return;
        const main = [g, dusk];
        g = picture.getContext("2d"); dusk = 0;
        fit(picture, width, height);
        const s = Math.min(height / (place.h + 60), width / ((place.view ?? place.w) + 60));
        g.setTransform(s * ratio, 0, 0, s * ratio, width * ratio / 2, (height - 5 * s) * ratio);
        const up = risen.get(picture) ?? 1;
        if (up > 0.01) at(0, 0, () => place.draw(t), { sx: 1 + (1 - up) * 0.25, sy: up }); // thin and tall as it shoots up, squat as it settles
        g.fillStyle = INK; g.fillRect(-4000, -3, 8000, 9);
        [g, dusk] = main;
    };
    const drawPictures = () => {
        for (const picture of document.querySelectorAll("canvas[data-place]")) if (picture !== visit?.canvas) drawPicture(picture);
        if (visit) { size3(visit.canvas); drawRoom(performance.now() / 1000); }
        for (const pet of pets) drawPet(pet);
    };
    // Pompompurin beside the headings. He naps, waves and hops when you pet him.
    const pets = [...document.querySelectorAll("canvas[data-purin]")].map((el) => ({ el, seen: false }));
    const drawPet = ({ el }, t = 5) => {
        const { offsetWidth: w, offsetHeight: h } = el;
        if (!w) return;
        const main = g; g = el.getContext("2d");
        fit(el, w, h);
        const s = h / 150;
        g.setTransform(s * ratio, 0, 0, s * ratio, w * ratio / 2, (h - 4 * s) * ratio);
        drawPurin(el.dataset.purin === "sleep" ? 4 : 0, 0, t, { pose: el.dataset.purin, size: el.dataset.purin === "sleep" ? 0.9 : 1 });
        g = main;
    };
    const watch = new IntersectionObserver((entries) => { for (const e of entries) pets.find((p) => p.el === e.target).seen = e.isIntersecting; });
    for (const pet of pets) {
        watch.observe(pet.el);
        pet.el.addEventListener("click", () => {
            if (pet.el.dataset.purin === "sleep") pet.el.dataset.purin = "wave";
            if (!calm.matches) gsap.timeline().set(pet.el, { transformOrigin: "50% 100%" }).to(pet.el, { scaleX: 1.15, scaleY: 0.8, duration: 0.09, ease: "power2.out" }).to(pet.el, { y: -46, scaleX: 0.92, scaleY: 1.1, duration: 0.2, ease: "power2.out" }).to(pet.el, { y: 0, duration: 0.18, ease: "power2.in" }).fromTo(pet.el, { scaleX: 1.2, scaleY: 0.78 }, { scaleX: 1, scaleY: 1, duration: 0.7, ease: "elastic.out(1.1, 0.4)", immediateRender: false });
            else drawPet(pet);
        });
    }

    // The first time a building scrolls into view it springs up out of the ground
    if (!calm.matches) {
        const rise = new IntersectionObserver((entries) => {
            const fresh = entries.filter((e) => e.isIntersecting && risen.get(e.target) === 0);
            fresh.sort((a, b) => a.boundingClientRect.left - b.boundingClientRect.left).forEach(({ target }, i) => {
                rise.unobserve(target);
                const state = { up: 0.001 };
                risen.set(target, state.up);
                gsap.to(state, { up: 1, duration: 1, delay: i * 0.09, ease: "elastic.out(1, 0.55)", onUpdate: () => { risen.set(target, state.up); if (target !== visit?.canvas) drawPicture(target); } });
            });
        }, { threshold: 0.25 });
        for (const picture of document.querySelectorAll("canvas[data-place]")) { risen.set(picture, 0); rise.observe(picture); }
    }

    // Point at a block and its building comes to life
    let alive = null;
    if (matchMedia("(hover: hover)").matches) for (const article of document.querySelectorAll(".tiles > article, #contact-card")) {
        article.addEventListener("pointerenter", () => { if (!panel.open) alive = article.querySelector("canvas"); });
        article.addEventListener("pointerleave", () => { alive = null; });
    }

    /* ---------- Start ---------- */
    new IntersectionObserver((entries) => {
        const entry = entries.at(-1);
        visible = entry.isIntersecting;
        inPlay = entry.intersectionRatio > 0.4;
        if (!inPlay) letGo();
    }, { threshold: [0, 0.4, 0.41] }).observe(stage);
    let wide = 0;
    new ResizeObserver(() => { size(); if (innerWidth !== wide) { wide = innerWidth; drawPictures(); } }).observe(stage);

    const begin = () => {
        size();
        drawPictures();
        const stop = byId[new URLSearchParams(location.search).get("at")]; // ?at=rift-rush starts at that door
        if (stop) { player.x = stop.x; player.y = -20; start(); camX = clamp(player.x - viewW * 0.36, 0, END - viewW); }
        else { const perch = letters[2]; player.x = perch.x + perch.w / 2; player.y = calm.matches ? -PLINTH - perch.top : -viewH; }
        Object.assign(purin, { x: Math.max(40, player.x - 80), y: stop ? 0 : player.y });
        if (!calm.matches) {
            gsap.timeline({ defaults: { ease: "elastic.out(1, 0.55)" } })
                .to(letters, { sy: 1, duration: 0.9, stagger: 0.05 })
                .from(intro.children, { y: 24, duration: 0.5, stagger: 0.07, ease: "back.out(1.8)" }, 0.1);
        }
        requestAnimationFrame(frame);
    };
    // Letter shapes decide where you can stand, so wait briefly for the font.
    Promise.race([document.fonts.load(`100px ${FONT}`, NAME), new Promise((done) => setTimeout(done, 1500))]).then(begin, begin);
    document.fonts.ready.then(() => { if (letters.length) { size(); drawPictures(); } });
}
