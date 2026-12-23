/*
	Site behaviour for oliver-kiessler.de: navigation and the growth ring graphic.
	No dependencies. Every page works without it, only the graphic and the mobile menu are missing.
*/
(function () {
	'use strict';

	var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

	/* ---------- Navigation ---------- */

	function initNavigation() {
		var header = document.getElementById('header');
		var toggle = document.querySelector('.menu-toggle');
		var menu = document.getElementById('menu');
		if (!header || !toggle || !menu) return;

		var root = document.documentElement;

		function setOpen(open) {
			root.classList.toggle('menu-open', open);
			toggle.setAttribute('aria-expanded', String(open));
		}

		toggle.addEventListener('click', function () {
			setOpen(!root.classList.contains('menu-open'));
		});

		menu.addEventListener('click', function (event) {
			if (event.target.closest('a')) setOpen(false);
		});

		document.addEventListener('keydown', function (event) {
			if (event.key === 'Escape' && root.classList.contains('menu-open')) {
				setOpen(false);
				toggle.focus();
			}
		});

		// Leaving the menu with the keyboard closes it, so focus never lands behind the overlay.
		header.addEventListener('focusout', function (event) {
			if (event.relatedTarget && !header.contains(event.relatedTarget)) setOpen(false);
		});

		window.matchMedia('(min-width: 1200px)').addEventListener('change', function () { setOpen(false); });

		// The bar is transparent on top of the rings and turns solid once the page slides under it.
		function onScroll() {
			header.classList.toggle('is-stuck', window.scrollY > 8);
		}
		window.addEventListener('scroll', onScroll, { passive: true });
		onScroll();
	}

	/* ---------- Growth rings: one ring per year of experience, fast agents running along them ---------- */

	var RING_COUNT = 30;
	var STEPS = 200;
	var TAU = Math.PI * 2;
	var TRAIL_STEPS = 26;
	var RUN_HOME = 4000; // ms the agents run once the tree has grown, then they fade out
	var RUN_SUBPAGE = 1500;
	var RUN_POINTER = 2500; // ms they keep running after the last pointer movement
	var FADE_OUT = 900; // ms, matches the opacity transition of .rings

	// Small seeded generator, so every page keeps its own, stable cross section.
	function createRandom(text) {
		var h = 2166136261;
		for (var i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
		return function () {
			h = Math.imul(h ^ (h >>> 15), 2246822519);
			h = Math.imul(h ^ (h >>> 13), 3266489917);
			h ^= h >>> 16;
			return (h >>> 0) / 4294967296;
		};
	}

	// Returns, per ring, the outer and inner radius (0..1) for every angle step.
	function growTree(random) {
		var gaps = [], total = 0, i, k, s;
		for (i = 0; i < RING_COUNT; i++) {
			var gap = 0.45 + random() * 1.1;
			if (random() > 0.82) gap *= 0.5; // a dry year
			gaps.push(gap);
			total += gap;
		}

		var waves = [];
		for (k = 1; k <= 7; k++) waves.push({ k: k, amp: 0.085 / Math.pow(k, 0.85), phase: random() * TAU, drift: (random() - 0.5) * 0.06 });
		var knotAngle = random() * TAU;
		var knotStart = 6 + Math.floor(random() * 6);

		var rings = [], radius = 0;
		for (i = 0; i < RING_COUNT; i++) {
			radius += gaps[i] / total;
			var outer = new Float32Array(STEPS), inner = new Float32Array(STEPS);
			var grown = 0.35 + 0.65 * (i / RING_COUNT);
			var knot = i < knotStart ? 0 : 0.13 * Math.exp(-(i - knotStart) / 9);
			for (s = 0; s < STEPS; s++) {
				var angle = s / STEPS * TAU, shape = 0;
				for (k = 0; k < waves.length; k++) shape += waves[k].amp * Math.sin(waves[k].k * angle + waves[k].phase + waves[k].drift * i);
				var delta = Math.atan2(Math.sin(angle - knotAngle), Math.cos(angle - knotAngle));
				var r = radius * (1 + shape * grown + knot * Math.exp(-delta * delta / 0.05));
				outer[s] = r;
				inner[s] = r - gaps[i] / total * (0.42 + 0.2 * Math.sin(angle * 2 + i));
			}
			rings.push({ outer: outer, inner: inner });
		}
		return rings;
	}

	function Rings(host) {
		this.host = host;
		// live: plays once and wakes up again on pointer movement, once: plays a single time, still: no motion
		this.interactive = host.dataset.rings === 'live';
		this.live = this.interactive || host.dataset.rings === 'once';
		this.activeUntil = 0;
		this.asleep = false;
		this.random = createRandom(location.pathname.replace(/index\.html$/, '') + host.dataset.rings);
		this.rings = growTree(this.random);
		this.pointer = { x: 0, y: 0, force: 0, target: 0 };
		this.wood = this.addCanvas();
		this.light = this.live ? this.addCanvas() : null;
		this.agents = [];
		this.start = 0;
		this.last = 0;
		this.frame = 0;
		this.visible = false;
		this.tick = this.tick.bind(this);

		this.resize();
		new ResizeObserver(this.resize.bind(this)).observe(host);
		if (this.live) this.observe();
	}

	Rings.prototype.addCanvas = function () {
		var canvas = document.createElement('canvas');
		canvas.className = 'rings';
		canvas.setAttribute('aria-hidden', 'true');
		this.host.prepend(canvas);
		return canvas.getContext('2d');
	};

	Rings.prototype.resize = function () {
		var w = this.host.clientWidth, h = this.host.clientHeight;
		var css = getComputedStyle(this.host);
		var number = function (name) { return parseFloat(css.getPropertyValue(name)); };
		var ratio = Math.min(window.devicePixelRatio || 1, 2);
		if (w === this.w && h === this.h) return;
		this.w = w;
		this.h = h;
		this.cx = w * number('--rings-x');
		this.cy = h * number('--rings-y');
		this.size = Math.max(w, h) * number('--rings-size');
		this.ringColor = css.getPropertyValue('--ring').trim();
		[this.wood, this.light].forEach(function (ctx) {
			if (!ctx) return;
			ctx.canvas.width = Math.round(w * ratio);
			ctx.canvas.height = Math.round(h * ratio);
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		});
		if (this.live) this.createAgents();
		var settled = !this.live || reducedMotion.matches || this.grown;
		if (settled) this.drawWood(RING_COUNT);
	};

	Rings.prototype.createAgents = function () {
		var count = this.interactive ? Math.round(Math.min(14, Math.max(6, this.w / 100))) : 4;
		this.agents = [];
		for (var i = 0; i < count; i++) {
			var ring = 5 + Math.floor((i + this.random()) / count * (RING_COUNT - 6));
			this.agents.push({
				ring: ring,
				target: ring,
				angle: this.random() * TAU,
				speed: 260 + this.random() * 420,
				width: 1.6 + this.random() * 1.6,
				wait: 1 + this.random() * 4
			});
		}
	};

	Rings.prototype.radiusAt = function (ring, angle) {
		var step = ((angle % TAU + TAU) % TAU) / TAU * STEPS;
		var a = Math.floor(step) % STEPS, b = (a + 1) % STEPS, f = step - Math.floor(step);
		var low = Math.max(0, Math.min(RING_COUNT - 1, Math.floor(ring)));
		var high = Math.min(RING_COUNT - 1, low + 1), g = ring - Math.floor(ring);
		var rl = this.rings[low].outer, rh = this.rings[high].outer;
		return (rl[a] * (1 - f) + rl[b] * f) * (1 - g) + (rh[a] * (1 - f) + rh[b] * f) * g;
	};

	// Polar to screen, including the bulge around the pointer.
	Rings.prototype.place = function (radius, cos, sin, out) {
		var x = this.cx + cos * radius * this.size, y = this.cy + sin * radius * this.size, p = this.pointer;
		if (p.force > 0.004) {
			var dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy;
			var reach = 130;
			var push = p.force * 34 * Math.exp(-d2 / (2 * reach * reach)) / Math.sqrt(d2 + 900);
			x += dx * push;
			y += dy * push;
		}
		out[0] = x;
		out[1] = y;
	};

	Rings.prototype.drawWood = function (growth) {
		var ctx = this.wood, point = [0, 0];
		var front = Math.min(RING_COUNT - 1, Math.floor(growth)), part = growth - front;
		ctx.clearRect(0, 0, this.w, this.h);
		ctx.fillStyle = this.ringColor;
		ctx.beginPath();
		for (var i = 0; i <= front; i++) {
			var ring = this.rings[i], before = i ? this.rings[i - 1].outer : null;
			var edge = i === front && growth < RING_COUNT;
			for (var side = 0; side < 2; side++) {
				var line = side ? ring.inner : ring.outer;
				for (var s = 0; s <= STEPS; s++) {
					var n = s % STEPS, angle = n / STEPS * TAU, r = line[n];
					if (edge) {
						var from = before ? before[n] : 0;
						r = Math.min(r, from + (ring.outer[n] - from) * part);
					}
					this.place(r, Math.cos(angle), Math.sin(angle), point);
					if (s) ctx.lineTo(point[0], point[1]); else ctx.moveTo(point[0], point[1]);
				}
				ctx.closePath();
			}
		}
		ctx.fill('evenodd');
	};

	Rings.prototype.drawAgents = function (dt) {
		var ctx = this.light, from = [0, 0], to = [0, 0];
		ctx.clearRect(0, 0, this.w, this.h);
		ctx.strokeStyle = '#fff';
		for (var i = 0; i < this.agents.length; i++) {
			var a = this.agents[i];
			var radius = Math.max(0.08, this.radiusAt(a.ring, a.angle));
			a.angle += a.speed / (radius * this.size) * dt;
			a.wait -= dt;
			if (a.wait < 0) { // hand over to a neighbouring ring
				a.wait = 1.5 + this.random() * 4;
				a.target = Math.max(4, Math.min(RING_COUNT - 1, a.target + (this.random() > 0.5 ? 1 : -1) * (1 + Math.floor(this.random() * 3))));
			}
			a.ring += (a.target - a.ring) * Math.min(1, dt * 5);

			var length = Math.min(1.5, a.speed * 0.42 / (radius * this.size));
			for (var s = 0; s <= TRAIL_STEPS; s++) {
				var angle = a.angle - length * (1 - s / TRAIL_STEPS);
				this.place(this.radiusAt(a.ring, angle), Math.cos(angle), Math.sin(angle), to);
				if (s) {
					var t = s / TRAIL_STEPS;
					ctx.globalAlpha = t * t;
					ctx.lineWidth = a.width * (0.3 + 0.9 * t);
					ctx.lineCap = s === TRAIL_STEPS ? 'round' : 'butt'; // round only at the head, overlaps would show as dots
					ctx.beginPath();
					ctx.moveTo(from[0], from[1]);
					ctx.lineTo(to[0], to[1]);
					ctx.stroke();
				}
				from[0] = to[0];
				from[1] = to[1];
			}
		}
		ctx.globalAlpha = 1;
	};

	Rings.prototype.observe = function () {
		var self = this, p = this.pointer;
		new IntersectionObserver(function (entries) {
			self.visible = entries[entries.length - 1].isIntersecting;
			self.run();
		}).observe(this.host);
		reducedMotion.addEventListener('change', function () { self.run(); });

		if (!this.interactive || !window.matchMedia('(hover: hover)').matches) return;
		this.host.addEventListener('pointermove', function (event) {
			var box = self.host.getBoundingClientRect();
			p.x = event.clientX - box.left;
			p.y = event.clientY - box.top;
			p.target = 1;
			self.activeUntil = Math.max(self.activeUntil, performance.now() + RUN_POINTER);
			self.wake();
		});
		this.host.addEventListener('pointerleave', function () { p.target = 0; });
	};

	Rings.prototype.wake = function () {
		if (!this.asleep) return;
		this.asleep = false;
		this.run();
	};

	Rings.prototype.run = function () {
		cancelAnimationFrame(this.frame);
		if (this.asleep) return;
		if (this.visible && !reducedMotion.matches) {
			this.last = 0;
			this.frame = requestAnimationFrame(this.tick);
		} else if (reducedMotion.matches) {
			this.drawWood(RING_COUNT);
		}
	};

	Rings.prototype.tick = function (now) {
		var dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
		this.last = now;
		if (!this.start) this.start = now;

		var p = this.pointer, before = p.force;
		p.force += (p.target - p.force) * Math.min(1, dt * 7);
		var pointerActive = p.force > 0.004 || before > 0.004;

		if (!this.grown) {
			var duration = parseFloat(getComputedStyle(this.host).getPropertyValue('--rings-grow')) || 1000;
			var t = Math.min(1, (now - this.start) / duration);
			this.drawWood(RING_COUNT * (1 - Math.pow(1 - t, 3)));
			this.grown = t === 1;
			if (this.grown) this.activeUntil = Math.max(this.activeUntil, now + (this.interactive ? RUN_HOME : RUN_SUBPAGE));
		} else if (pointerActive) {
			this.drawWood(RING_COUNT);
		}
		if (this.grown) {
			var active = now < this.activeUntil;
			if (!active) p.target = 0;
			this.light.canvas.classList.toggle('is-on', active);
			this.drawAgents(dt);
			if (now > this.activeUntil + FADE_OUT && p.force <= 0.004) {
				this.asleep = true; // no frames are requested until the pointer moves again
				return;
			}
		}
		this.frame = requestAnimationFrame(this.tick);
	};

	initNavigation();
	document.querySelectorAll('[data-rings]').forEach(function (host) { new Rings(host); });
})();
