"use strict";

const $ = (id) => document.getElementById(id);

/* ---------- Memory game: a web port of Custom Memory Card Game ---------- */
{
    const PROJECTS = [
        { face: "music", name: "Discord Music Bot", art: "headphones", to: "#discord-bot" },
        { face: "sword", name: "Rift Rush", art: "sword", to: "#rift-rush" },
        { face: "agent", name: "Agent Workflows on OpenClaw", art: "alarm clock", to: "#openclaw" },
        { face: "recruit", name: "RecruiterPlus", art: "name badge", to: "#recruiterplus" },
        { face: "tile", name: "Custom Memory Card Game", art: "mahjong tile", to: "#memory-game" },
        { face: "stamp", name: "Stamp Catalogue", art: "stamp", to: "#stamps" },
        { face: "vaccine", name: "Vaccine Scheduling", art: "syringe", to: "#vaccine" },
        { face: "book", name: "War and Peace Text Generator", art: "book", to: "#textgen" },
    ];
    // Spreads the pairs out while the deck is shown face up.
    const SHOWN = [0, 1, 2, 3, 4, 5, 6, 7, 2, 3, 0, 1, 6, 7, 4, 5];
    const board = $("board");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let deck = PROJECTS;
    let own = false;
    let playing = false;
    let open = [];
    let left = 8;
    let started = 0;
    let ticker = 0;
    let round = 0; // timeouts from an earlier deal check this and stop

    const clock = (ms) => {
        const s = Math.floor(ms / 1000);
        return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    };

    const shuffle = (list) => {
        const a = [...list];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };

    const say = (text, card) => {
        $("status").textContent = text;
        if (card?.to) {
            const link = document.createElement("a");
            link.href = card.to;
            link.textContent = "Read about it";
            $("status").append(" ", link);
        }
    };

    const label = (button) => {
        const n = [...board.children].indexOf(button) + 1;
        const card = deck[button.dataset.card];
        const face = card.art ? `${card.art}, ${card.name}` : card.name;
        const state = button.classList.contains("up") ? face : "face down";
        button.setAttribute("aria-label", `Card ${n}: ${state}${button.classList.contains("done") ? ", matched" : ""}`);
    };

    const svg = (id, cls) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
        el.setAttribute("viewBox", "0 0 100 125");
        el.setAttribute("preserveAspectRatio", "none");
        el.setAttribute("class", cls);
        el.setAttribute("aria-hidden", "true");
        use.setAttribute("href", `#${id}`);
        el.append(use);
        return el;
    };

    // The board is one tab stop; arrow keys move inside it.
    const stopAt = (button) => { for (const b of board.children) b.tabIndex = b === button ? 0 : -1; };
    board.addEventListener("focusin", (event) => stopAt(event.target));

    const draw = (order, up) => {
        const focused = [...board.children].indexOf(document.activeElement);
        board.classList.toggle("own", own);
        board.replaceChildren(...order.map((index) => {
            const button = document.createElement("button");
            const inner = document.createElement("span");
            button.type = "button";
            button.className = up ? "card up" : "card";
            button.dataset.card = index;
            let face;
            if (deck[index].src) {
                face = new Image();
                face.src = deck[index].src;
                face.alt = "";
                face.className = "face";
            } else {
                face = svg(`face-${deck[index].face}`, "face");
            }
            inner.append(svg("back", "rear"), face);
            button.append(inner);
            return button;
        }));
        [...board.children].forEach(label);
        stopAt(board.children[Math.max(focused, 0)]);
        if (focused >= 0) board.children[focused].focus();
    };

    const KEY = "memory-best-times";
    const readBest = () => {
        try {
            const saved = JSON.parse(localStorage.getItem(KEY));
            return Array.isArray(saved) ? saved.filter(Number.isFinite).slice(0, 5) : [];
        } catch { return []; }
    };
    const showBest = (times) => {
        $("best").textContent = times.length ? `Your best times: ${times.map(clock).join(", ")}.` : "";
    };

    const reset = () => {
        round++;
        clearInterval(ticker);
        started = 0;
        open = [];
        left = 8;
        $("time").textContent = "00:00";
        $("left").textContent = "8";
    };

    const show = (text) => {
        reset();
        playing = false;
        draw(SHOWN, true);
        $("deal").textContent = "Deal the cards";
        say(text);
    };

    const deal = () => {
        reset();
        playing = false;
        const mine = round;
        for (const card of board.children) card.classList.remove("up", "done");
        // Let the cards finish turning over before they change places.
        setTimeout(() => {
            if (mine !== round) return;
            draw(shuffle(SHOWN), false);
            playing = true;
        }, calm.matches ? 0 : 400);
        $("deal").textContent = "Deal again";
        say("The clock starts when you turn over a card.");
    };

    const win = () => {
        const ms = Date.now() - started;
        clearInterval(ticker);
        playing = false;
        $("time").textContent = clock(ms);
        const times = [...readBest(), ms].sort((a, b) => a - b).slice(0, 5);
        try { localStorage.setItem(KEY, JSON.stringify(times)); } catch { /* private mode: keep playing without saving */ }
        showBest(times);
        say(`You win! All eight pairs in ${clock(ms)}.`);
    };

    const flip = (button) => {
        if (!playing || open.length === 2 || button.classList.contains("up")) return;
        if (!started) {
            started = Date.now();
            ticker = setInterval(() => { $("time").textContent = clock(Date.now() - started); }, 250);
        }
        button.classList.add("up");
        label(button);
        open.push(button);
        if (open.length < 2) return;

        const pair = open;
        const card = deck[pair[0].dataset.card];
        if (pair[0].dataset.card === pair[1].dataset.card) {
            open = [];
            for (const b of pair) { b.classList.add("done"); label(b); }
            $("left").textContent = String(--left);
            if (left === 0) win();
            else say(`Matched: ${card.name}.`, card);
            return;
        }
        const mine = round;
        setTimeout(() => {
            if (mine !== round) return;
            for (const b of pair) { b.classList.remove("up"); label(b); }
            open = [];
        }, 850);
    };

    board.addEventListener("click", (event) => {
        const button = event.target.closest(".card");
        if (!button) return;
        if (!playing && $("deal").textContent === "Deal the cards") deal();
        else flip(button);
    });

    board.addEventListener("keydown", (event) => {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[event.key];
        if (!step) return;
        const next = board.children[[...board.children].indexOf(document.activeElement) + step];
        if (next) { event.preventDefault(); next.focus(); }
    });

    const dropPictures = () => {
        if (own) for (const card of deck) URL.revokeObjectURL(card.src);
    };

    $("deal").addEventListener("click", deal);

    $("own").addEventListener("change", (event) => {
        const files = [...event.target.files].filter((f) => f.type.startsWith("image/"));
        event.target.value = "";
        if (files.length < 8) {
            say(`Choose 8 pictures at once. You chose ${files.length}.`);
            return;
        }
        dropPictures();
        own = true;
        deck = files.slice(0, 8).map((f, i) => ({ name: `Picture ${i + 1}`, src: URL.createObjectURL(f) }));
        $("mine").hidden = false;
        show("Your pictures are in the deck. Deal to shuffle them and start.");
    });

    $("mine").addEventListener("click", () => {
        dropPictures();
        own = false;
        deck = PROJECTS;
        $("mine").hidden = true;
        show("Every card is one of my projects. Deal to shuffle them and start.");
        $("deal").focus();
    });

    draw(SHOWN, true);
    showBest(readBest());
}

/* ---------- Discord bot: port of score_track() in bot/recommend.py ---------- */
{
    const capped = (n, each, cap) => (each < 0 ? Math.max(n * each, cap) : Math.min(n * each, cap));

    const score = ({ rating, artist, finished, skipped, recent }) => {
        if (rating === "bad") return null; // a dislike is a veto
        const liked = artist + (rating === "good" ? 1 : 0); // liking a song also counts for its artist
        const parts = [
            ["You like this song", rating === "good" ? 50 : 0],
            [`You like ${liked} song${liked === 1 ? "" : "s"} by the artist`, capped(liked, 12, 36)],
            ["You finish this song", capped(finished, 3, 15)],
            ["You often finish the artist's songs", finished >= 2 ? capped(finished, 1, 10) : 0],
            ["You skip this song early", capped(skipped, -8, -32)],
            ["You skip the artist early", capped(skipped, -2, -10)],
            ["Not now, fades over 7 days", rating === "not_now" ? -30 : 0],
            ["Played recently", { old: 0, day: -15, hours: -40 }[recent]],
        ].filter(([, points]) => points);
        return { total: parts.reduce((sum, [, points]) => sum + points, 0), parts };
    };

    let saying = 0;
    const update = (event) => {
        const value = (name) => Number($(`t-${name}`).value);
        for (const name of ["artist", "finished", "skipped"]) $(`o-${name}`).textContent = value(name);
        const result = score({
            rating: $("taste-form").elements.rating.value,
            artist: value("artist"),
            finished: value("finished"),
            skipped: value("skipped"),
            recent: $("t-recent").value,
        });
        $("taste-score").textContent = result ? String(result.total).replace("-", "−") : "Never";
        $("taste-verdict").textContent = !result ? "A dislike rules the song out completely."
            : result.total > -20 ? "In the running for /random." : "Scored too low for /random to consider.";
        $("taste-bars").replaceChildren(...(result ? result.parts : []).map(([text, points]) => {
            const row = document.createElement("div");
            const name = document.createElement("span");
            const number = document.createElement("b");
            const bar = document.createElement("i");
            row.className = points < 0 ? "bar neg" : "bar";
            name.textContent = text;
            number.textContent = points < 0 ? `−${-points}` : `+${points}`;
            bar.style.width = `${Math.abs(points) * 2}%`;
            row.append(name, number, bar);
            return row;
        }));
        clearTimeout(saying);
        if (event) saying = setTimeout(() => { $("taste-say").textContent = `Score ${$("taste-score").textContent}. ${$("taste-verdict").textContent}`; }, 600);
    };

    $("taste-form").addEventListener("input", update);
    $("taste-form").addEventListener("submit", (event) => event.preventDefault());
    update();
}

/* ---------- Rift Rush: port of ReforgeConfig.Roll ---------- */
{
    const TIERS = [
        { id: "Common", name: "Sharp", weight: 60, bonus: "+10% damage", color: "#ebf0ff" },
        { id: "Rare", name: "Stormforged", weight: 25, bonus: "+25% damage, +10% attack speed", color: "#5aaaff" },
        { id: "Epic", name: "Void-Touched", weight: 10, bonus: "+50% damage, one extra slash wave", color: "#c58aff" },
        { id: "Legendary", name: "Celestial", weight: 4, bonus: "+100% damage, +20% crit chance", color: "#ffcd3c" },
        { id: "Mythic", name: "Rift Sovereign", weight: 1, bonus: "+200% damage, +40% attack size", color: "#ff6b7d" },
    ];
    const PITY_EPIC = 13;
    const PITY_LEGEND = 60;
    let sinceEpic, sinceLegend, counts;

    const roll = () => {
        let min = 0;
        if (sinceLegend + 1 >= PITY_LEGEND) min = 3;
        else if (sinceEpic + 1 >= PITY_EPIC) min = 2;
        const pool = TIERS.slice(min);
        let at = Math.random() * pool.reduce((sum, t) => sum + t.weight, 0);
        const tier = pool.find((t) => (at -= t.weight) <= 0) ?? pool.at(-1);
        const rank = TIERS.indexOf(tier);
        sinceEpic = rank >= 2 ? 0 : sinceEpic + 1;
        sinceLegend = rank >= 3 ? 0 : sinceLegend + 1;
        counts[rank]++;
        return tier;
    };

    const render = () => {
        TIERS.forEach((_, i) => { $(`count-${i}`).textContent = counts[i]; });
        const within = (n) => (n === 1 ? "on the next roll" : `within ${n} rolls`);
        $("pity").textContent = `Epic or better ${within(PITY_EPIC - sinceEpic)}, Legendary or better ${within(PITY_LEGEND - sinceLegend)}.`;
    };

    const announce = (tier, prefix) => {
        const detail = document.createElement("small");
        detail.textContent = `${tier.id}: ${tier.bonus}`;
        $("roll").style.color = tier.color;
        $("roll").replaceChildren(`${prefix}${tier.name} Greatsword`, detail);
    };

    const reset = () => {
        sinceEpic = sinceLegend = 0;
        counts = [0, 0, 0, 0, 0];
        $("roll").style.color = "";
        $("roll").textContent = "Roll to reforge your greatsword.";
        render();
    };

    $("tiers").innerHTML = `<div class="tier head"><span style="text-align:left">Tier</span><span></span><span>Odds</span><span>Rolled</span></div>`
        + TIERS.map((t, i) => `<div class="tier" style="--c:${t.color}"><b>${t.id}</b><i style="width:${t.weight / 0.6}%"></i><span>${t.weight}%</span><span id="count-${i}">0</span></div>`).join("");
    $("roll1").addEventListener("click", () => { announce(roll(), ""); render(); });
    $("roll10").addEventListener("click", () => {
        const best = Array.from({ length: 10 }, roll).reduce((a, b) => (a.weight <= b.weight ? a : b));
        announce(best, "Best of ten: ");
        render();
    });
    $("roll0").addEventListener("click", reset);
    reset();
}

/* ---------- OpenClaw: port of normalize() and compute_observation_id() ---------- */
{
    const clean = (text) => text.trim().split(/\s+/).join(" ").toLowerCase();
    let latest = 0;

    const identify = async (side) => {
        const item = clean($(`item-${side}`).value);
        const price = $(`price-${side}`).value.replaceAll(",", "").trim();
        if (!item) return { error: "Rejected: a listing needs an item name." };
        if (!/^\d+$/.test(price) || BigInt(price) === 0n) return { error: "Rejected: the price must be a whole number above zero." };
        const canonical = [item, "sell", BigInt(price), "coins", "2026-12-01T09:00:00+00:00", "simulated listing"].join("|");
        const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
        return { id: [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("") };
    };

    const update = async () => {
        const mine = ++latest;
        const [a, b] = await Promise.all([identify("a"), identify("b")]);
        if (mine !== latest) return; // a newer edit is already being hashed
        $("id-a").textContent = a.id?.slice(0, 16) ?? "none";
        $("id-b").textContent = b.id?.slice(0, 16) ?? "none";
        const same = a.id && a.id === b.id;
        $("dedupe-verdict").classList.toggle("new", !same);
        const verdict = a.error ?? b.error
            ?? (same ? "Same ID, so the second listing is dropped as a duplicate." : "Different IDs, so both listings are kept.");
        if ($("dedupe-verdict").textContent !== verdict) $("dedupe-verdict").textContent = verdict;
    };

    $("dedupe-form").addEventListener("submit", (event) => event.preventDefault());
    if (globalThis.crypto?.subtle) {
        $("dedupe-form").addEventListener("input", update);
        update();
    } else {
        for (const input of $("dedupe-form").querySelectorAll("input")) input.disabled = true;
    }
}
