(() => {
  "use strict";

  const houses = {
    cottage: { name: "Cocoa Cottage", description: "The baker’s cottage. A gingersnap roof, a warm oven, and cocoa cooling on the sill." },
    bakery: { name: "Sugar & Spice", description: "The village bakery. The ovens are still lit, and there is one last batch of stars in the window." },
    workshop: { name: "Toy Workshop", description: "The toy workshop. Tiny wooden trains and candy-colored marbles wait for the elves to come back." },
    observatory: { name: "Star Gazer", description: "The observatory. Peppermint stars wheel above a telescope pointed at the North Sugar." },
    inn: { name: "The Frosted Inn", description: "The Frosted Inn. Four windows glow, and the fireplace smells of cinnamon and burnt marshmallow." },
    "train-station": { name: "Peppermint Halt", description: "Peppermint Halt. The last little train is waiting to take everyone home before the snow gets deep." },
  };

  function initCredits() {
    const target = document.querySelector("[data-photo-credits]");
    if (!target) return;
    const credits = [
      ["gingerbread-house.jpg", "assets/CREDITS.md"],
      ["decorated-christmas-cookies.jpg", "assets/CREDITS.md"],
      ["classic-candy-cane.jpg", "assets/CREDITS.md"],
      ["winter-bakery.jpg", "assets/CREDITS.md"],
    ];
    target.innerHTML = credits.map(([name, href]) => `<p><a href="${href}">${name.replace(".jpg", "").replaceAll("-", " ")}</a> · creator, licence and source listed in <a href="${href}">CREDITS.md</a>.</p>`).join("");
  }

  function initVillage() {
    const canvas = document.querySelector("#village-canvas");
    if (!canvas || typeof window.GingerbreadScene !== "function") return;
    let scene = null;
    try {
      scene = new window.GingerbreadScene(canvas);
      window.guildmasScene = scene;
      scene.start();
    } catch (error) {
      console.error("Could not start the village scene", error);
      return;
    }

    const controls = [...document.querySelectorAll("[data-scene-control]")];
    const buttons = [...document.querySelectorAll("[data-house]")];
    const description = document.querySelector("[data-house-description]");
    let night = true;
    let snow = true;
    let candy = false;

    const syncControls = () => {
      for (const button of controls) {
        const name = button.dataset.sceneControl;
        const pressed = name === "night" ? night : name === "snow" ? snow : candy;
        button.setAttribute("aria-pressed", String(pressed));
      }
    };

    const focusHouse = (id) => {
      scene.setHouseFocus(id);
      candy = Boolean(id);
      syncControls();
    };

    for (const button of controls) {
      button.addEventListener("click", () => {
        const name = button.dataset.sceneControl;
        if (name === "night") {
          night = !night;
          scene.setNight(night);
        } else if (name === "snow") {
          snow = !snow;
          scene.setSnow(snow);
        } else if (name === "candy") {
          candy = !candy;
          scene.setCandy(candy);
        }
        syncControls();
      });
    }

    for (const button of buttons) {
      button.addEventListener("click", () => {
        const id = button.dataset.house;
        const alreadyFocused = button.getAttribute("aria-pressed") === "true";
        for (const item of buttons) item.setAttribute("aria-pressed", String(item === button && !alreadyFocused));
        focusHouse(alreadyFocused ? null : id);
        if (description) description.textContent = alreadyFocused ? houses[id].description + " Select another doorstep, or this one again to see the whole village." : houses[id].description;
      });
    }

    const setFocusedHouse = (id) => {
      focusHouse(id);
      for (const item of buttons) item.setAttribute("aria-pressed", String(item.dataset.house === id));
    };

    window.addEventListener("guildmas:focus-house", (event) => setFocusedHouse(event.detail));
    window.addEventListener("pagehide", () => scene.destroy(), { once: true });
    syncControls();
  }

  function initGame() {
    const root = document.querySelector("[data-game-root]");
    if (!root || typeof window.GingerbreadGame !== "function") return;
    try {
      const game = new window.GingerbreadGame(root, window.guildmasScene || null);
      window.gingerbreadGame = game;
      window.addEventListener("pagehide", () => game.destroy(), { once: true });
    } catch (error) {
      console.error("Could not start the candy game", error);
      if (root) root.innerHTML = '<p>The candy cupboard could not open. Please refresh to try again.</p>';
    }
  }

  function initReveals() {
    const elements = [...document.querySelectorAll("[data-reveal], .shutter")];
    if (!("IntersectionObserver" in window)) {
      for (const element of elements) element.classList.add("is-in");
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    for (const element of elements) observer.observe(element);
  }

  initCredits();
  initVillage();
  initGame();
  initReveals();

  document.querySelectorAll(".hero-copy > *, .hero-stamp, .village-heading > *, .house-index > *, .section-heading > *, .gallery-grid > *, .game-copy > *, .making-grid > *, .footer-card > *").forEach((element, index) => {
    element.setAttribute("data-reveal", "");
    element.style.setProperty("--delay", `${Math.min(index % 5, 4) * 70}ms`);
  });
  document.querySelectorAll(".photo").forEach((element) => element.classList.add("shutter"));
  initReveals();
})();
