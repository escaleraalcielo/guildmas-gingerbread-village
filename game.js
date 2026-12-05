/*
 * Crumb Hollow candy matching game.
 *
 * <div data-game-root>
 *   <div data-game-board></div>
 *   <p data-game-status aria-live="polite"></p>
 *   <strong data-game-moves>0</strong>
 *   <strong data-game-matched>0 / 6</strong>
 *   <button type="button" data-game-restart>Start again</button>
 * </div>
 *
 * new GingerbreadGame(root, scene);
 */
(function () {
  "use strict";

  const CANDIES = [
    { id: "candy-cane", name: "Candy cane", house: "bakery", color: "#e85367", ink: "#fff5e7", svg: '<path d="M29 51V25a11 11 0 0 1 22 0v5" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round"/><path d="m28 42 8-8m-8 18 8-8m-8 18 8-8m-8 18 8-8" stroke="#fff5e7" stroke-width="4"/>' },
    { id: "peppermint", name: "Peppermint swirl", house: "observatory", color: "#f7efe1", ink: "#d8485b", svg: '<circle cx="32" cy="32" r="24" fill="currentColor"/><path d="M32 32c-2-13 7-20 17-17 5 2 7 8 4 12-4 6-15 0-15-7 0-9 11-13 19-7" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" transform="translate(0 8) scale(.8) translate(8 0)" style="color:#d8485b"/>' },
    { id: "gingerbread", name: "Gingerbread friend", house: "cottage", color: "#b96d3c", ink: "#fff0d4", svg: '<circle cx="32" cy="21" r="12" fill="currentColor"/><path d="M22 30h20v10l6 5v16H16V45l6-5z" fill="currentColor"/><circle cx="27" cy="20" r="1.8" fill="#5b301f"/><circle cx="37" cy="20" r="1.8" fill="#5b301f"/><path d="M27 26q5 5 10 0" fill="none" stroke="#5b301f" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="37" r="3" fill="#d8485b"/><circle cx="40" cy="37" r="3" fill="#d8485b"/>' },
    { id: "chocolate", name: "Chocolate square", house: "workshop", color: "#6c3a2c", ink: "#f6d9a7", svg: '<rect x="12" y="12" width="40" height="40" rx="6" fill="currentColor"/><path d="M32 14v36M14 32h36" stroke="#f6d9a7" stroke-width="2" opacity=".65"/><path d="m19 19 7 7m19-7-7 7m-19 19 7-7m19 7-7-7" stroke="#f6d9a7" stroke-width="2" opacity=".45"/>' },
    { id: "jelly", name: "Sugar jelly drop", house: "inn", color: "#79a982", ink: "#eff7db", svg: '<path d="M32 10c4 0 5 9 10 14s11 9 9 17c-3 11-14 16-22 12S15 40 19 31c2-5 8-6 10-12 2-5 0-9 3-9Z" fill="currentColor"/><path d="M23 30c1-5 5-8 8-10" fill="none" stroke="#eff7db" stroke-width="4" stroke-linecap="round" opacity=".7"/><circle cx="38" cy="40" r="2" fill="#eff7db"/><circle cx="28" cy="45" r="1.5" fill="#eff7db"/>' },
    { id: "star", name: "Iced star cookie", house: "train-station", color: "#e8b654", ink: "#fff5d9", svg: '<path d="m32 8 7 15 17 2-12 12 3 17-15-8-15 8 3-17L8 25l17-2z" fill="currentColor"/><path d="m32 14 5 11 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2z" fill="none" stroke="#fff5d9" stroke-width="2" opacity=".8"/>' },
  ];

  class GingerbreadGame {
    constructor(root, scene) {
      if (!root || typeof root.querySelector !== "function") {
        throw new TypeError("GingerbreadGame needs a root element.");
      }
      this.root = root;
      this.scene = scene || null;
      this.board = root.querySelector("[data-game-board]");
      this.status = root.querySelector("[data-game-status]");
      this.movesOutput = root.querySelector("[data-game-moves]");
      this.matchedOutput = root.querySelector("[data-game-matched]");
      this.restartButton = root.querySelector("[data-game-restart]");
      this.cards = [];
      this.firstCard = null;
      this.secondCard = null;
      this.locked = false;
      this.moves = 0;
      this.matched = 0;
      this.timeout = null;
      this.destroyed = false;
      this.reducedMotion = false;
      this.motionQuery = typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
      this.onMotionChange = (event) => { this.reducedMotion = event.matches; };
      this.onBoardClick = (event) => this.handleClick(event);
      this.onBoardKeydown = (event) => this.handleKeydown(event);
      this.onRestart = () => this.restart();

      if (this.board) {
        this.board.setAttribute("role", "group");
        this.board.setAttribute("aria-label", "Candy matching cards");
        this.board.addEventListener("click", this.onBoardClick);
        this.board.addEventListener("keydown", this.onBoardKeydown);
      }
      if (this.restartButton) {
        this.restartButton.addEventListener("click", this.onRestart);
      }
      if (this.motionQuery) {
        this.reducedMotion = this.motionQuery.matches;
        if (typeof this.motionQuery.addEventListener === "function") {
          this.motionQuery.addEventListener("change", this.onMotionChange);
        } else if (typeof this.motionQuery.addListener === "function") {
          this.motionQuery.addListener(this.onMotionChange);
        }
      }
      this.syncScene(true);
      this.restart();
    }

    shuffle(items) {
      const result = items.slice();
      const random = window.crypto && typeof window.crypto.getRandomValues === "function";
      for (let i = result.length - 1; i > 0; i -= 1) {
        const j = random
          ? window.crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1) // Bias is negligible for a 12-card game.
          : Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
      }
      return result;
    }

    focusCard(card) {
      if (!card || typeof card.button.focus !== "function") return;
      const previous = document.activeElement;
      card.button.focus({ preventScroll: true });
      // Disabled buttons cannot retain focus. If there is nowhere else to go,
      // use the restart control so keyboard users never lose their place.
      if (document.activeElement === previous && this.restartButton) {
        this.restartButton.focus({ preventScroll: true });
      }
    }

    restart() {
      if (this.destroyed) return;
      if (this.timeout !== null) window.clearTimeout(this.timeout);
      this.timeout = null;
      this.firstCard = null;
      this.secondCard = null;
      this.locked = false;
      this.moves = 0;
      this.matched = 0;
      this.cards = [];
      this.syncScene(true);
      if (!this.board) return;

      const deck = this.shuffle(CANDIES.flatMap((candy) => [candy, candy]));
      const fragment = document.createDocumentFragment();
      deck.forEach((candy, index) => {
        const card = this.createCard(candy, index);
        this.cards.push(card);
        fragment.appendChild(card.button);
      });
      this.board.replaceChildren(fragment);
      this.board.classList.remove("is-won");
      this.board.removeAttribute("aria-busy");
      this.updateCounters();
      this.setStatus("Choose a card to begin.");
      this.updateTabStops();
    }

    createCard(candy, index) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "candy-card";
      button.dataset.candy = candy.id;
      button.dataset.state = "hidden";
      button.tabIndex = index === 0 ? 0 : -1;
      button.setAttribute("aria-label", `Card ${index + 1} of 12, face down`);
      button.setAttribute("aria-pressed", "false");

      const back = document.createElement("span");
      back.className = "candy-card-back";
      back.setAttribute("aria-hidden", "true");
      back.innerHTML = '<span class="candy-card-flourish" aria-hidden="true"></span>';

      const face = document.createElement("span");
      face.className = "candy-card-face";
      face.setAttribute("aria-hidden", "true");
      face.style.setProperty("--candy-color", candy.color);
      face.style.setProperty("--candy-ink", candy.ink);
      face.innerHTML = `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">${candy.svg}</svg><span class="candy-card-name"></span>`;
      face.querySelector(".candy-card-name").textContent = candy.name;
      button.append(back, face);
      return { button, candy, matched: false };
    }

    handleClick(event) {
      const button = event.target.closest("button[data-candy]");
      if (!button || !this.board.contains(button) || this.locked || this.destroyed) return;
      this.flip(this.cards.find((card) => card.button === button));
    }

    flip(card) {
      if (!card || card.matched || card === this.firstCard || this.locked || this.destroyed) return;
      this.reveal(card);
      if (!this.firstCard) {
        this.firstCard = card;
        this.setStatus(`Found a ${card.candy.name.toLowerCase()}. Choose one more card.`);
        return;
      }
      this.secondCard = card;
      this.moves += 1;
      this.updateCounters();
      this.locked = true;
      this.board.setAttribute("aria-busy", "true");
      if (this.firstCard.candy.id === card.candy.id) {
        this.resolveMatch();
      } else {
        this.setStatus(`Not a pair: ${this.firstCard.candy.name} and ${card.candy.name}. Try again.`);
        this.timeout = window.setTimeout(() => this.resolveMismatch(), this.reducedMotion ? 450 : 1050);
      }
    }

    reveal(card) {
      card.button.dataset.state = "revealed";
      card.button.setAttribute("aria-pressed", "true");
      card.button.setAttribute("aria-label", `${card.candy.name}, face up`);
    }

    hide(card) {
      card.button.dataset.state = "hidden";
      card.button.setAttribute("aria-pressed", "false");
      card.button.setAttribute("aria-label", `Card ${this.cards.indexOf(card) + 1} of 12, face down`);
    }

    resolveMatch() {
      const first = this.firstCard;
      const second = this.secondCard;
      [first, second].forEach((card) => {
        card.matched = true;
        card.button.dataset.state = "matched";
        card.button.disabled = true;
        card.button.setAttribute("aria-label", `${card.candy.name}, matched`);
      });
      this.matched += 1;
      this.firstCard = null;
      this.secondCard = null;
      this.locked = false;
      this.board.removeAttribute("aria-busy");
      this.updateCounters();
      this.syncScene(false, first.candy);
      if (this.matched === CANDIES.length) {
        this.board.classList.add("is-won");
        this.setStatus(`All six pairs found in ${this.moves} ${this.moves === 1 ? "move" : "moves"}. The village is glowing! Start again for another batch.`);
        if (this.restartButton) this.restartButton.focus({ preventScroll: true });
      } else {
        this.setStatus(`A sweet pair! ${CANDIES.length - this.matched} ${CANDIES.length - this.matched === 1 ? "pair" : "pairs"} still hiding.`);
        this.updateTabStops(second.button);
      }
    }

    resolveMismatch() {
      this.timeout = null;
      const first = this.firstCard;
      const second = this.secondCard;
      if (!first || !second || this.destroyed) return;
      const hadFocus = document.activeElement === first.button || document.activeElement === second.button;
      this.hide(first);
      this.hide(second);
      this.firstCard = null;
      this.secondCard = null;
      this.locked = false;
      this.board.removeAttribute("aria-busy");
      this.updateTabStops();
      if (hadFocus) this.focusCard(first);
    }

    updateCounters() {
      if (this.movesOutput) this.movesOutput.textContent = String(this.moves);
      if (this.matchedOutput) this.matchedOutput.textContent = `${this.matched} / ${CANDIES.length}`;
    }

    setStatus(message) {
      if (this.status) this.status.textContent = message;
    }

    updateTabStops(preferred) {
      const target = preferred
        ? preferred
        : this.cards.find((card) => !card.matched);
      this.cards.forEach((card) => {
        card.button.tabIndex = card === target ? 0 : -1;
      });
    }

    handleKeydown(event) {
      if (this.locked || this.destroyed) return;
      const current = event.target.closest("button[data-candy]");
      if (!current || !this.board.contains(current)) return;
      const enabled = this.cards.filter((card) => !card.matched);
      // Focus can remain on a card that was just disabled after a match.
      // Treat that card as the navigation origin when it was not reachable.
      if (!enabled.some((card) => card.button === current)) {
        const matchedIndex = this.cards.findIndex((card) => card.button === current);
        const previous = this.cards.slice(0, matchedIndex).reverse().find((card) => !card.matched);
        const next = this.cards.slice(matchedIndex + 1).find((card) => !card.matched);
        const origin = previous || next;
        const nextIndex = origin ? enabled.indexOf(origin) : -1;
        const forward = enabled[(nextIndex + 1) % enabled.length];
        if (forward) {
          event.preventDefault();
          this.updateTabStops(forward.button);
          this.focusCard(forward);
        }
        return;
      }
      let next;
      const index = enabled.findIndex((card) => card.button === current);
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        next = enabled[(index + 1) % enabled.length];
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        next = enabled[(index - 1 + enabled.length) % enabled.length];
      } else if (event.key === "Home") {
        next = enabled[0];
      } else if (event.key === "End") {
        next = enabled[enabled.length - 1];
      } else {
        return; // Enter and Space retain native button behavior.
      }
      if (next) {
        event.preventDefault();
        this.updateTabStops(next.button);
        this.focusCard(next);
      }
    }

    syncScene(initial, candy) {
      const scene = this.scene;
      if (!scene || this.destroyed) return;
      if (initial && typeof scene.setCandy === "function") {
        try { scene.setCandy(true); } catch (error) { /* Scene is optional to gameplay. */ }
      }
      if (!initial && candy) {
        try {
          window.dispatchEvent(new CustomEvent("guildmas:focus-house", { detail: candy.house }));
        } catch (error) { /* Keep playing if the scene is unavailable. */ }
      }
    }

    destroy() {
      if (this.destroyed) return;
      if (this.timeout !== null) window.clearTimeout(this.timeout);
      this.timeout = null;
      if (this.board) {
        this.board.removeEventListener("click", this.onBoardClick);
        this.board.removeEventListener("keydown", this.onBoardKeydown);
        this.board.replaceChildren();
      }
      if (this.restartButton) this.restartButton.removeEventListener("click", this.onRestart);
      this.syncScene(true);
      this.destroyed = true;
      if (this.motionQuery) {
        if (typeof this.motionQuery.removeEventListener === "function") {
          this.motionQuery.removeEventListener("change", this.onMotionChange);
        } else if (typeof this.motionQuery.removeListener === "function") {
          this.motionQuery.removeListener(this.onMotionChange);
        }
      }
      this.scene = null;
    }
  }

  const exported = { GingerbreadGame };
  if (typeof window !== "undefined") window.GingerbreadGame = GingerbreadGame;
  if (typeof globalThis !== "undefined") globalThis.GingerbreadGame = GingerbreadGame;
  if (typeof module !== "undefined" && module.exports) module.exports = exported;
})();
