/* global GingerbreadScene */
/**
 * A dependency-free, seeded storybook village renderer.
 * Load with: <script defer src="scene.js"></script>
 * The scene uses a fixed 1200 x 760 design space and scales to its canvas.
 */
(function (global) {
  'use strict';

  const WIDTH = 1200;
  const HEIGHT = 760;
  const TAU = Math.PI * 2;
  const HOUSES = [
    { id: 'cottage', x: 200, y: 355, scale: 0.9, wall: '#b96838', roof: '#8f3f31', kind: 'cottage' },
    { id: 'bakery', x: 424, y: 305, scale: 1.02, wall: '#c87b45', roof: '#a8463d', kind: 'bakery' },
    { id: 'workshop', x: 672, y: 372, scale: 0.84, wall: '#a95935', roof: '#713b34', kind: 'workshop' },
    { id: 'observatory', x: 892, y: 294, scale: 1.03, wall: '#bf7042', roof: '#7e3c36', kind: 'observatory' },
    { id: 'inn', x: 994, y: 430, scale: 0.94, wall: '#c67a43', roof: '#963f34', kind: 'inn' },
    { id: 'train-station', x: 458, y: 507, scale: 1.02, wall: '#ad603a', roof: '#743831', kind: 'station' }
  ];

  const PALETTES = {
    skyTop: '#14243c', skyBottom: '#3b3651', hillFar: '#526478', hillMid: '#354f59',
    snow: '#f7f2e8', snowShade: '#c9dbe1', icing: '#fff4df', path: '#d9b991',
    ink: '#593a36', pine: '#284f4c', pineLight: '#376862', gold: '#ffd78a'
  };

  function seededRandom(seed) {
    let state = seed >>> 0;
    return function () {
      state += 0x6d2b79f5;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function polygon(ctx, points, fill, stroke, lineWidth) {
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point[0], point[1]);
      else ctx.lineTo(point[0], point[1]);
    });
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth || 1; ctx.stroke(); }
  }

  function roundedRect(ctx, x, y, width, height, radius, fill, stroke, lineWidth) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth || 1; ctx.stroke(); }
  }

  function ellipse(ctx, x, y, rx, ry, fill, rotation) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rotation || 0, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(ctx, points, color, width) {
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point[0], point[1]);
      else ctx.lineTo(point[0], point[1]);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  function star(ctx, x, y, radius, color, points) {
    const count = points || 4;
    ctx.beginPath();
    for (let i = 0; i < count * 2; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / count;
      const r = i % 2 === 0 ? radius : radius * 0.3;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function seededArray(random, count, min, max) {
    return Array.from({ length: count }, () => min + random() * (max - min));
  }

  class GingerbreadScene {
    constructor(canvas, options = {}) {
      if (!canvas || typeof canvas.getContext !== 'function') {
        throw new TypeError('GingerbreadScene requires a canvas element.');
      }
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      if (!this.ctx) throw new TypeError('A 2D canvas context is required.');
      this.options = options;
      this.night = options.night !== false;
      this.snow = options.snow !== false;
      this.candy = options.candy !== false;
      this.focus = null;
      this.pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
      this.time = 0;
      this.lastFrame = 0;
      this.frameId = 0;
      this.running = false;
      this.destroyed = false;
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      const seed = Number.isFinite(options.seed) ? options.seed : 1225;
      const random = seededRandom(seed);
      this.stars = Array.from({ length: 74 }, () => ({
        x: random() * WIDTH, y: 25 + random() * 330,
        radius: 0.6 + random() * 1.8, phase: random() * TAU,
        speed: 0.35 + random() * 1.1
      }));
      this.snowflakes = Array.from({ length: 110 }, () => ({
        x: random() * (WIDTH + 80) - 40, y: random() * HEIGHT,
        radius: 0.9 + random() * 2.7, speed: 13 + random() * 29,
        drift: 5 + random() * 16, phase: random() * TAU
      }));
      this.speckles = seededArray(random, 110, 0, 1);
      this.motionQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
      this.reducedMotion = options.reducedMotion === true ||
        (this.motionQuery ? this.motionQuery.matches : false);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerLeave = this._handlePointerLeave.bind(this);
      this._onMotionChange = this._handleMotionChange.bind(this);
      this._resize = this.resize.bind(this);
      if (canvas.addEventListener) {
        canvas.addEventListener('pointermove', this._onPointerMove, { passive: true });
        canvas.addEventListener('pointerleave', this._onPointerLeave, { passive: true });
      }
      if (this.motionQuery) {
        if (this.motionQuery.addEventListener) this.motionQuery.addEventListener('change', this._onMotionChange);
        else if (this.motionQuery.addListener) this.motionQuery.addListener(this._onMotionChange);
      }
      if (typeof global.ResizeObserver === 'function') {
        this.resizeObserver = new global.ResizeObserver(this._resize);
        this.resizeObserver.observe(canvas);
      } else if (global.addEventListener) {
        global.addEventListener('resize', this._resize);
      }
      if (!canvas.textContent || !canvas.textContent.trim()) {
        canvas.textContent = 'An illustrated gingerbread village at night with six cozy houses, a bakery, workshop, observatory, inn and train station.';
      }
      this.resize();
    }

    start() {
      if (this.destroyed || this.running) return;
      this.running = true;
      this.lastFrame = 0;
      if (this.reducedMotion) this.draw();
      else this.frameId = global.requestAnimationFrame(this._frame.bind(this));
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      this.running = false;
      if (this.frameId && global.cancelAnimationFrame) global.cancelAnimationFrame(this.frameId);
      this.frameId = 0;
      if (this.canvas.removeEventListener) {
        this.canvas.removeEventListener('pointermove', this._onPointerMove);
        this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
      }
      if (this.resizeObserver) this.resizeObserver.disconnect();
      else if (global.removeEventListener) global.removeEventListener('resize', this._resize);
      if (this.motionQuery) {
        if (this.motionQuery.removeEventListener) this.motionQuery.removeEventListener('change', this._onMotionChange);
        else if (this.motionQuery.removeListener) this.motionQuery.removeListener(this._onMotionChange);
      }
    }

    resize() {
      if (this.destroyed) return;
      const rect = this.canvas.getBoundingClientRect ? this.canvas.getBoundingClientRect() : null;
      const cssWidth = rect ? rect.width : (this.canvas.clientWidth || this.canvas.width || 0);
      const cssHeight = rect ? rect.height : (this.canvas.clientHeight || this.canvas.height || 0);
      this.width = Math.max(0, Number(cssWidth) || 0);
      this.height = Math.max(0, Number(cssHeight) || 0);
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(this.width * this.dpr);
      const pixelHeight = Math.round(this.height * this.dpr);
      if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
      if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
      if (this.reducedMotion || !this.running) this.draw();
    }

    setNight(value) { this.night = Boolean(value); if (!this.running || this.reducedMotion) this.draw(); }
    setSnow(value) { this.snow = Boolean(value); if (!this.running || this.reducedMotion) this.draw(); }
    setCandy(value) { this.candy = Boolean(value); if (!this.running || this.reducedMotion) this.draw(); }
    setHouseFocus(id) {
      this.focus = HOUSES.some((house) => house.id === id) ? id : null;
      if (!this.running || this.reducedMotion) this.draw();
    }

    getStats() {
      return {
        houses: HOUSES.length,
        litHouses: this.night ? (this.focus ? 1 : HOUSES.length) : 0,
        snowflakes: this.snow ? this.snowflakes.length : 0,
        candy: this.candy ? 69 : 0
      };
    }

    _handlePointerMove(event) {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.pointer.targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      this.pointer.targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    }

    _handlePointerLeave() { this.pointer.targetX = 0; this.pointer.targetY = 0; }

    _handleMotionChange(event) {
      this.reducedMotion = event.matches;
      if (this.reducedMotion) {
        if (this.frameId && global.cancelAnimationFrame) global.cancelAnimationFrame(this.frameId);
        this.frameId = 0;
        this.pointer.x = this.pointer.y = this.pointer.targetX = this.pointer.targetY = 0;
        this.draw();
      } else if (this.running && !this.frameId) {
        this.lastFrame = 0;
        this.frameId = global.requestAnimationFrame(this._frame.bind(this));
      }
    }

    _frame(timestamp) {
      if (!this.running || this.destroyed || this.reducedMotion) { this.frameId = 0; return; }
      const delta = this.lastFrame ? Math.min((timestamp - this.lastFrame) / 1000, 0.05) : 0;
      this.lastFrame = timestamp;
      this.time += delta;
      this.pointer.x += (this.pointer.targetX - this.pointer.x) * Math.min(1, delta * 3);
      this.pointer.y += (this.pointer.targetY - this.pointer.y) * Math.min(1, delta * 3);
      this.draw();
      this.frameId = global.requestAnimationFrame(this._frame.bind(this));
    }

    draw() {
      const ctx = this.ctx;
      if (!ctx || this.destroyed || !this.width || !this.height) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      const fit = Math.min(this.canvas.width / WIDTH, this.canvas.height / HEIGHT);
      const scale = this.width < 600 ? fit * 1.85 : fit;
      const offsetX = this.width < 600 ? (this.canvas.width - WIDTH * scale) / 2 - WIDTH * scale * 0.03 : (this.canvas.width - WIDTH * scale) / 2;
      const offsetY = this.width < 600 ? (this.canvas.height - HEIGHT * scale) / 2 + HEIGHT * scale * 0.11 : (this.canvas.height - HEIGHT * scale) / 2;
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, WIDTH, HEIGHT);
      ctx.clip();
      ctx.lineJoin = 'round';
      this._drawSky(ctx);
      ctx.save();
      const parallaxX = this.reducedMotion ? 0 : this.pointer.x * 5;
      const parallaxY = this.reducedMotion ? 0 : this.pointer.y * 3;
      this._drawLandscape(ctx, parallaxX, parallaxY);
      this._drawPaths(ctx, parallaxX * 0.45, parallaxY * 0.45);
      HOUSES.forEach((house) => this._drawHouse(ctx, house, parallaxX * 0.2, parallaxY * 0.2));
      this._drawTrees(ctx);
      this._drawVillageDetails(ctx);
      if (this.snow) this._drawSnow(ctx);
      ctx.restore();
      this._drawForeground(ctx);
      ctx.restore();
    }

    _drawSky(ctx) {
      const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      gradient.addColorStop(0, this.night ? PALETTES.skyTop : '#718eaa');
      gradient.addColorStop(0.65, this.night ? PALETTES.skyBottom : '#d8a889');
      gradient.addColorStop(1, this.night ? '#61546a' : '#f2d5ae');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      const moonGlow = ctx.createRadialGradient(1050, 103, 8, 1050, 103, 90);
      moonGlow.addColorStop(0, this.night ? 'rgba(255,239,190,.28)' : 'rgba(255,244,208,.55)');
      moonGlow.addColorStop(1, 'rgba(255,239,190,0)');
      ctx.fillStyle = moonGlow;
      ctx.fillRect(950, 0, 200, 210);
      ellipse(ctx, 1050, 103, 31, 31, this.night ? '#ffedbe' : '#fff0c6');
      ellipse(ctx, 1062, 93, 27, 27, this.night ? PALETTES.skyTop : '#718eaa');
      if (this.night) {
        this.stars.forEach((item) => {
          const alpha = 0.42 + Math.sin(this.time * item.speed + item.phase) * 0.3;
          ctx.globalAlpha = this.reducedMotion ? 0.75 : alpha;
          if (item.radius > 1.8) star(ctx, item.x, item.y, item.radius * 2.3, '#fff0c9', 4);
          else ellipse(ctx, item.x, item.y, item.radius * 0.6, item.radius * 0.6, '#fff6db');
        });
        ctx.globalAlpha = 1;
        line(ctx, [[1080, 120], [1105, 102]], 'rgba(255,240,198,.55)', 1.4);
        star(ctx, 1104, 102, 4.5, '#fff0c9', 4);
      } else {
        this._cloud(ctx, 190, 105, 1.0, 'rgba(255,245,226,.55)');
        this._cloud(ctx, 715, 76, 0.7, 'rgba(255,245,226,.45)');
      }
    }

    _cloud(ctx, x, y, scale, color) {
      ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
      ellipse(ctx, 0, 0, 43, 13, color);
      ellipse(ctx, -24, -8, 23, 17, color);
      ellipse(ctx, 11, -13, 29, 23, color);
      ellipse(ctx, 38, -4, 21, 15, color);
      ctx.restore();
    }

    _drawLandscape(ctx, px, py) {
      ctx.save(); ctx.translate(px, py);
      polygon(ctx, [[-30, 430], [90, 300], [205, 356], [350, 242], [530, 374], [695, 276], [850, 358], [1015, 250], [1230, 418], [1230, 600], [-30, 600]], this.night ? PALETTES.hillFar : '#8195a0');
      polygon(ctx, [[350, 242], [414, 291], [350, 285], [313, 304]], this.night ? '#8a99a5' : '#b8c2c3');
      polygon(ctx, [[1015, 250], [1075, 296], [1016, 284], [980, 300]], this.night ? '#8a99a5' : '#b8c2c3');
      polygon(ctx, [[-20, 496], [132, 383], [286, 452], [474, 348], [650, 453], [848, 366], [1036, 443], [1220, 365], [1220, 760], [-20, 760]], this.night ? PALETTES.hillMid : '#698783');
      ellipse(ctx, 600, 577, 780, 220, this.night ? '#29434b' : '#53746b');
      ellipse(ctx, 110, 635, 430, 165, this.night ? '#dbe7e4' : '#edf0e5');
      ellipse(ctx, 822, 582, 510, 148, this.night ? '#d9e5e2' : '#e7eddf');
      ellipse(ctx, 515, 715, 700, 110, this.night ? '#eef2e9' : '#f7f3e7');
      ctx.restore();
    }

    _drawPaths(ctx, px, py) {
      ctx.save();
      ctx.translate(px, py);
      ctx.lineCap = 'round';
      const path = (points, width) => line(ctx, points, this.night ? '#b99d84' : '#cbb18d', width);
      path([[182, 569], [304, 508], [421, 525], [547, 471], [704, 483], [856, 453], [1018, 502]], 33);
      path([[430, 546], [432, 635], [582, 687]], 26);
      path([[700, 482], [747, 571], [880, 630]], 23);
      path([[224, 570], [198, 653]], 20);
      path([[985, 504], [1055, 579]], 20);
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 38; i++) {
        const x = 170 + this.speckles[i] * 900;
        const y = 490 + this.speckles[(i + 17) % 110] * 160;
        ellipse(ctx, x, y, 1.5, 0.9, '#8f7468');
      }
      ctx.restore();
    }

    _drawHouse(ctx, house, px, py) {
      const dimmed = this.focus && this.focus !== house.id;
      const highlight = this.focus === house.id;
      ctx.save();
      ctx.translate(house.x + px, house.y + py);
      ctx.scale(house.scale, house.scale);
      if (dimmed) ctx.globalAlpha = 0.34;
      if (highlight) {
        const glow = ctx.createRadialGradient(0, 20, 15, 0, 20, 140);
        glow.addColorStop(0, 'rgba(255,214,133,.27)');
        glow.addColorStop(1, 'rgba(255,214,133,0)');
        ctx.fillStyle = glow; ctx.fillRect(-145, -130, 290, 275);
      }
      ellipse(ctx, 0, 83, 105, 22, 'rgba(32,43,48,.22)');
      this._houseBody(ctx, house);
      if (house.kind === 'observatory') this._observatory(ctx, house);
      else this._roof(ctx, house);
      this._houseTrim(ctx, house);
      if (house.kind === 'bakery') this._bakerySign(ctx);
      if (house.kind === 'workshop') this._workshopDetails(ctx);
      if (house.kind === 'inn') this._innDetails(ctx);
      if (house.kind === 'station') this._stationDetails(ctx);
      if (this.candy) this._houseCandy(ctx, house);
      if (highlight) {
        ctx.globalAlpha = 0.9;
        star(ctx, 0, -141, 9, '#ffe2a0', 4);
      }
      ctx.restore();
    }

    _houseBody(ctx, house) {
      const isFocused = this.focus === house.id;
      const wallGradient = ctx.createLinearGradient(-73, 0, 75, 0);
      wallGradient.addColorStop(0, house.wall);
      wallGradient.addColorStop(0.55, house.wall);
      wallGradient.addColorStop(1, '#8e4a32');
      polygon(ctx, [[-74, -22], [0, -52], [77, -20], [76, 78], [0, 103], [-74, 77]], wallGradient, '#6e3c30', 2);
      polygon(ctx, [[0, -52], [77, -20], [76, 78], [0, 103]], 'rgba(91,43,33,.16)');
      // Sprinkled cookie texture is seeded, stable, and clipped to the facade.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-74, -22); ctx.lineTo(0, -52); ctx.lineTo(77, -20);
      ctx.lineTo(76, 78); ctx.lineTo(0, 103); ctx.lineTo(-74, 77); ctx.closePath(); ctx.clip();
      for (let i = 0; i < 31; i++) {
        const x = -69 + this.speckles[(i * 3) % 110] * 140;
        const y = -38 + this.speckles[(i * 3 + 1) % 110] * 133;
        ellipse(ctx, x, y, 0.9 + (i % 3) * 0.35, 0.7, 'rgba(92,47,35,.26)', i);
      }
      ctx.restore();
      // Iced foundation.
      polygon(ctx, [[-78, 75], [0, 101], [80, 76], [78, 88], [0, 113], [-78, 89]], PALETTES.icing);
      line(ctx, [[-74, 83], [-8, 103]], '#dfcdb9', 2);
      this._window(ctx, -43, 10, 26, 30, isFocused);
      this._window(ctx, 42, 22, 24, 28, isFocused);
      this._door(ctx, house.kind);
    }

    _door(ctx, kind) {
      const station = kind === 'station';
      const width = station ? 41 : 31;
      const height = station ? 49 : 44;
      roundedRect(ctx, -width / 2, 82 - height, width, height, station ? 13 : 15, '#6b3c32', '#54332e', 2);
      roundedRect(ctx, -width / 2 + 4, 86 - height, width - 8, height - 5, station ? 10 : 12, '#86513a');
      line(ctx, [[-width / 2 + 7, 71 - height / 2], [width / 2 - 7, 71 - height / 2]], '#b2774c', 2);
      ellipse(ctx, width / 2 - 8, 64, 2.4, 2.4, '#f4cf80');
      if (station) {
        ctx.fillStyle = '#f5dfb0'; ctx.fillRect(-14, 46, 28, 13);
        ctx.fillStyle = '#765044'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('GINGER', 0, 55);
      }
    }

    _window(ctx, x, y, width, height, forceLit) {
      const lit = this.night && (forceLit || !this.focus);
      roundedRect(ctx, x - 4, y - 4, width + 8, height + 8, 5, '#6e4033');
      roundedRect(ctx, x, y, width, height, 2, lit ? '#ffd17c' : '#779297');
      if (lit) {
        const glow = ctx.createRadialGradient(x + width / 2, y + height / 2, 2, x + width / 2, y + height / 2, width * 1.4);
        glow.addColorStop(0, 'rgba(255,202,105,.22)'); glow.addColorStop(1, 'rgba(255,202,105,0)');
        ctx.fillStyle = glow; ctx.fillRect(x - width, y - width, width * 3, height * 3);
      }
      line(ctx, [[x + width / 2, y], [x + width / 2, y + height]], '#774438', 2.5);
      line(ctx, [[x, y + height / 2], [x + width, y + height / 2]], '#774438', 2.5);
      line(ctx, [[x - 5, y - 5], [x + width + 5, y - 5]], PALETTES.icing, 4);
      line(ctx, [[x - 5, y + height + 5], [x + width + 5, y + height + 5]], PALETTES.icing, 4);
      if (this.night) {
        ctx.globalAlpha *= 0.75;
        line(ctx, [[x - 6, y + 8], [x - 6, y + height + 5]], '#fff4df', 2);
        line(ctx, [[x + width + 6, y + 8], [x + width + 6, y + height + 5]], '#fff4df', 2);
        ctx.globalAlpha /= 0.75;
      }
    }

    _roof(ctx, house) {
      const lift = house.kind === 'inn' ? 9 : 0;
      const roof = [[-91, -21 - lift], [-15, -91 - lift], [89, -23 - lift], [30, -2 - lift], [-46, -6 - lift]];
      polygon(ctx, roof, house.roof, '#653832', 2);
      polygon(ctx, [[-91, -21 - lift], [-15, -91 - lift], [-7, -84 - lift], [-80, -13 - lift]], 'rgba(255,231,197,.12)');
      // Thick piped icing along the roof edges, with uneven droops.
      line(ctx, [[-91, -21 - lift], [-15, -91 - lift], [89, -23 - lift]], '#ead9bf', 12);
      line(ctx, [[-91, -21 - lift], [-15, -91 - lift], [89, -23 - lift]], PALETTES.icing, 8);
      for (let i = 0; i < 8; i++) {
        const x = -77 + i * 22;
        const y = -26 - lift - (1 - Math.abs(x + 2) / 94) * 43;
        roundedRect(ctx, x, y, 6, 12 + (i % 3) * 4, 3, PALETTES.icing);
      }
      // Roof tiles.
      ctx.save(); ctx.globalAlpha *= 0.35;
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 5; col++) {
          const x = -55 + col * 24 + row * 9;
          const y = -36 - row * 16 - lift;
          line(ctx, [[x, y], [x + 17, y + 9]], '#e7aa78', 1.3);
        }
      }
      ctx.restore();
      this._chimney(ctx, house.kind === 'bakery' ? 35 : 42, -70 - lift);
      if (this.candy) {
        this._gumdrop(ctx, -59, -25 - lift, 9, '#db5a5e');
        this._gumdrop(ctx, 59, -27 - lift, 8, '#72a875');
        this._peppermint(ctx, 27, -51 - lift, 7, '#e7b858');
      }
    }

    _chimney(ctx, x, y) {
      roundedRect(ctx, x - 10, y, 20, 35, 2, '#9c5441', '#6d3d34', 2);
      roundedRect(ctx, x - 13, y - 5, 26, 8, 2, PALETTES.icing);
      line(ctx, [[x - 8, y + 9], [x + 8, y + 9]], '#d9b99b', 2);
      line(ctx, [[x - 8, y + 19], [x + 8, y + 19]], '#d9b99b', 2);
      if (!this.reducedMotion && this.night) {
        ctx.globalAlpha *= 0.24;
        const drift = Math.sin(this.time * 0.7 + x) * 5;
        ellipse(ctx, x + drift, y - 19, 10, 6, '#e7ded2');
        ellipse(ctx, x - drift * 0.5, y - 33, 14, 8, '#e7ded2');
        ctx.globalAlpha /= 0.24;
      }
    }

    _houseTrim(ctx, house) {
      line(ctx, [[-73, -20], [0, -49], [76, -18]], '#f3dfc2', 5);
      this._window(ctx, -8, 5, 20, 24, this.focus === house.id);
      // Garland and tiny lights around the facade.
      ctx.beginPath(); ctx.moveTo(-71, 24); ctx.quadraticCurveTo(0, 43, 73, 25);
      ctx.strokeStyle = '#385c4d'; ctx.lineWidth = 4; ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const x = -60 + i * 20;
        const y = 31 + Math.sin((i / 6) * Math.PI) * 5;
        const colors = ['#e66767', '#f2c567', '#79aa83'];
        ellipse(ctx, x, y, 2.6, 2.6, this.night ? colors[i % 3] : '#d9c7ab');
      }
      this._candyCane(ctx, -86, 66, 0.8, false);
      if (house.kind === 'cottage' || house.kind === 'inn') this._candyCane(ctx, 83, 63, 0.7, true);
    }

    _bakerySign(ctx) {
      line(ctx, [[-31, -38], [-31, -54], [30, -54], [30, -38]], '#6e4134', 2);
      roundedRect(ctx, -42, -75, 84, 25, 6, '#754137', '#f3dfc2', 2);
      ctx.fillStyle = '#ffe6b5'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('BAKERY', 0, -58);
      this._peppermint(ctx, -34, -63, 5, '#d76161');
      // Pretzel over the door.
      ctx.beginPath(); ctx.arc(-16, 47, 6, 0, TAU); ctx.arc(0, 47, 6, 0, TAU); ctx.arc(16, 47, 6, 0, TAU);
      ctx.strokeStyle = '#d99c54'; ctx.lineWidth = 4; ctx.stroke();
    }

    _workshopDetails(ctx) {
      roundedRect(ctx, -60, 43, 23, 17, 2, '#694037');
      line(ctx, [[-48, 43], [-48, 26]], '#754137', 3);
      ellipse(ctx, -48, 24, 4, 3, '#d8a364');
      // Wrapped presents.
      roundedRect(ctx, 42, 59, 23, 19, 2, '#9c4c48');
      line(ctx, [[53, 59], [53, 78]], '#f1d9a3', 4);
      line(ctx, [[42, 67], [65, 67]], '#f1d9a3', 3);
    }

    _innDetails(ctx) {
      roundedRect(ctx, -55, -72, 112, 23, 5, '#754137', '#f3dfc2', 2);
      ctx.fillStyle = '#ffe6b5'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('THE INN', 0, -56);
      this._candyCane(ctx, -67, -38, 0.6, false);
      this._candyCane(ctx, 68, -38, 0.6, true);
    }

    _stationDetails(ctx) {
      // Little platform canopy.
      polygon(ctx, [[-94, 32], [88, 54], [99, 43], [-87, 21]], '#53736a', '#38544f', 2);
      polygon(ctx, [[-94, 32], [-94, 44], [88, 66], [88, 54]], '#e8ddc6');
      line(ctx, [[-76, 45], [-76, 88]], '#6b493b', 5);
      line(ctx, [[70, 57], [70, 94]], '#6b493b', 5);
      roundedRect(ctx, 30, 79, 54, 16, 3, '#8c5141');
      ctx.fillStyle = '#f6e3bc'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('NORTH POLE', 57, 90);
      if (this.candy) {
        // Toy train waiting beside the station.
        roundedRect(ctx, -111, 77, 46, 22, 5, '#3e6960', '#314d49', 2);
        roundedRect(ctx, -101, 61, 24, 20, 4, '#b6524e', '#713c38', 2);
        roundedRect(ctx, -77, 68, 19, 16, 3, '#d1a252', '#805d3c', 2);
        ellipse(ctx, -98, 99, 8, 8, '#543b35'); ellipse(ctx, -98, 99, 3.5, 3.5, '#e4c992');
        ellipse(ctx, -73, 91, 6, 6, '#543b35'); ellipse(ctx, -73, 91, 2.5, 2.5, '#e4c992');
        ellipse(ctx, -65, 86, 6, 6, '#543b35'); ellipse(ctx, -65, 86, 2.5, 2.5, '#e4c992');
      }
    }

    _observatory(ctx, house) {
      polygon(ctx, [[-81, -18], [-17, -83], [81, -20], [0, -1]], '#70483d', '#573731', 2);
      line(ctx, [[-81, -18], [-17, -83], [81, -20]], PALETTES.icing, 7);
      // Gingerbread dome.
      ctx.beginPath(); ctx.arc(0, -35, 46, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = '#9c5b40'; ctx.fill(); ctx.strokeStyle = '#683d35'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -35, 47, Math.PI * 1.08, Math.PI * 1.92);
      ctx.strokeStyle = PALETTES.icing; ctx.lineWidth = 6; ctx.stroke();
      line(ctx, [[0, -80], [0, -35]], '#e7cfab', 3);
      line(ctx, [[-35, -62], [35, -62]], '#e7cfab', 2);
      // Telescope aimed at the stars.
      line(ctx, [[10, -58], [38, -91]], '#6b4537', 10);
      line(ctx, [[35, -87], [44, -99]], '#d7b270', 13);
      ellipse(ctx, 44, -99, 7, 7, '#755040');
      roundedRect(ctx, -13, -48, 28, 15, 5, this.night ? '#ffd17c' : '#779297', '#724438', 3);
      if (this.candy) {
        this._peppermint(ctx, -48, -29, 8, '#d96765');
        star(ctx, 48, -67, 9, '#ffe2a0', 5);
      }
    }

    _gumdrop(ctx, x, y, size, color) {
      ctx.beginPath(); ctx.moveTo(x - size, y);
      ctx.bezierCurveTo(x - size * 0.9, y - size, x - size * 0.4, y - size * 1.6, x, y - size * 1.6);
      ctx.bezierCurveTo(x + size * 0.4, y - size * 1.6, x + size * 0.9, y - size, x + size, y);
      ctx.quadraticCurveTo(x, y + size * 0.45, x - size, y); ctx.fillStyle = color; ctx.fill();
      ellipse(ctx, x - size * 0.25, y - size * 0.65, size * 0.3, size * 0.17, 'rgba(255,255,255,.36)', -0.5);
      ellipse(ctx, x - size * 0.2, y + 1, size * 0.75, size * 0.22, 'rgba(255,245,220,.75)');
    }

    _peppermint(ctx, x, y, radius, color) {
      ellipse(ctx, x, y, radius, radius, '#f8ebd5');
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.clip();
      for (let i = -2; i <= 2; i++) line(ctx, [[x - radius + i * radius * 0.55, y - radius], [x + radius + i * radius * 0.55, y + radius]], color, radius * 0.3);
      ctx.restore();
      ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.strokeStyle = '#cbb89f'; ctx.lineWidth = 1; ctx.stroke();
    }

    _candyCane(ctx, x, y, scale, flip) {
      ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -scale : scale, scale);
      line(ctx, [[0, 0], [0, -30], [5, -40], [14, -42], [21, -36], [21, -29]], '#fff1d8', 7);
      ctx.save(); ctx.globalAlpha *= 0.9;
      for (let i = 0; i < 5; i++) line(ctx, [[-3.5, -i * 7], [3.5, -i * 7 - 4]], '#d95c5e', 2.5);
      line(ctx, [[2, -37], [7, -39]], '#d95c5e', 2.5);
      line(ctx, [[12, -45], [17, -45]], '#d95c5e', 2.5);
      ctx.restore(); ctx.restore();
    }

    _houseCandy(ctx, house) {
      // Stable per-house assortment of gumdrops and candy.
      const offset = HOUSES.indexOf(house);
      const colors = ['#d95d63', '#e4ad4e', '#6e9c78', '#8e74a5'];
      for (let i = 0; i < 4; i++) {
        const x = -58 + i * 36;
        const y = 87 + (i % 2) * 6;
        this._gumdrop(ctx, x, y, 6 + ((i + offset) % 3), colors[(i + offset) % colors.length]);
      }
    }

    _drawTrees(ctx) {
      const trees = [
        [72, 420, 0.78], [310, 383, 0.64], [573, 342, 0.63], [782, 363, 0.68],
        [1100, 375, 0.82], [1140, 472, 0.63], [875, 536, 0.58], [305, 589, 0.72],
        [65, 583, 0.88], [1012, 616, 0.82], [680, 631, 0.66], [1180, 594, 0.72]
      ];
      trees.forEach((tree, index) => this._pine(ctx, tree[0], tree[1], tree[2], index));
    }

    _pine(ctx, x, y, scale, index) {
      ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
      ellipse(ctx, 0, 4, 37, 10, 'rgba(33,52,53,.2)');
      roundedRect(ctx, -5, -30, 10, 33, 2, '#79503b');
      const layers = [[-24, -51, -94], [-17, -80, -124], [-10, -111, -152]];
      layers.forEach((layer, layerIndex) => {
        polygon(ctx, [[layer[0] - 12, layer[1]], [layer[0] + 31, layer[1]], [layer[0] + 9, layer[2] + 13]], PALETTES.pine);
        polygon(ctx, [[layer[0] + 31, layer[1]], [layer[0] + 9, layer[2] + 13], [layer[0] + 4, layer[1] - 3]], '#1f4141');
        line(ctx, [[layer[0] - 13, layer[1] + 2], [layer[0] + 8, layer[2] + 13]], PALETTES.icing, 6);
        line(ctx, [[layer[0] - 6, layer[1] - 2], [layer[0] + 27, layer[1] + 1]], '#e7eee5', 3);
        if (layerIndex === 1 && this.candy) {
          ellipse(ctx, layer[0] + 3, layer[1] - 2, 3, 3, index % 2 ? '#df6964' : '#f0c268');
          ellipse(ctx, layer[0] + 19, layer[1] + 2, 2.5, 2.5, '#df6964');
        }
      });
      star(ctx, 9, -153, 5, this.candy ? '#f4cf80' : '#f3ead4', 4);
      ctx.restore();
    }

    _drawVillageDetails(ctx) {
      // Lamp posts with warm pools of light.
      [[266, 477], [582, 458], [823, 470], [1054, 520]].forEach(([x, y], index) => {
        ellipse(ctx, x, y + 2, 12, 4, 'rgba(30,42,44,.22)');
        line(ctx, [[x, y], [x, y - 55]], '#5e453a', 4);
        roundedRect(ctx, x - 8, y - 67, 16, 18, 4, this.night ? '#ffd17c' : '#b9d0cd', '#5e453a', 2);
        polygon(ctx, [[x - 11, y - 67], [x, y - 76], [x + 11, y - 67]], '#5e453a');
        if (this.night) {
          const glow = ctx.createRadialGradient(x, y - 58, 2, x, y - 58, 34);
          glow.addColorStop(0, 'rgba(255,205,112,.28)'); glow.addColorStop(1, 'rgba(255,205,112,0)');
          ctx.fillStyle = glow; ctx.fillRect(x - 35, y - 95, 70, 70);
        }
        if (this.candy) this._candyCane(ctx, x + 12, y + 1, 0.38, index % 2 === 0);
      });
      // Snowmen and benches make the village feel inhabited.
      this._snowman(ctx, 153, 526);
      this._snowman(ctx, 739, 586);
      [[357, 478], [917, 499]].forEach(([x, y]) => {
        roundedRect(ctx, x - 20, y - 10, 40, 7, 2, '#9a6043');
        roundedRect(ctx, x - 20, y - 20, 40, 7, 2, '#9a6043');
        line(ctx, [[x - 15, y - 5], [x - 15, y + 7]], '#5e453a', 3);
        line(ctx, [[x + 15, y - 5], [x + 15, y + 7]], '#5e453a', 3);
        line(ctx, [[x - 18, y - 22], [x - 18, y - 9]], '#5e453a', 2);
        line(ctx, [[x + 18, y - 22], [x + 18, y - 9]], '#5e453a', 2);
      });
      // Fence.
      for (let x = 505; x < 661; x += 18) {
        roundedRect(ctx, x, 559, 6, 28, 3, '#eee4d1');
        polygon(ctx, [[x - 1, 560], [x + 3, 554], [x + 7, 560]], '#eee4d1');
      }
      line(ctx, [[502, 567], [666, 567]], '#eee4d1', 5);
      line(ctx, [[502, 580], [666, 580]], '#eee4d1', 5);
      if (this.candy) {
        // A giant peppermint landmark.
        this._peppermint(ctx, 591, 529, 17, '#d85f61');
        line(ctx, [[591, 546], [591, 562]], '#f5e8d1', 7);
      }
    }

    _snowman(ctx, x, y) {
      ellipse(ctx, x, y + 3, 22, 6, 'rgba(35,50,52,.18)');
      ellipse(ctx, x, y - 13, 19, 20, '#f2f3e9');
      ellipse(ctx, x, y - 39, 14, 14, '#f7f5eb');
      ellipse(ctx, x - 5, y - 42, 1.7, 1.7, '#4e4240');
      ellipse(ctx, x + 5, y - 42, 1.7, 1.7, '#4e4240');
      polygon(ctx, [[x + 1, y - 37], [x + 15, y - 34], [x + 1, y - 33]], '#dc9250');
      roundedRect(ctx, x - 15, y - 54, 30, 6, 2, '#4b4a48');
      roundedRect(ctx, x - 9, y - 67, 18, 15, 3, '#4b4a48');
      line(ctx, [[x - 17, y - 27], [x - 28, y - 38]], '#79503b', 2.5);
      line(ctx, [[x + 17, y - 27], [x + 28, y - 38]], '#79503b', 2.5);
      if (this.night) {
        line(ctx, [[x - 9, y - 12], [x + 9, y - 12]], '#d55e5e', 4);
        ellipse(ctx, x, y - 5, 2, 2, '#5b4940'); ellipse(ctx, x, y + 2, 2, 2, '#5b4940');
      }
    }

    _drawSnow(ctx) {
      ctx.save();
      const t = this.reducedMotion ? 0 : this.time;
      this.snowflakes.forEach((flake) => {
        const y = (flake.y + t * flake.speed) % (HEIGHT + 20) - 10;
        const x = flake.x + Math.sin(t * 0.5 + flake.phase) * flake.drift;
        ctx.globalAlpha = 0.48 + (flake.radius / 3.6) * 0.45;
        ellipse(ctx, x, y, flake.radius, flake.radius, '#fffaf0');
        if (flake.radius > 2.8) {
          ctx.globalAlpha *= 0.45;
          star(ctx, x, y, flake.radius * 2.2, '#fffaf0', 6);
        }
      });
      ctx.restore();
    }

    _drawForeground(ctx) {
      // A soft vignette keeps the scene intimate and storybook-like.
      const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.28, WIDTH / 2, HEIGHT / 2, WIDTH * 0.7);
      vignette.addColorStop(0, 'rgba(14,24,37,0)');
      vignette.addColorStop(1, this.night ? 'rgba(10,18,31,.3)' : 'rgba(52,45,43,.12)');
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, WIDTH, HEIGHT);
      if (!this.night) {
        ctx.fillStyle = 'rgba(255,226,180,.035)'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }
  }

  global.GingerbreadScene = GingerbreadScene;
  if (typeof module !== 'undefined' && module.exports) module.exports = GingerbreadScene;
})(typeof window !== 'undefined' ? window : globalThis);
