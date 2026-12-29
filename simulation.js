import { setupExperience } from './experience.js';
import { createLab } from './lab.js';
(() => {
  // Page Navigation
  /**
   * Navigates to the specified page by hiding all pages and showing the target.
   * Updates navigation links and handles simulation pause/resume based on page.
   * @param {string} pageId - The ID of the page to navigate to (e.g., 'home', 'simulation')
   */
  function navigateTo(pageId) {
    // Hide all pages
    document.querySelectorAll('.page').forEach((page) => {
      page.classList.remove('active');
    });

    // Show target page
    const targetPage = document.getElementById('page-' + pageId);
    if (targetPage) {
      targetPage.classList.add('active');
    }

    // Update nav links
    document.querySelectorAll('.nav-link').forEach((link) => {
      link.classList.remove('active');
      if (link.dataset.page === pageId) {
        link.classList.add('active');
      }
    });
    window.scrollTo(0, 0);
  }
  // Make navigateTo globally accessible immediately
  window.navigateTo = navigateTo;

  // Nav link click handlers
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      if (link.dataset.page) window.navigateTo(link.dataset.page);
      // Close mobile menu after navigation
      const navLinks = document.querySelector('.nav-links');
      if (navLinks.classList.contains('mobile')) {
        navLinks.classList.remove('mobile');
        navLinks.classList.add('hidden');
        document.getElementById('nav-menu-toggle').setAttribute('aria-expanded', 'false');
      }
    });
  });

  // Hamburger menu toggle
  const navMenuToggle = document.getElementById('nav-menu-toggle');
  const navLinks = document.querySelector('.nav-links');

  if (navMenuToggle && navLinks) {
    navMenuToggle.addEventListener('click', () => {
      const isExpanded = navMenuToggle.getAttribute('aria-expanded') === 'true';
      navMenuToggle.setAttribute('aria-expanded', !isExpanded);

      if (navLinks.classList.contains('mobile')) {
        navLinks.classList.remove('mobile');
        navLinks.classList.add('hidden');
      } else {
        navLinks.classList.add('mobile');
        navLinks.classList.remove('hidden');
      }
    });

    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
      if (
        navLinks.classList.contains('mobile') &&
        !navLinks.contains(e.target) &&
        !navMenuToggle.contains(e.target)
      ) {
        navLinks.classList.remove('mobile');
        navLinks.classList.add('hidden');
        navMenuToggle.setAttribute('aria-expanded', 'false');
      }
    });

    // Close menu on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navLinks.classList.contains('mobile')) {
        navLinks.classList.remove('mobile');
        navLinks.classList.add('hidden');
        navMenuToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Check if navigation items fit and toggle hamburger menu
  function checkNavWidth() {
    if (!navMenuToggle || !navLinks) return;

    if (window.innerWidth < 1020) {
      navMenuToggle.style.display = 'block';
      if (!navLinks.classList.contains('mobile')) {
        navLinks.classList.add('hidden');
      }
    } else {
      navMenuToggle.style.display = 'none';
      navLinks.classList.remove('hidden', 'mobile');
    }
  }

  // Initial check and resize listener
  checkNavWidth();
  window.addEventListener('resize', checkNavWidth);

  // Learn page navigation
  document.querySelectorAll('.learn-nav-item').forEach((item) => {
    item.tabIndex = 0;
    item.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        item.click();
      }
    };
    item.addEventListener('click', () => {
      // Update nav items
      document.querySelectorAll('.learn-nav-item').forEach((i) => i.classList.remove('active'));
      item.classList.add('active');
      document
        .querySelectorAll('.learn-nav-item')
        .forEach((i) => i.setAttribute('aria-current', String(i === item)));
      // Show corresponding section
      document.querySelectorAll('.learn-content > div').forEach((section) => {
        section.classList.add('hidden');
      });
      const targetSection = document.getElementById('section-' + item.dataset.section);
      if (targetSection) {
        targetSection.classList.remove('hidden');
        window.scrollTo(0, 0);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !item.matches(':focus-visible'))
          targetSection.animate(
            [
              { opacity: 0.35, transform: 'translateY(5px)' },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 210, easing: 'cubic-bezier(.18,.8,.24,1)' },
          );
      }
    });
  });

  /**
   * CONFIGURATION & HELPERS
   * Canvas context setup and global configuration constants.
   */

  /** @type {HTMLCanvasElement} The canvas element for rendering */
  const canvas = document.getElementById('simCanvas');
  /** @type {CanvasRenderingContext2D} The 2D rendering context */
  const ctx = canvas.getContext('2d');

  const width = 900,
    height = 560;
  const dpr = Math.max(1.5, window.devicePixelRatio || 1);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);
  // Helper function to convert display coordinates to internal canvas coordinates
  function displayToCanvasCoords(displayX, displayY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;
    return {
      x: (displayX - rect.left) * scaleX,
      y: (displayY - rect.top) * scaleY,
    };
  }

  /**
   * MANAGERS
   * Dedicated managers for specific responsibilities.
   */

  /**
   * EventBus provides a publish-subscribe pattern for decoupled communication.
   * Components can emit events without knowing who listens, and listeners can
   * subscribe to events without knowing who emits them.
   */
  class EventBus {
    constructor() {
      this.#listeners = new Map();
    }

    #listeners;

    /**
     * Subscribes to an event.
     * @param {string} event - Event name
     * @param {Function} callback - Callback function
     * @returns {Function} Unsubscribe function
     */
    on(event, callback) {
      if (!this.#listeners.has(event)) {
        this.#listeners.set(event, []);
      }
      this.#listeners.get(event).push(callback);
      return () => this.off(event, callback);
    }

    /**
     * Unsubscribes from an event.
     * @param {string} event - Event name
     * @param {Function} callback - Callback function
     */
    off(event, callback) {
      const callbacks = this.#listeners.get(event);
      if (callbacks) {
        const index = callbacks.indexOf(callback);
        if (index > -1) callbacks.splice(index, 1);
      }
    }

    /**
     * Emits an event with data.
     * @param {string} event - Event name
     * @param {*} data - Event data
     */
    emit(event, data) {
      const callbacks = this.#listeners.get(event);
      if (callbacks) {
        for (const callback of callbacks) {
          callback(data);
        }
      }
    }

    /**
     * Clears all listeners for an event or all events.
     * @param {string} [event] - Optional event name to clear
     */
    clear(event) {
      if (event) {
        this.#listeners.delete(event);
      } else {
        this.#listeners.clear();
      }
    }
  }

  /**
   * SettingsManager encapsulates all configuration constants.
   * Provides a single source of truth for simulation parameters.
   */
  class SettingsManager {
    static #config = {
      // Simulation Constants
      POPULATION_SIZE: 50,
      PAD: 17,
      SENSES: ['1. Blind', '2. Distance', '3. Sight (X/Y)', '4. Velocity Math', '5. Wall Aware'],

      // Neural Network Constants
      NN_INPUTS: 9,
      NN_HIDDEN: 8,
      NN_OUTPUTS: 2,
      MUTATION_RATE: 0.12,
      MUTATION_AMOUNT: 0.2,

      // Fish Constants
      FISH_MAX_SPEED: 3.5,
      FISH_MAX_FORCE: 0.5,
      FISH_RADIUS: 6.5,
      SAFE_ZONE_PADDING: 40,
      SCORE_SAFE_ZONE: 2,
      SCORE_DANGER_ZONE: 1,

      // Shark Constants
      SHARK_MAX_SPEED: 2.8,
      SHARK_RADIUS: 14,
      SHARK_STEERING_FORCE: 0.12,

      // Brain Visualization Constants
      BRAIN_VIZ_X: 100,
      BRAIN_VIZ_Y: 45,
      BRAIN_VIZ_WIDTH: 80,
      BRAIN_VIZ_HEIGHT: 30,
      NODE_RADIUS: 3,
      WEIGHT_LINE_WIDTH_MULTIPLIER: 3,

      // Display Settings
      SHOW_BRAIN_VIZ: true,
      SHOW_FITNESS_GRAPHS: false,
      SHOW_PARTICLES: true,
    };

    /**
     * Gets a configuration value.
     * @param {string} key - Configuration key
     * @returns {*} Configuration value
     */
    static get(key) {
      return this.#config[key];
    }

    /**
     * Sets a configuration value.
     * @param {string} key - Configuration key
     * @param {*} value - New value
     * @returns {boolean} Success status
     */
    static set(key, value) {
      if (this.#config.hasOwnProperty(key)) {
        this.#config[key] = value;
        return true;
      }
      return false;
    }

    /**
     * Gets all configuration.
     * @returns {Object} Configuration object
     */
    static getAll() {
      return {
        ...this.#config,
      };
    }
  }

  /**
   * StatisticsManager tracks generation and score statistics.
   * Provides centralized statistics tracking and querying.
   */
  class StatisticsManager {
    constructor() {
      this.#generation = 1;
      this.#bestHistoricalScore = 0;
      this.#currentBestScore = 0;
      this.#fitnessHistory = [];
      this.#averageFitnessHistory = [];
      this.#aliveCountHistory = [];
      this.#generationStartTime = performance.now();
      this.#generationDuration = 0;
    }

    #generation;
    #bestHistoricalScore;
    #currentBestScore;
    #fitnessHistory;
    #averageFitnessHistory;
    #aliveCountHistory;
    #generationStartTime;
    #generationDuration;

    /**
     * Gets the current generation number.
     * @returns {number} Generation
     */
    get generation() {
      return this.#generation;
    }

    /**
     * Gets the best historical score.
     * @returns {number} Best score
     */
    get bestHistoricalScore() {
      return this.#bestHistoricalScore;
    }

    /**
     * Gets the current best score.
     * @returns {number} Current best score
     */
    get currentBestScore() {
      return this.#currentBestScore;
    }

    /**
     * Gets the fitness history array.
     * @returns {number[]} Fitness history
     */
    get fitnessHistory() {
      return this.#fitnessHistory;
    }

    /**
     * Gets the average fitness history array.
     * @returns {number[]} Average fitness history
     */
    get averageFitnessHistory() {
      return this.#averageFitnessHistory;
    }

    /**
     * Gets the alive count history array.
     * @returns {number[]} Alive count history
     */
    get aliveCountHistory() {
      return this.#aliveCountHistory;
    }

    /**
     * Gets the current generation duration in seconds.
     * @returns {number} Generation duration
     */
    get generationDuration() {
      return this.#generationDuration;
    }

    /**
     * Gets the current elapsed time for the ongoing generation in seconds.
     * @returns {number} Current elapsed time
     */
    getCurrentGenerationDuration() {
      return (performance.now() - this.#generationStartTime) / 1000;
    }

    /**
     * Resets all statistics to initial values.
     */
    reset() {
      this.#generation = 1;
      this.#bestHistoricalScore = 0;
      this.#currentBestScore = 0;
      this.#fitnessHistory = [];
      this.#averageFitnessHistory = [];
      this.#aliveCountHistory = [];
      this.#generationStartTime = performance.now();
      this.#generationDuration = 0;
    }

    /**
     * Increments the generation counter.
     */
    incrementGeneration() {
      this.#generationDuration = (performance.now() - this.#generationStartTime) / 1000;
      this.#generationStartTime = performance.now();
      this.#generation++;
    }

    /**
     * Updates the best historical score if the provided score is higher.
     * @param {number} score - Score to check
     */
    updateBestHistoricalScore(score) {
      this.#bestHistoricalScore = Math.max(this.#bestHistoricalScore, score);
    }

    /**
     * Updates the current best score if the provided score is higher.
     * @param {number} score - Score to check
     */
    updateCurrentBestScore(score) {
      this.#currentBestScore = Math.max(this.#currentBestScore, score);
    }

    /**
     * Resets the current best score (called on new generation).
     */
    resetCurrentBestScore() {
      this.#currentBestScore = 0;
    }

    /**
     * Records generation statistics at the end of a generation.
     * @param {number} averageFitness - Average fitness of the generation
     * @param {number} aliveCount - Number of fish alive at end
     */
    recordGenerationStats(averageFitness, aliveCount) {
      this.#fitnessHistory.push(this.#currentBestScore);
      this.#averageFitnessHistory.push(averageFitness);
      this.#aliveCountHistory.push(aliveCount);

      // Keep history limited to last 100 generations
      if (this.#fitnessHistory.length > 100) {
        this.#fitnessHistory.shift();
        this.#averageFitnessHistory.shift();
        this.#aliveCountHistory.shift();
      }
    }

    /**
     * Gets statistics for a specific generation.
     * @param {number} gen - Generation number (relative to current, 0 = current)
     * @returns {Object|null} Generation stats or null if not available
     */
    getGenerationStats(gen) {
      const index = this.#fitnessHistory.length - 1 - gen;
      if (index < 0 || index >= this.#fitnessHistory.length) return null;
      return {
        bestFitness: this.#fitnessHistory[index],
        averageFitness: this.#averageFitnessHistory[index],
        aliveCount: this.#aliveCountHistory[index],
        generation: this.#generation - gen,
      };
    }
  }

  /**
   * GraphManager handles brain visualization and fitness graph rendering.
   * Responsible for drawing neural network weight connections, nodes, and statistics graphs.
   */
  class GraphManager {
    constructor(canvasContext) {
      this.#ctx = canvasContext;
      this.#tooltipData = null;
      this.#tooltipPosition = {
        x: 0,
        y: 0,
      };
      this.#nodePositions = new Map();
      this.#connectionPositions = new Map();
      this.#hoveredNode = null;
      this.#hoveredConnection = null;
      this.#animationTime = 0;
    }

    #ctx;
    #tooltipData;
    #tooltipPosition;
    #nodePositions;
    #connectionPositions;
    #hoveredNode;
    #hoveredConnection;
    #animationTime;

    /**
     * Updates animation time for smooth transitions.
     */
    updateAnimation() {
      this.#animationTime += 0.05;
    }

    /**
     * Draws a neural network visualization with animations and interactivity.
     * @param {NeuralNetwork} brain - The neural network to visualize
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {number} w - Width
     * @param {number} h - Height
     */
    drawBrain(brain, x, y, w, h) {
      if (!brain || !this.#ctx) return;

      this.#nodePositions.clear();
      this.#connectionPositions.clear();
      this.updateAnimation();

      const iSpacing = h / (brain.inputNodes + 1);
      const hSpacing = h / (brain.hiddenNodes + 1);
      const oSpacing = h / brain.outputNodes;
      const NODE_RADIUS = SettingsManager.get('NODE_RADIUS');
      const WEIGHT_LINE_WIDTH_MULTIPLIER = SettingsManager.get('WEIGHT_LINE_WIDTH_MULTIPLIER');

      this.#ctx.lineCap = 'round';

      // Draw weight connections with animation
      for (let i = 0; i < brain.hiddenNodes; i++) {
        for (let j = 0; j < brain.inputNodes + 1; j++) {
          const weight = brain.getWeightIH(i, j) ?? 0;
          const x1 = x,
            y1 = y + j * iSpacing;
          const x2 = x + w / 2,
            y2 = y + i * hSpacing;
          const connId = 'IH-' + i + '-' + j;
          this.#connectionPositions.set(connId, {
            x1,
            y1,
            x2,
            y2,
            weight,
            type: 'IH',
            i,
            j,
          });
          this.#drawWeightAnimated(weight, x1, y1, x2, y2, WEIGHT_LINE_WIDTH_MULTIPLIER, connId);
        }
      }

      for (let i = 0; i < brain.outputNodes; i++) {
        for (let j = 0; j < brain.hiddenNodes + 1; j++) {
          const weight = brain.getWeightHO(i, j) ?? 0;
          const x1 = x + w / 2,
            y1 = y + j * hSpacing;
          const x2 = x + w,
            y2 = y + i * oSpacing + h / 2 - oSpacing / 2;
          const connId = 'HO-' + i + '-' + j;
          this.#connectionPositions.set(connId, {
            x1,
            y1,
            x2,
            y2,
            weight,
            type: 'HO',
            i,
            j,
          });
          this.#drawWeightAnimated(weight, x1, y1, x2, y2, WEIGHT_LINE_WIDTH_MULTIPLIER, connId);
        }
      }

      // Draw input nodes with activation colors
      for (let j = 0; j < brain.inputNodes; j++) {
        const activation = brain.inputActivations[j] || 0;
        const nx = x,
          ny = y + j * iSpacing;
        this.#nodePositions.set('input-' + j, {
          x: nx,
          y: ny,
          activation,
          type: 'input',
          index: j,
        });
        this.#drawNodeAnimated(nx, ny, NODE_RADIUS, activation, 'input');
      }
      // Draw bias node
      this.#nodePositions.set('bias-input', {
        x: x,
        y: y + brain.inputNodes * iSpacing,
        activation: 1,
        type: 'bias',
        index: -1,
      });
      this.#drawNodeAnimated(x, y + brain.inputNodes * iSpacing, NODE_RADIUS, 1, 'bias');

      // Draw hidden nodes with activation colors
      for (let j = 0; j < brain.hiddenNodes; j++) {
        const activation = brain.hiddenActivations[j] || 0;
        const nx = x + w / 2,
          ny = y + j * hSpacing;
        this.#nodePositions.set('hidden-' + j, {
          x: nx,
          y: ny,
          activation,
          type: 'hidden',
          index: j,
        });
        this.#drawNodeAnimated(nx, ny, NODE_RADIUS, activation, 'hidden');
      }
      // Draw bias node
      this.#nodePositions.set('bias-hidden', {
        x: x + w / 2,
        y: y + brain.hiddenNodes * hSpacing,
        activation: 1,
        type: 'bias',
        index: -1,
      });
      this.#drawNodeAnimated(x + w / 2, y + brain.hiddenNodes * hSpacing, NODE_RADIUS, 1, 'bias');

      // Draw output nodes with activation colors
      for (let j = 0; j < brain.outputNodes; j++) {
        const activation = brain.outputActivations[j] || 0;
        const nx = x + w,
          ny = y + j * oSpacing + h / 2 - oSpacing / 2;
        this.#nodePositions.set('output-' + j, {
          x: nx,
          y: ny,
          activation,
          type: 'output',
          index: j,
        });
        this.#drawNodeAnimated(nx, ny, NODE_RADIUS, activation, 'output');
      }

      // Draw live value labels
      this.#drawLiveValues(brain, x, y, w, h, iSpacing, hSpacing, oSpacing);
    }

    /**
     * Draws a weight connection line with animation.
     * @private
     */
    #drawWeightAnimated(weight, x1, y1, x2, y2, multiplier, connId) {
      const isHovered = this.#hoveredConnection === connId;
      const pulse = Math.sin(this.#animationTime * 2) * 0.1 + 0.9;
      const baseWidth = Math.abs(weight) * multiplier;
      const lineWidth = isHovered ? baseWidth * 1.5 : baseWidth * pulse;

      const alpha = isHovered ? 0.9 : 0.4 + Math.abs(weight) * 0.3;
      const color = weight > 0 ? 'rgba(0, 255, 100, ' + alpha + ')' : 'rgba(255, 50, 50, ' + alpha + ')';

      this.#ctx.lineWidth = Math.max(0.5, lineWidth);
      this.#ctx.strokeStyle = color;
      this.#ctx.beginPath();
      this.#ctx.moveTo(x1, y1);
      this.#ctx.lineTo(x2, y2);
      this.#ctx.stroke();

      if (isHovered) {
        this.#ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        this.#ctx.lineWidth = lineWidth + 1;
        this.#ctx.stroke();
      }
    }

    /**
     * Draws a neuron node with activation-based coloring and animation.
     * @private
     */
    #drawNodeAnimated(nx, ny, radius, activation, type) {
      const isHovered =
        this.#hoveredNode &&
        this.#hoveredNode.type === type &&
        this.#hoveredNode.index === (type === 'bias' ? -1 : this.#getNodeIndex(nx, ny, type));

      const pulse = Math.sin(this.#animationTime * 3 + activation * 2) * 0.1 + 0.9;
      const displayRadius = isHovered ? radius * 1.3 : radius * pulse;

      // Color based on activation (positive = green, negative = red, zero = white)
      let color;
      if (type === 'bias') {
        color = 'rgba(150, 150, 150, 0.9)';
      } else {
        const intensity = Math.abs(activation);
        if (activation > 0) {
          color =
            'rgba(' +
            Math.floor(255 - intensity * 200) +
            ', ' +
            Math.floor(200 + intensity * 55) +
            ', ' +
            Math.floor(100 + intensity * 100) +
            ', 0.9)';
        } else {
          color =
            'rgba(' +
            Math.floor(200 + intensity * 55) +
            ', ' +
            Math.floor(100 - intensity * 50) +
            ', ' +
            Math.floor(100 - intensity * 50) +
            ', 0.9)';
        }
      }

      this.#ctx.fillStyle = color;
      this.#ctx.beginPath();
      this.#ctx.arc(nx, ny, displayRadius, 0, Math.PI * 2);
      this.#ctx.fill();

      // Glow effect for high activations
      if (Math.abs(activation) > 0.5) {
        this.#ctx.shadowColor = activation > 0 ? 'rgba(0, 255, 100, 0.5)' : 'rgba(255, 50, 50, 0.5)';
        this.#ctx.shadowBlur = 10 * Math.abs(activation);
        this.#ctx.fill();
        this.#ctx.shadowBlur = 0;
      }

      // Highlight on hover
      if (isHovered) {
        this.#ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        this.#ctx.lineWidth = 2;
        this.#ctx.stroke();
      }
    }

    /**
     * Gets node index from position.
     * @private
     */
    #getNodeIndex(nx, ny, type) {
      for (const [key, pos] of this.#nodePositions) {
        if (pos.type === type && Math.abs(pos.x - nx) < 1 && Math.abs(pos.y - ny) < 1) {
          return pos.index;
        }
      }
      return 0;
    }

    /**
     * Draws live value labels for neurons.
     * @private
     */
    #drawLiveValues(brain, x, y, w, h, iSpacing, hSpacing, oSpacing) {
      this.#ctx.font = '9px monospace';
      this.#ctx.textAlign = 'left';
      this.#ctx.textBaseline = 'middle';

      // Input values
      for (let j = 0; j < brain.inputNodes; j++) {
        const val = brain.inputActivations[j] || 0;
        this.#ctx.fillStyle = val > 0 ? '#90ff90' : val < 0 ? '#ff9090' : '#aaaaaa';
        this.#ctx.fillText(val.toFixed(2), x - 25, y + j * iSpacing);
      }

      // Hidden values
      for (let j = 0; j < brain.hiddenNodes; j++) {
        const val = brain.hiddenActivations[j] || 0;
        this.#ctx.fillStyle = val > 0 ? '#90ff90' : val < 0 ? '#ff9090' : '#aaaaaa';
        this.#ctx.fillText(val.toFixed(2), x + w / 2 + 8, y + j * hSpacing);
      }

      // Output values
      for (let j = 0; j < brain.outputNodes; j++) {
        const val = brain.outputActivations[j] || 0;
        this.#ctx.fillStyle = val > 0 ? '#90ff90' : val < 0 ? '#ff9090' : '#aaaaaa';
        this.#ctx.fillText(val.toFixed(2), x + w + 8, y + j * oSpacing + h / 2 - oSpacing / 2);
      }
    }

    /**
     * Draws a fitness graph showing best and average fitness over generations.
     * @param {StatisticsManager} stats - Statistics manager with data
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {number} w - Width
     * @param {number} h - Height
     */
    drawFitnessGraph(stats, x, y, w, h) {
      if (!this.#ctx) return;
      const fitnessHistory = stats.fitnessHistory;
      const avgFitnessHistory = stats.averageFitnessHistory;

      if (fitnessHistory.length < 2) return;

      // Background
      this.#ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      this.#ctx.fillRect(x, y, w, h);
      this.#ctx.strokeStyle = '#444';
      this.#ctx.strokeRect(x, y, w, h);

      // Calculate scales
      const maxFitness = Math.max(...fitnessHistory, ...avgFitnessHistory);
      const minFitness = Math.min(...avgFitnessHistory);
      const range = maxFitness - minFitness || 1;

      // Draw grid lines
      this.#ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      this.#ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const lineY = y + (h / 4) * i;
        this.#ctx.beginPath();
        this.#ctx.moveTo(x, lineY);
        this.#ctx.lineTo(x + w, lineY);
        this.#ctx.stroke();
      }

      // Draw average fitness line (blue)
      this.#ctx.strokeStyle = '#4a90d9';
      this.#ctx.lineWidth = 2;
      this.#ctx.beginPath();
      for (let i = 0; i < avgFitnessHistory.length; i++) {
        const px = x + (i / (avgFitnessHistory.length - 1)) * w;
        const py = y + h - ((avgFitnessHistory[i] - minFitness) / range) * h;
        if (i === 0) this.#ctx.moveTo(px, py);
        else this.#ctx.lineTo(px, py);
      }
      this.#ctx.stroke();

      // Draw best fitness line (green)
      this.#ctx.strokeStyle = '#5cb85c';
      this.#ctx.lineWidth = 2;
      this.#ctx.beginPath();
      for (let i = 0; i < fitnessHistory.length; i++) {
        const px = x + (i / (fitnessHistory.length - 1)) * w;
        const py = y + h - ((fitnessHistory[i] - minFitness) / range) * h;
        if (i === 0) this.#ctx.moveTo(px, py);
        else this.#ctx.lineTo(px, py);
      }
      this.#ctx.stroke();

      // Labels
      this.#ctx.fillStyle = '#888';
      this.#ctx.font = '10px sans-serif';
      this.#ctx.fillText('Best', x + 5, y + 12);
      this.#ctx.fillStyle = '#5cb85c';
      this.#ctx.fillText('Avg', x + 5, y + 24);
      this.#ctx.fillStyle = '#4a90d9';
    }

    /**
     * Draws a population statistics graph showing alive count over generations.
     * @param {StatisticsManager} stats - Statistics manager with data
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {number} w - Width
     * @param {number} h - Height
     */
    drawPopulationGraph(stats, x, y, w, h) {
      if (!this.#ctx) return;
      const aliveHistory = stats.aliveCountHistory;
      const POPULATION_SIZE = SettingsManager.get('POPULATION_SIZE');

      if (aliveHistory.length < 2) return;

      // Background
      this.#ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      this.#ctx.fillRect(x, y, w, h);
      this.#ctx.strokeStyle = '#444';
      this.#ctx.strokeRect(x, y, w, h);

      // Draw alive count line (orange)
      this.#ctx.strokeStyle = '#f0ad4e';
      this.#ctx.lineWidth = 2;
      this.#ctx.beginPath();
      for (let i = 0; i < aliveHistory.length; i++) {
        const px = x + (i / (aliveHistory.length - 1)) * w;
        const py = y + h - (aliveHistory[i] / POPULATION_SIZE) * h;
        if (i === 0) this.#ctx.moveTo(px, py);
        else this.#ctx.lineTo(px, py);
      }
      this.#ctx.stroke();

      // Label
      this.#ctx.fillStyle = '#f0ad4e';
      this.#ctx.font = '10px sans-serif';
      this.#ctx.fillText('Alive', x + 5, y + 12);
    }

    /**
     * Updates tooltip data for interactive graphs.
     * @param {Object} data - Tooltip data
     * @param {number} x - X position
     * @param {number} y - Y position
     */
    setTooltip(data, x, y) {
      this.#tooltipData = data;
      this.#tooltipPosition = {
        x,
        y,
      };
    }

    /**
     * Draws the tooltip if data is available.
     */
    drawTooltip() {
      if (!this.#tooltipData || !this.#ctx) return;

      const { x, y } = this.#tooltipPosition;
      const padding = 8;
      const lineHeight = 14;

      this.#ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
      this.#ctx.strokeStyle = '#666';
      this.#ctx.lineWidth = 1;

      let text = '';
      for (const [key, value] of Object.entries(this.#tooltipData)) {
        text += `${key}: ${value}\n`;
      }

      const lines = text.trim().split('\n');
      const textWidth = Math.max(...lines.map((l) => this.#ctx.measureText(l).width));
      const tooltipHeight = lines.length * lineHeight + padding * 2;
      const tooltipWidth = textWidth + padding * 2;

      this.#ctx.fillRect(x, y, tooltipWidth, tooltipHeight);
      this.#ctx.strokeRect(x, y, tooltipWidth, tooltipHeight);

      this.#ctx.fillStyle = '#fff';
      this.#ctx.font = '11px sans-serif';
      lines.forEach((line, i) => {
        this.#ctx.fillText(line, x + padding, y + padding + (i + 1) * lineHeight - 3);
      });
    }

    /**
     * Clears tooltip data.
     */
    clearTooltip() {
      this.#tooltipData = null;
    }

    /**
     * Handles mouse move for hover detection.
     * @param {number} mouseX - Mouse X position
     * @param {number} mouseY - Mouse Y position
     */
    handleMouseMove(mouseX, mouseY) {
      this.#hoveredNode = null;
      this.#hoveredConnection = null;

      // Check node hover
      for (const [key, node] of this.#nodePositions) {
        const dist = Math.sqrt((mouseX - node.x) ** 2 + (mouseY - node.y) ** 2);
        if (dist < 8) {
          this.#hoveredNode = {
            type: node.type,
            index: node.index,
            activation: node.activation,
          };
          this.#tooltipPosition = {
            x: mouseX + 10,
            y: mouseY + 10,
          };
          this.#tooltipData = {
            Type: node.type.toUpperCase(),
            Index: node.index === -1 ? 'Bias' : node.index,
            Activation: node.activation.toFixed(3),
          };
          return;
        }
      }

      // Check connection hover
      for (const [key, conn] of this.#connectionPositions) {
        const dist = this.#pointToLineDistance(mouseX, mouseY, conn.x1, conn.y1, conn.x2, conn.y2);
        if (dist < 3) {
          this.#hoveredConnection = key;
          this.#tooltipPosition = {
            x: mouseX + 10,
            y: mouseY + 10,
          };
          this.#tooltipData = {
            Type: conn.type === 'IH' ? 'Input→Hidden' : 'Hidden→Output',
            Weight: conn.weight.toFixed(3),
            Source: conn.type === 'IH' ? 'Input ' + conn.j : 'Hidden ' + conn.j,
            Target: conn.type === 'IH' ? 'Hidden ' + conn.i : 'Output ' + conn.i,
          };
          return;
        }
      }

      this.clearTooltip();
    }

    /**
     * Calculates distance from point to line segment.
     * @private
     */
    #pointToLineDistance(px, py, x1, y1, x2, y2) {
      const A = px - x1;
      const B = py - y1;
      const C = x2 - x1;
      const D = y2 - y1;

      const dot = A * C + B * D;
      const lenSq = C * C + D * D;
      let param = -1;
      if (lenSq !== 0) param = dot / lenSq;

      let xx, yy;

      if (param < 0) {
        xx = x1;
        yy = y1;
      } else if (param > 1) {
        xx = x2;
        yy = y2;
      } else {
        xx = x1 + param * C;
        yy = y1 + param * D;
      }

      const dx = px - xx;
      const dy = py - yy;
      return Math.sqrt(dx * dx + dy * dy);
    }
  }

  /**
   * UIManager handles all DOM updates and UI state.
   * Responsible for updating statistics displays and level information.
   */
  class UIManager {
    constructor() {
      this.#statGen = document.getElementById('stat-gen');
      this.#aliveStat = document.getElementById('stat-alive');
      this.#levelNum = document.getElementById('level-num');
      this.#levelDesc = document.getElementById('level-desc');
      this.#introScreen = document.getElementById('intro-screen');
      this.#simUi = document.getElementById('sim-ui');
      this.#statFps = document.getElementById('stat-fps');
      this.#btnPause = document.getElementById('btn-pause');
      this.#btnSpeed = document.getElementById('btn-speed');
      this.#btnHelp = document.getElementById('btn-help');
      this.#helpOverlay = document.getElementById('help-overlay');
      this.#statsOverlay = document.getElementById('stats-overlay');
      this.#genStatsContent = document.getElementById('gen-stats-content');
      this.#btnCloseHelp = document.getElementById('btn-close-help');
    }

    #statGen;
    #aliveStat;
    #levelNum;
    #levelDesc;
    #introScreen;
    #simUi;
    #statFps;
    #btnPause;
    #btnSpeed;
    #btnHelp;
    #helpOverlay;
    #statsOverlay;
    #genStatsContent;
    #btnCloseHelp;

    /**
     * Updates the statistics display.
     * @param {number} generation - Current generation
     * @param {number} bestHistoricalScore - Best all-time score
     * @param {number} aliveCount - Number of alive fish
     * @param {number} currentLevel - Current sensory level
     */
    updateStatistics(generation, bestHistoricalScore, aliveCount, currentLevel) {
      if (this.#statGen)
        this.#statGen.textContent = `Generation: ${generation} | Best All-Time: ${bestHistoricalScore}`;

      if (this.#aliveStat) {
        const POPULATION_SIZE = SettingsManager.get('POPULATION_SIZE');
        this.#aliveStat.textContent = `${aliveCount} / ${POPULATION_SIZE} ALIVE`;
        this.#aliveStat.className = aliveCount > 10 ? '' : 'danger-text';
      }

      if (this.#levelNum) this.#levelNum.textContent = currentLevel;

      if (this.#levelDesc) {
        const SENSES = SettingsManager.get('SENSES');
        this.#levelDesc.textContent = SENSES[currentLevel - 1] ?? 'Unknown';
      }
    }

    /**
     * Shows the simulation UI and hides the intro screen with smooth transition.
     */
    showSimulationUI() {
      if (this.#introScreen) {
        this.#introScreen.classList.add('hidden');
        setTimeout(() => {
          this.#introScreen.style.display = 'none';
        }, 500);
      }
      if (this.#simUi) {
        this.#simUi.classList.remove('hidden');
        this.#simUi.style.display = 'block';
      }
    }

    /**
     * Updates the FPS display.
     * @param {number} fps - Current FPS
     */
    updateFPS(fps) {
      if (this.#statFps && fps) this.#statFps.textContent = fps + ' FPS';
    }

    /**
     * Updates the pause button text.
     * @param {boolean} isPaused - Whether simulation is paused
     */
    updatePauseButton(isPaused) {
      if (this.#btnPause) this.#btnPause.textContent = isPaused ? '▶  Resume' : '❚❚  Pause';
    }

    /**
     * Updates the speed button text.
     * @param {number} speed - Current speed multiplier
     */
    updateSpeedButton(speed) {
      document
        .querySelectorAll('[data-speed]')
        .forEach((b) => b.classList.toggle('chosen', Number(b.dataset.speed) === speed));
    }

    /**
     * Toggles the help overlay.
     */
    toggleHelp() {
      if (this.#helpOverlay) {
        const isVisible = this.#helpOverlay.classList.contains('visible');
        if (isVisible) {
          this.#helpOverlay.classList.remove('visible');
          setTimeout(() => {
            this.#helpOverlay.style.display = 'none';
          }, 300);
        } else {
          this.#helpOverlay.style.display = 'block';
          requestAnimationFrame(() => {
            this.#helpOverlay.classList.add('visible');
          });
        }
      }
    }

    /**
     * Toggles the statistics overlay.
     */
    toggleStats() {
      if (this.#statsOverlay) {
        const isVisible = this.#statsOverlay.classList.contains('visible');
        if (isVisible) {
          this.#statsOverlay.classList.remove('visible');
        } else {
          this.#statsOverlay.classList.add('visible');
        }
      }
    }

    /**
     * Updates the generation statistics content with live data.
     * @param {StatisticsManager} stats - Statistics manager
     * @param {number} aliveCount - Current alive count
     * @param {number} currentBestScore - Current best score
     */
    updateGenerationStats(stats, aliveCount, currentBestScore) {
      if (!this.#genStatsContent) return;

      const POPULATION_SIZE = SettingsManager.get('POPULATION_SIZE');
      const deadCount = POPULATION_SIZE - aliveCount;
      const currentDuration = stats.getCurrentGenerationDuration?.() ?? 0;

      this.#genStatsContent.innerHTML = `
		Generation: ${stats.generation ?? 0}<br>
		Time Elapsed: ${currentDuration.toFixed(1)}s<br>
		Alive: ${aliveCount ?? 0}<br>
		Dead: ${deadCount ?? 0}<br>
		Population: ${POPULATION_SIZE ?? 0}<br>
		Current Best: ${(currentBestScore ?? 0).toFixed(1)}<br>
		All-Time Best: ${(stats.bestHistoricalScore ?? 0).toFixed(1)}
	`;
    }

    /**
     * Gets the pause button element.
     * @returns {HTMLElement|null} Pause button
     */
    get pauseButton() {
      return this.#btnPause;
    }

    /**
     * Gets the speed button element.
     * @returns {HTMLElement|null} Speed button
     */
    get speedButton() {
      return this.#btnSpeed;
    }

    /**
     * Gets the help button element.
     * @returns {HTMLElement|null} Help button
     */
    get helpButton() {
      return this.#btnHelp;
    }

    /**
     * Gets the close help button element.
     * @returns {HTMLElement|null} Close help button
     */
    get closeHelpButton() {
      return this.#btnCloseHelp;
    }
  }

  /**
   * InputManager handles all user input and event listeners.
   * Responsible for button clicks, keyboard shortcuts, and user interactions.
   */
  class InputManager {
    constructor(eventBus, uiManager, animationManager, statisticsManager) {
      this.#eventBus = eventBus;
      this.#uiManager = uiManager;
      this.#animationManager = animationManager;
      this.#statisticsManager = statisticsManager;
      this.#setupEventListeners();
    }

    #eventBus;
    #uiManager;
    #animationManager;
    #statisticsManager;

    /**
     * Sets up DOM event listeners.
     * @private
     */
    #setupEventListeners() {
      document.addEventListener('DOMContentLoaded', () => {
        const btnBegin = document.getElementById('btn-begin');
        if (btnBegin) {
          btnBegin.addEventListener('click', () => {
            this.#eventBus.emit('simulation:start');
          });
        }

        const btnPlus = document.getElementById('btn-plus');
        if (btnPlus) {
          btnPlus.addEventListener('click', () => {
            this.#eventBus.emit('level:increment');
          });
        }

        const btnMinus = document.getElementById('btn-minus');
        if (btnMinus) {
          btnMinus.addEventListener('click', () => {
            this.#eventBus.emit('level:decrement');
          });
        }

        // New button listeners
        const btnPause = this.#uiManager.pauseButton;
        if (btnPause) {
          btnPause.addEventListener('click', () => {
            this.#animationManager.togglePause();
            this.#uiManager.updatePauseButton(this.#animationManager.isPaused);
          });
        }

        const btnRestart = document.getElementById('btn-restart');
        if (btnRestart) {
          btnRestart.addEventListener('click', () => {
            this.#eventBus.emit('simulation:restart');
          });
        }

        const btnFullscreen = document.getElementById('btn-fullscreen');
        if (btnFullscreen) {
          btnFullscreen.addEventListener('click', () => {
            if (!document.fullscreenElement) {
              document.documentElement.requestFullscreen().catch((err) => {
                console.log(`Error attempting to enable fullscreen: ${err.message}`);
              });
            } else {
              document.exitFullscreen();
            }
          });
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
          // Ignore if typing in an input field
          if (
            !document.getElementById('page-simulation').classList.contains('active') ||
            e.target.tagName === 'INPUT' ||
            e.target.tagName === 'TEXTAREA'
          )
            return;

          switch (e.key) {
            case ' ':
              e.preventDefault();
              this.#animationManager.togglePause();
              this.#uiManager.updatePauseButton(this.#animationManager.isPaused);
              break;
            case '1':
              this.#animationManager.setSpeed(1);
              this.#uiManager.updateSpeedButton(1);
              break;
            case '2':
              this.#animationManager.setSpeed(2);
              this.#uiManager.updateSpeedButton(2);
              break;
            case '3':
              this.#animationManager.setSpeed(4);
              this.#uiManager.updateSpeedButton(4);
              break;
            case '+':
            case '=':
              this.#eventBus.emit('level:increment');
              break;
            case '-':
            case '_':
              this.#eventBus.emit('level:decrement');
              break;
            case 's':
            case 'S':
              document.querySelector('.stats').toggleAttribute('hidden');
              break;
            case 'g':
            case 'G':
              document.getElementById('setting-fitness-graphs').click();
              break;
          }
        });
      });
    }
  }

  /**
   * AnimationManager handles the game loop and frame updates.
   * Responsible for requestAnimationFrame, timing, pause, and speed control.
   *
   * Uses a fixed timestep approach for consistent physics simulation regardless of frame rate.
   * Accumulates delta time and updates in fixed increments to maintain simulation stability.
   */
  class AnimationManager {
    /**
     * Creates a new AnimationManager with the specified update callback.
     * @constructor
     * @param {Function} updateCallback - Function to call each frame update
     * @private
     */
    constructor(updateCallback) {
      this.#updateCallback = updateCallback;
      this.#isRunning = false;
      this.#isPaused = false;
      this.#speed = 1;
      this.#lastFrameTime = 0;
      this.#accumulatedTime = 0;
      this.#targetFrameTime = 1000 / 60;
    }

    #updateCallback;
    #isRunning;
    #isPaused;
    #speed;
    #animationId = null;
    #lastFrameTime;
    #accumulatedTime;
    #targetFrameTime;

    /**
     * Gets the current speed multiplier.
     * @returns {number} Speed (1, 2, or 4)
     */
    get speed() {
      return this.#speed;
    }

    /**
     * Gets whether the animation is paused.
     * @returns {boolean} Paused state
     */
    get isPaused() {
      return this.#isPaused;
    }

    /**
     * Starts the animation loop.
     */
    start() {
      if (this.#isRunning) return;
      this.#isRunning = true;
      this.#lastFrameTime = performance.now();
      this.#loop();
    }

    /**
     * Stops the animation loop.
     */
    stop() {
      this.#isRunning = false;
      if (this.#animationId) {
        cancelAnimationFrame(this.#animationId);
        this.#animationId = null;
      }
    }

    /**
     * Toggles pause state.
     */
    togglePause() {
      this.#isPaused = !this.#isPaused;
      if (!this.#isPaused) {
        this.#lastFrameTime = performance.now();
      }
    }

    /**
     * Sets the speed multiplier (1, 2, or 4).
     * @param {number} speed - Speed multiplier
     */
    setSpeed(speed) {
      this.#speed = Math.max(1, Math.min(4, speed));
    }

    /**
     * Cycles through speed options (1x, 2x, 4x).
     */
    cycleSpeed() {
      if (this.#speed === 1) this.#speed = 2;
      else if (this.#speed === 2) this.#speed = 4;
      else this.#speed = 1;
    }

    /**
     * Main animation loop with delta time and speed control.
     * @private
     */
    #loop() {
      if (!this.#isRunning) return;

      const currentTime = performance.now();
      const deltaTime = currentTime - this.#lastFrameTime;
      this.#lastFrameTime = currentTime;
      if (!this.#isPaused) {
        this.#accumulatedTime += Math.min(deltaTime, 100) * this.#speed;

        // Update multiple times if speed > 1
        while (this.#accumulatedTime >= this.#targetFrameTime) {
          this.#updateCallback(this.#accumulatedTime < 2 * this.#targetFrameTime);
          this.#accumulatedTime -= this.#targetFrameTime;
        }
      }

      this.#animationId = requestAnimationFrame(() => this.#loop());
    }
  }

  /**
   * PerformanceMonitor tracks performance metrics.
   * Provides FPS monitoring and performance statistics.
   *
   * Calculates FPS by counting frames over a 1-second interval.
   * This provides a smoothed average rather than instantaneous values.
   */
  class PerformanceMonitor {
    /**
     * Creates a new PerformanceMonitor.
     * @constructor
     * @private
     */
    constructor() {
      this.#frameCount = 0;
      this.#lastTime = performance.now();
      this.#fps = 0;
    }

    #frameCount;
    #lastTime;
    #fps;

    /**
     * Updates the performance monitor.
     * Should be called once per frame.
     */
    update() {
      this.#frameCount++;
      const currentTime = performance.now();
      const elapsed = currentTime - this.#lastTime;

      if (elapsed >= 1000) {
        this.#fps = Math.round((this.#frameCount * 1000) / elapsed);
        this.#frameCount = 0;
        this.#lastTime = currentTime;
      }
    }

    /**
     * Gets the current FPS.
     * @returns {number} FPS
     */
    get fps() {
      return this.#fps;
    }
  }

  /**
   * ParticleManager handles particle effects for visual feedback.
   * Creates and updates particles for events like fish being eaten.
   *
   * Uses a write-index optimization for particle updates to avoid the O(n) cost of array.splice when removing dead particles.
   */
  class ParticleManager {
    /**
     * Creates a new ParticleManager.
     * @constructor
     * @private
     */
    constructor() {
      this.#particles = [];
    }

    #particles;

    /**
     * Emits particles at a position.
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {string} color - Particle color
     * @param {number} count - Number of particles
     * @param {number} speed - Particle speed
     */
    emit(x, y, color, count = 10, speed = 2) {
      for (let i = 0; i < count; i++) {
        const angle = random(0, Math.PI * 2);
        const vel = random(speed * 0.5, speed);
        this.#particles.push({
          x,
          y,
          vx: Math.cos(angle) * vel,
          vy: Math.sin(angle) * vel,
          life: 1,
          decay: random(0.02, 0.05),
          size: random(2, 5),
          color,
        });
      }
    }

    /**
     * Updates all particles.
     */
    update() {
      let writeIndex = 0;
      for (let i = 0; i < this.#particles.length; i++) {
        const p = this.#particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.98;
        p.vy *= 0.98;
        p.life -= p.decay;
        if (p.life > 0) {
          this.#particles[writeIndex++] = p;
        }
      }
      this.#particles.length = writeIndex;
    }

    /**
     * Renders all particles.
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     */
    draw(ctx) {
      if (!ctx) return;
      for (const p of this.#particles) {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    /**
     * Gets the number of active particles.
     * @returns {number} Particle count
     */
    get count() {
      return this.#particles.length;
    }
  }

  /**
   * BrainSerializer handles serialization and deserialization of neural networks.
   * Provides save/load functionality for brain states.
   */
  class BrainSerializer {
    /**
     * Serializes a neural network to a JSON string.
     * @param {NeuralNetwork} brain - The neural network to serialize
     * @returns {string} JSON string representation
     */
    static serialize(brain) {
      const data = {
        inputNodes: brain.inputNodes,
        hiddenNodes: brain.hiddenNodes,
        outputNodes: brain.outputNodes,
        weightsIH: [],
        weightsHO: [],
      };

      for (let i = 0; i < brain.hiddenNodes; i++) {
        const row = [];
        for (let j = 0; j < brain.inputNodes + 1; j++) {
          row.push(brain.getWeightIH(i, j));
        }
        data.weightsIH.push(row);
      }

      for (let i = 0; i < brain.outputNodes; i++) {
        const row = [];
        for (let j = 0; j < brain.hiddenNodes + 1; j++) {
          row.push(brain.getWeightHO(i, j));
        }
        data.weightsHO.push(row);
      }

      return JSON.stringify(data);
    }

    /**
     * Deserializes a JSON string to a neural network.
     * @param {string} json - JSON string representation
     * @returns {NeuralNetwork} The deserialized neural network
     */
    static deserialize(json) {
      const data = JSON.parse(json);
      const brain = new NeuralNetwork(data.inputNodes, data.hiddenNodes, data.outputNodes);

      // Restore input-to-hidden weights
      for (let i = 0; i < data.weightsIH.length; i++) {
        for (let j = 0; j < data.weightsIH[i].length; j++) {
          brain.setWeightIH(i, j, data.weightsIH[i][j]);
        }
      }

      // Restore hidden-to-output weights
      for (let i = 0; i < data.weightsHO.length; i++) {
        for (let j = 0; j < data.weightsHO[i].length; j++) {
          brain.setWeightHO(i, j, data.weightsHO[i][j]);
        }
      }

      return brain;
    }
  }

  // Math Helpers
  /**
   * Generates a random number within a range.
   * @param {number} min - Minimum value (or maximum if max is undefined)
   * @param {number} [max] - Maximum value
   * @returns {number} Random number in range [min, max) or [0, min)
   * @example
   * random(10) // Returns 0-9.99...
   * random(5, 10) // Returns 5-9.99...
   */
  const random = (min, max) => (max === undefined ? Math.random() * min : Math.random() * (max - min) + min);

  /**
   * Constrains a value to be within a specified range.
   * @param {number} val - Value to constrain
   * @param {number} min - Minimum allowed value
   * @param {number} max - Maximum allowed value
   * @returns {number} Constrained value between min and max
   */
  const constrain = (val, min, max) => Math.min(Math.max(val, min), max);

  /**
   * CLASSES
   */

  /**
   * Base class for all physics-based entities in the simulation.
   * Provides common position, velocity, and acceleration physics with boundary constraints.
   * Extended by Fish and Shark classes to share common movement logic.
   *
   * @class
   */
  class Entity {
    /**
     * Creates a new Entity at the specified position.
     * @constructor
     * @param {number} x - Initial X position
     * @param {number} y - Initial Y position
     * @param {number} maxSpeed - Maximum speed this entity can move
     * @private
     */
    constructor(x, y, maxSpeed) {
      /** @type {Vector} Current position in 2D space */
      this.#pos = Vector.from(x, y);
      /** @type {Vector} Current velocity vector */
      this.#vel = Vector.from(0, 0);
      /** @type {Vector} Current acceleration vector */
      this.#acc = Vector.from(0, 0);
      /** @type {number} Maximum speed limit for this entity */
      this.#maxSpeed = maxSpeed;
    }

    /** @type {Vector} Current position */
    #pos;
    /** @type {Vector} Current velocity */
    #vel;
    /** @type {Vector} Current acceleration */
    #acc;
    /** @type {number} Maximum speed */
    #maxSpeed;

    /**
     * Gets the current position.
     * @returns {Vector} Position vector
     */
    get pos() {
      return this.#pos;
    }

    /**
     * Gets the current velocity.
     * @returns {Vector} Velocity vector
     */
    get vel() {
      return this.#vel;
    }

    /**
     * Gets the current acceleration.
     * @returns {Vector} Acceleration vector
     */
    get acc() {
      return this.#acc;
    }

    /**
     * Gets the maximum speed.
     * @returns {number} Maximum speed
     */
    get maxSpeed() {
      return this.#maxSpeed;
    }

    /**
     * Sets the maximum speed.
     * @param {number} value - New maximum speed
     */
    set maxSpeed(value) {
      this.#maxSpeed = value;
    }

    /**
     * Updates the entity's physics state.
     * Applies acceleration to velocity, velocity to position, and constrains position
     * within the play area boundaries (PAD constant).
     * Uses Euler integration for physics simulation.
     */
    update() {
      this.#vel.add(this.#acc).limit(this.#maxSpeed);
      this.#pos.add(this.#vel);
      this.#acc.mult(0);
      const PAD = SettingsManager.get('PAD');
      this.#pos.x = constrain(this.#pos.x, PAD, width - PAD);
      this.#pos.y = constrain(this.#pos.y, PAD, height - PAD);
    }

    /**
     * Static factory method to create an entity.
     * @static
     * @param {number} x - Initial X position
     * @param {number} y - Initial Y position
     * @param {number} maxSpeed - Maximum speed
     * @returns {Entity} New entity instance
     */
    static create(x, y, maxSpeed) {
      return new Entity(x, y, maxSpeed);
    }
  }

  /**
   * Symbol for marking pooled vectors to prevent double-release.
   * Using Symbols ensures the property is unique and non-enumerable.
   */
  const POOLED = Symbol('pooled');

  /**
   * Object pool for Vector instances to reduce garbage collection overhead.
   * Vectors are created a lot in the simulation (every frame for every entity).
   * Pooling reuses instances instead of allocating new ones, significantly improving
   * performance in long-running simulations.
   * @type {Vector[]}
   */
  const vectorPool = [];

  /**
   * Maximum pool size to prevent unbounded memory growth.
   * Adjusted based on typical usage patterns in the simulation.
   */
  const MAX_POOL_SIZE = 500;

  /**
   * 3D vector class for mathematical operations in the simulation.
   * Supports common vector operations: addition, subtraction, normalization,
   * scaling, and magnitude calculation. All methods return the vector instance
   * for method chaining.
   *
   * @class
   */
  class Vector {
    /**
     * Creates a new Vector with optional initial coordinates.
     * @constructor
     * @param {number} [x=0] - X component
     * @param {number} [y=0] - Y component
     * @param {number} [z=0] - Z component (unused in 2D simulation but kept for generality)
     * @private
     */
    constructor(x = 0, y = 0, z = 0) {
      /** @type {number} X component of the vector */
      this.#x = x;
      /** @type {number} Y component of the vector */
      this.#y = y;
      /** @type {number} Z component of the vector */
      this.#z = z;
      /** @type {number|null} Cached magnitude for performance */
      this.#cachedMag = null;
      /** @type {boolean} Whether this vector is currently pooled */
      this[POOLED] = false;
    }

    /** @type {number} X component of the vector */
    #x;
    /** @type {number} Y component of the vector */
    #y;
    /** @type {number} Z component of the vector */
    #z;
    /** @type {number|null} Cached magnitude for performance */
    #cachedMag;

    /**
     * Gets the X component.
     * @returns {number} X component
     */
    get x() {
      return this.#x;
    }

    /**
     * Sets the X component and invalidates cached magnitude.
     * @param {number} value - New X value
     */
    set x(value) {
      this.#x = value;
      this.#cachedMag = null;
    }

    /**
     * Gets the Y component.
     * @returns {number} Y component
     */
    get y() {
      return this.#y;
    }

    /**
     * Sets the Y component and invalidates cached magnitude.
     * @param {number} value - New Y value
     */
    set y(value) {
      this.#y = value;
      this.#cachedMag = null;
    }

    /**
     * Gets the Z component.
     * @returns {number} Z component
     */
    get z() {
      return this.#z;
    }

    /**
     * Sets the Z component and invalidates cached magnitude.
     * @param {number} value - New Z value
     */
    set z(value) {
      this.#z = value;
      this.#cachedMag = null;
    }

    /**
     * Static factory method that creates or reuses a Vector from the pool.
     * This is the preferred way to create Vectors in performance-critical code.
     * @static
     * @param {number} [x=0] - X component
     * @param {number} [y=0] - Y component
     * @param {number} [z=0] - Z component
     * @returns {Vector} A Vector instance (reused from pool if available)
     */
    static from(x = 0, y = 0, z = 0) {
      if (vectorPool.length > 0) {
        const vec = vectorPool.pop();
        vec.#x = x;
        vec.#y = y;
        vec.#z = z;
        vec.#cachedMag = null;
        vec[POOLED] = false;
        return vec;
      }
      return new Vector(x, y, z);
    }

    /**
     * Returns this Vector to the pool for reuse.
     * Must be called when the Vector is no longer needed to prevent memory leaks.
     * @returns {void}
     */
    release() {
      if (this[POOLED] || vectorPool.length >= MAX_POOL_SIZE) return;
      this[POOLED] = true;
      vectorPool.push(this);
    }

    /**
     * Creates a zero vector (all components = 0).
     * Useful for initialization and resetting.
     * @static
     * @returns {Vector} A new zero vector
     */
    static zero() {
      return Vector.from(0, 0, 0);
    }

    /**
     * Creates a vector from an angle (2D).
     * @static
     * @param {number} angle - Angle in radians
     * @returns {Vector} A unit vector pointing in the given direction
     */
    static fromAngle(angle) {
      return Vector.from(Math.cos(angle), Math.sin(angle), 0);
    }

    /**
     * Sets the vector's components to new values.
     * @param {number} x - New X component
     * @param {number} y - New Y component
     * @param {number} [z=0] - New Z component
     * @returns {Vector} This vector for chaining
     */
    set(x, y, z = 0) {
      this.#x = x;
      this.#y = y;
      this.#z = z;
      this.#cachedMag = null;
      return this;
    }

    /**
     * Adds another vector to this vector component-wise.
     * @param {Vector} v - Vector to add
     * @returns {Vector} This vector for chaining
     */
    add(v) {
      this.#x += v.#x;
      this.#y += v.#y;
      this.#z += v.#z;
      this.#cachedMag = null;
      return this;
    }

    /**
     * Subtracts another vector from this vector component-wise.
     * @param {Vector} v - Vector to subtract
     * @returns {Vector} This vector for chaining
     */
    subtract(v) {
      this.#x -= v.#x;
      this.#y -= v.#y;
      this.#z -= v.#z;
      this.#cachedMag = null;
      return this;
    }

    /**
     * Calculates the Euclidean magnitude (length) of the vector.
     * Uses cached value when available for performance (memoization pattern).
     * @returns {number} Magnitude of the vector
     */
    magnitude() {
      if (this.#cachedMag !== null) return this.#cachedMag;
      // Use hypot for better numerical stability with very large/small values
      this.#cachedMag = Math.hypot(this.#x, this.#y, this.#z);
      return this.#cachedMag;
    }

    /**
     * Normalizes the vector to unit length (magnitude = 1).
     * If magnitude is zero, sets all components to zero to avoid division by zero.
     * Uses cached magnitude for performance.
     * @returns {Vector} This vector for chaining
     */
    normalize() {
      const mag = this.magnitude();
      if (mag === 0) {
        this.#x = 0;
        this.#y = 0;
        this.#z = 0;
        return this;
      }

      const invMag = 1 / mag;
      this.#x *= invMag;
      this.#y *= invMag;
      this.#z *= invMag;
      this.#cachedMag = 1; // Normalized vectors have magnitude 1
      return this;
    }

    /**
     * Multiplies the vector by a scalar or another vector component-wise.
     * @param {number|Vector} val - Scalar value or vector to multiply by
     * @returns {Vector} This vector for chaining
     */
    mult(val) {
      if (val instanceof Vector) {
        this.#x *= val.#x;
        this.#y *= val.#y;
        this.#z *= val.#z;
      } else {
        this.#x *= val;
        this.#y *= val;
        this.#z *= val;
      }
      this.#cachedMag = null;
      return this;
    }

    /**
     * Limits the vector's magnitude to a maximum value.
     * If the current magnitude exceeds max, normalizes and scales to max.
     * Optimized to avoid redundant magnitude calculations.
     * @param {number} max - Maximum allowed magnitude
     * @returns {Vector} This vector for chaining
     */
    limit(max) {
      const mag = this.magnitude();
      if (mag > max) {
        const scale = max / mag;
        this.#x *= scale;
        this.#y *= scale;
        this.#z *= scale;
        this.#cachedMag = max;
      }
      return this;
    }

    /**
     * Creates a copy of this vector.
     * Uses the static factory method for pooling benefits.
     * @returns {Vector} New vector with the same components
     */
    copy() {
      return Vector.from(this.#x, this.#y, this.#z);
    }

    /**
     * Calculates the squared magnitude (length squared).
     * Faster than magnitude() when only comparing distances.
     * @returns {number} Squared magnitude of the vector
     */
    magSq() {
      return this.#x * this.#x + this.#y * this.#y + this.#z * this.#z;
    }

    /**
     * Calculates the distance to another vector.
     * @param {Vector} v - Other vector
     * @returns {number} Distance between vectors
     */
    dist(v) {
      return Math.hypot(this.#x - v.#x, this.#y - v.#y, this.#z - v.#z);
    }

    /**
     * Calculates the squared distance to another vector.
     * Faster than dist() when only comparing distances.
     * @param {Vector} v - Other vector
     * @returns {number} Squared distance between vectors
     */
    distSq(v) {
      const dx = this.#x - v.#x;
      const dy = this.#y - v.#y;
      const dz = this.#z - v.#z;
      return dx * dx + dy * dy + dz * dz;
    }

    /**
     * Computes the dot product with another vector.
     * @param {Vector} v - Other vector
     * @returns {number} Dot product
     */
    dot(v) {
      return this.#x * v.#x + this.#y * v.#y + this.#z * v.#z;
    }

    /**
     * Computes the cross product with another vector (3D).
     * @param {Vector} v - Other vector
     * @returns {Vector} New vector representing the cross product
     */
    cross(v) {
      return Vector.from(
        this.#y * v.#z - this.#z * v.#y,
        this.#z * v.#x - this.#x * v.#z,
        this.#x * v.#y - this.#y * v.#x,
      );
    }
  }

  /**
   * Simple feedforward neural network with one hidden layer.
   * Uses tanh activation function for non-linearity. Implements weight-based
   * learning through genetic algorithm (mutation) rather than backpropagation.
   *
   * Architecture:
   * - Input layer: Receives sensory data from the environment
   * - Hidden layer: Processes inputs through weighted connections
   * - Output layer: Produces steering decisions (X and Y forces)
   *
   * Learning Mechanism:
   * Instead of gradient descent, this network evolves through genetic selection.
   * Successful networks are copied and mutated to create the next generation.
   *
   * @class
   */
  class NeuralNetwork {
    /**
     * Creates a new neural network with specified architecture.
     * @constructor
     * @param {number} inputs - Number of input neurons
     * @param {number} hidden - Number of hidden neurons
     * @param {number} outputs - Number of output neurons
     * @private
     */
    constructor(inputs, hidden, outputs) {
      /** @type {number} Number of input neurons */
      this.#inputNodes = inputs;
      /** @type {number} Number of hidden neurons */
      this.#hiddenNodes = hidden;
      /** @type {number} Number of output neurons */
      this.#outputNodes = outputs;
      /** @type {Float32Array[]} Weight matrix from input to hidden layer (includes bias) */
      this.#weightsIH = this.#randomizeMatrix(this.#hiddenNodes, this.#inputNodes + 1);
      /** @type {Float32Array[]} Weight matrix from hidden to output layer (includes bias) */
      this.#weightsHO = this.#randomizeMatrix(this.#outputNodes, this.#hiddenNodes + 1);
      /** @type {Map<string, number[]>} Memoization cache for feedforward results */
      this.#cache = new Map();
      /** @type {number} Cache size limit to prevent memory bloat */
      this.#cacheLimit = 100;
      /** @type {number[]} Last input activations (for visualization) */
      this.#inputActivations = new Array(inputs).fill(0);
      /** @type {number[]} Last hidden layer activations (for visualization) */
      this.#hiddenActivations = new Array(hidden).fill(0);
      /** @type {number[]} Last output activations (for visualization) */
      this.#outputActivations = new Array(outputs).fill(0);
    }

    /** @type {number} Number of input neurons */
    #inputNodes;
    /** @type {number} Number of hidden neurons */
    #hiddenNodes;
    /** @type {number} Number of output neurons */
    #outputNodes;
    /** @type {Float32Array[]} Weight matrix from input to hidden layer */
    #weightsIH;
    /** @type {Float32Array[]} Weight matrix from hidden to output layer */
    #weightsHO;
    /** @type {Map<string, number[]>} Memoization cache */
    #cache;
    /** @type {number} Cache size limit */
    #cacheLimit;
    /** @type {number[]} Last input activations (for visualization) */
    #inputActivations;
    /** @type {number[]} Last hidden layer activations (for visualization) */
    #hiddenActivations;
    /** @type {number[]} Last output activations (for visualization) */
    #outputActivations;

    //im too far deep to stop the comments :(

    /**
     * Gets the number of input neurons.
     * @returns {number} Input node count
     */
    get inputNodes() {
      return this.#inputNodes;
    }

    /**
     * Gets the number of hidden neurons.
     * @returns {number} Hidden node count
     */
    get hiddenNodes() {
      return this.#hiddenNodes;
    }

    /**
     * Gets the number of output neurons.
     * @returns {number} Output node count
     */
    get outputNodes() {
      return this.#outputNodes;
    }

    /**
     * Gets the last input activations.
     * @returns {number[]} Input activations
     */
    get inputActivations() {
      return this.#inputActivations;
    }

    /**
     * Gets the last hidden layer activations.
     * @returns {number[]} Hidden activations
     */
    get hiddenActivations() {
      return this.#hiddenActivations;
    }

    /**
     * Gets the last output activations.
     * @returns {number[]} Output activations
     */
    get outputActivations() {
      return this.#outputActivations;
    }

    /**
     * Static factory method to create a random neural network.
     * @static
     * @param {number} inputs - Number of input neurons
     * @param {number} hidden - Number of hidden neurons
     * @param {number} outputs - Number of output neurons
     * @returns {NeuralNetwork} New network with random weights
     */
    static random(inputs, hidden, outputs) {
      return new NeuralNetwork(inputs, hidden, outputs);
    }

    /**
     * Creates a matrix with random values between -1 and 1 using Float32Array.
     * Float32Array provides better memory locality and performance than regular arrays.
     * @private
     * @param {number} rows - Number of rows in the matrix
     * @param {number} cols - Number of columns in the matrix
     * @returns {Float32Array[]} Randomly initialized weight matrix
     */
    #randomizeMatrix(rows, cols) {
      const matrix = [];
      for (let i = 0; i < rows; i++) {
        matrix[i] = new Float32Array(cols);
        for (let j = 0; j < cols; j++) {
          matrix[i][j] = random(-1, 1);
        }
      }
      return matrix;
    }

    /**
     * Performs forward propagation through the network with memoization.
     *
     * Algorithm:
     * 1. Input layer: Adds bias neuron (value 1) to input array
     * 2. Hidden layer: Computes weighted sum of inputs, applies tanh activation
     * 3. Output layer: Adds bias to hidden outputs, computes weighted sum, applies tanh
     *
     * Tanh activation function is used because it outputs values in [-1, 1],
     * which is ideal for steering forces where negative values indicate opposite direction.
     *
     * Memoization: Caches results based on input signature to avoid redundant computation.
     * This is effective because fish often receive similar sensory inputs across frames.
     *
     * @param {number[]} inputs - Array of input values from the environment
     * @returns {number[]} Array of output values (steering decisions)
     */
    feedforward(inputs) {
      if (!inputs || !Array.isArray(inputs) || inputs.length === 0) {
        return new Array(this.#outputNodes).fill(0);
      }
      // Create cache key using more robust hashing
      const cacheKey = inputs.map((v) => v.toFixed(6)).join('|');

      // Check cache first
      if (this.#cache.has(cacheKey)) {
        return [...this.#cache.get(cacheKey)]; // Return copy to prevent mutation
      }

      // Compute feedforward
      const inputBias = [...inputs, 1];
      const hidden = [];
      for (let i = 0; i < this.#hiddenNodes; i++) {
        let sum = 0;
        const weights = this.#weightsIH[i];
        for (let j = 0; j < weights.length; j++) {
          sum += inputBias[j] * weights[j];
        }
        hidden.push(Math.tanh(sum));
      }

      hidden.push(1); // Bias
      const outputs = [];
      for (let i = 0; i < this.#outputNodes; i++) {
        let sum = 0;
        const weights = this.#weightsHO[i];
        for (let j = 0; j < weights.length; j++) {
          sum += hidden[j] * weights[j];
        }
        outputs.push(Math.tanh(sum));
      }

      // Store activations for visualization
      this.#inputActivations = [...inputs];
      this.#hiddenActivations = hidden.slice(0, this.#hiddenNodes);
      this.#outputActivations = [...outputs];

      // Cache result with size limit
      if (this.#cache.size >= this.#cacheLimit) {
        // Remove oldest entry (FIFO eviction)
        const firstKey = this.#cache.keys().next().value;
        this.#cache.delete(firstKey);
      }
      this.#cache.set(cacheKey, [...outputs]);

      return outputs;
    }

    /**
     * Generator that yields all weights in the network.
     * Provides a clean iteration interface for weight manipulation.
     * @private
     * @generator
     * @yields {[Float32Array, number, number]} Tuple of [matrix, row, col] for each weight
     */
    *#iterateWeights() {
      for (let i = 0; i < this.#hiddenNodes; i++) {
        for (let j = 0; j < this.#inputNodes + 1; j++) {
          yield [this.#weightsIH, i, j];
        }
      }
      for (let i = 0; i < this.#outputNodes; i++) {
        for (let j = 0; j < this.#hiddenNodes + 1; j++) {
          yield [this.#weightsHO, i, j];
        }
      }
    }

    /**
     * Creates a deep copy of this neural network.
     * Used in genetic algorithm to preserve parent brain before mutation.
     * Uses generator for clean weight iteration.
     * @returns {NeuralNetwork} New network with identical weights
     */
    copy() {
      const clone = new NeuralNetwork(this.#inputNodes, this.#hiddenNodes, this.#outputNodes);
      for (const [matrix, i, j] of this.#iterateWeights()) {
        this.#weightsIH === matrix
          ? (clone.#weightsIH[i][j] = matrix[i][j])
          : (clone.#weightsHO[i][j] = matrix[i][j]);
      }
      return clone;
    }

    /**
     * Mutates the network's weights with a given probability.
     *
     * Mutation Algorithm:
     * For each weight, with probability equal to MUTATION_RATE, add a random value
     * in the range [-MUTATION_AMOUNT, MUTATION_AMOUNT]. This small perturbation
     * allows exploration of the solution space while preserving successful behaviors.
     *
     * This is the key mechanism for evolutionary learning - successful networks
     * are copied and slightly mutated, allowing gradual improvement over generations.
     *
     * Clears cache after mutation since weights have changed.
     *
     * @param {number} rate - Probability of mutation for each weight (0-1)
     */
    mutate(rate) {
      const MUTATION_AMOUNT = SettingsManager.get('MUTATION_AMOUNT');
      const tweak = (val) => (Math.random() < rate ? val + random(-MUTATION_AMOUNT, MUTATION_AMOUNT) : val);
      for (const [matrix, i, j] of this.#iterateWeights()) {
        matrix[i][j] = tweak(matrix[i][j]);
      }
      // Clear cache since weights have changed
      this.#cache.clear();
    }

    /**
     * Clears the memoization cache.
     * Useful when weights change or to free memory.
     */
    clearCache() {
      this.#cache.clear();
    }

    /**
     * Gets the total number of weights in the network.
     * @returns {number} Total weight count
     */
    get totalWeights() {
      return this.#hiddenNodes * (this.#inputNodes + 1) + this.#outputNodes * (this.#hiddenNodes + 1);
    }

    /**
     * Gets a specific weight from the input-to-hidden layer.
     * Provides read-only access to weights for visualization.
     * @param {number} row - Row index (hidden neuron)
     * @param {number} col - Column index (input neuron)
     * @returns {number} Weight value
     */
    getWeightIH(row, col) {
      return this.#weightsIH[row]?.[col] ?? 0;
    }

    /**
     * Gets a specific weight from the hidden-to-output layer.
     * Provides read-only access to weights for visualization.
     * @param {number} row - Row index (output neuron)
     * @param {number} col - Column index (hidden neuron)
     * @returns {number} Weight value
     */
    getWeightHO(row, col) {
      return this.#weightsHO[row]?.[col] ?? 0;
    }

    /**
     * Sets a specific weight in the input-to-hidden layer.
     * Used for deserialization and manual weight manipulation.
     * @param {number} row - Row index (hidden neuron)
     * @param {number} col - Column index (input neuron)
     * @param {number} value - Weight value to set
     */
    setWeightIH(row, col, value) {
      if (row >= 0 && row < this.#hiddenNodes && col >= 0 && col < this.#inputNodes + 1) {
        this.#weightsIH[row][col] = value;
      }
    }

    /**
     * Sets a specific weight in the hidden-to-output layer.
     * Used for deserialization and manual weight manipulation.
     * @param {number} row - Row index (output neuron)
     * @param {number} col - Column index (hidden neuron)
     * @param {number} value - Weight value to set
     */
    setWeightHO(row, col, value) {
      if (row >= 0 && row < this.#outputNodes && col >= 0 && col < this.#hiddenNodes + 1) {
        this.#weightsHO[row][col] = value;
      }
    }
  }

  /**
   * Fish entity controlled by a neural network brain.
   * Fish attempt to avoid the shark using sensory inputs processed through their brain.
   * Successful fish (those that survive longest) are selected to breed the next generation.
   * @extends Entity
   * @class
   */
  class Fish extends Entity {
    /**
     * Creates a new Fish with optional inherited brain.
     * @constructor
     * @param {number} x - Initial X position
     * @param {number} y - Initial Y position
     * @param {NeuralNetwork} [brain] - Optional brain to inherit (creates random if null)
     * @private
     */
    constructor(x, y, brain) {
      super(x, y, SettingsManager.get('FISH_MAX_SPEED'));
      this.vel.set(random(-1, 1), random(-1, 1));
      /** @type {number} Maximum steering force for maneuvering */
      this.#maxForce = SettingsManager.get('FISH_MAX_FORCE');
      /** @type {number} Collision radius */
      this.#r = SettingsManager.get('FISH_RADIUS');
      /** @type {boolean} Whether this fish has been eaten by the shark */
      this.#isDead = false;
      /** @type {number} Survival score (higher = lived longer) */
      this.#score = 0;
      /** @type {NeuralNetwork} Neural network brain for decision making */
      this.#brain = brain
        ? brain.copy()
        : NeuralNetwork.random(
            SettingsManager.get('NN_INPUTS'),
            SettingsManager.get('NN_HIDDEN'),
            SettingsManager.get('NN_OUTPUTS'),
          );
    }

    /** @type {number} Maximum steering force */
    #maxForce;
    /** @type {number} Collision radius */
    #r;
    /** @type {boolean} Whether fish is dead */
    #isDead;
    /** @type {number} Survival score */
    #score;
    /** @type {NeuralNetwork} Neural network brain */
    #brain;

    /**
     * Gets the maximum steering force.
     * @returns {number} Maximum force
     */
    get maxForce() {
      return this.#maxForce;
    }

    /**
     * Gets the collision radius.
     * @returns {number} Radius
     */
    get r() {
      return this.#r;
    }

    /**
     * Gets whether the fish is dead.
     * @returns {boolean} Dead status
     */
    get isDead() {
      return this.#isDead;
    }

    /**
     * Sets whether the fish is dead.
     * @param {boolean} value - Dead status
     */
    set isDead(value) {
      this.#isDead = value;
    }

    /**
     * Gets the survival score.
     * @returns {number} Score
     */
    get score() {
      return this.#score;
    }

    /**
     * Gets the neural network brain.
     * @returns {NeuralNetwork} Brain
     */
    set brain(value) {
      this.#brain = value;
    }
    get brain() {
      return this.#brain;
    }

    /**
     * Processes sensory input and decides on steering action using the neural network.
     *
     * Sensory Input System:
     * The fish receives different levels of sensory information based on currentLevel:
     * - Level 1: Basically Blind (only knows it exists)
     * - Level 2: Distance to shark
     * - Level 3: X/Y direction to shark
     * - Level 4: Shark's velocity
     * - Level 5: Wall proximity (position relative to boundaries)
     *
     * This progressive unlocking demonstrates how additional senses improve survival.
     *
     * @param {Shark} shark - The shark entity to avoid
     * @param {number} currentLevel - Current sense level (1-5)
     */
    think(shark, currentLevel) {
      if (this.#isDead || !shark) return;

      const dx = shark.pos.x - this.pos.x;
      const dy = shark.pos.y - this.pos.y;
      const distToShark = Math.hypot(dx, dy);
      const inputs = [0, 0, 0, 0, 0, 0, 0, 0, 0];

      if (currentLevel >= 1) inputs[0] = 1;
      if (currentLevel >= 2) inputs[1] = distToShark / width;
      if (currentLevel >= 3) {
        inputs[2] = dx / width;
        inputs[3] = dy / height;
      }
      if (currentLevel >= 4) {
        inputs[4] = shark.vel.x / shark.maxSpeed;
        inputs[5] = shark.vel.y / shark.maxSpeed;
      }
      if (currentLevel >= 5) {
        inputs[6] = this.pos.x / width;
        inputs[7] = (width - this.pos.x) / width;
        inputs[8] = this.pos.y / height;
      }

      const action = this.#brain.feedforward(inputs);
      const steer = Vector.from(action[0], action[1])
        .mult(this.maxSpeed)
        .subtract(this.vel)
        .limit(this.#maxForce);
      this.acc.add(steer);
    }

    /**
     * Updates fish physics and scoring.
     * Fish earn points for surviving, with bonus points for staying in the "safe zone"
     * (center area away from walls). This encourages fish to learn to avoid walls.
     */
    update() {
      if (this.#isDead) return;
      super.update();

      // Use destructuring and logical AnD for cleaner boundary check
      const { x, y } = this.pos;
      const PAD = SettingsManager.get('PAD');
      const SAFE_ZONE_PADDING = SettingsManager.get('SAFE_ZONE_PADDING');
      const SCORE_SAFE_ZONE = SettingsManager.get('SCORE_SAFE_ZONE');
      const SCORE_DANGER_ZONE = SettingsManager.get('SCORE_DANGER_ZONE');
      const inSafeZone =
        x > PAD + SAFE_ZONE_PADDING &&
        x < width - PAD - SAFE_ZONE_PADDING &&
        y > PAD + SAFE_ZONE_PADDING &&
        y < height - PAD - SAFE_ZONE_PADDING;

      this.#score += inSafeZone ? SCORE_SAFE_ZONE : SCORE_DANGER_ZONE;
    }

    /**
     * Renders the fish with sensing visualization
     * The best-performing fish (currentBestFish) is highlighted with a glow effect.
     * @param {CanvasRenderingContext2D} ctx - Canvas rendering context
     * @param {boolean} isBest - Whether this is the current best fish
     * @param {Shark} shark - The shark entity for sensing visualization
     * @param {number} currentLevel - Current sensory level
     * @param {boolean} isSelected - Whether this fish is selected for inspection
     */
    draw(ctx, isBest, shark, currentLevel, isSelected) {
      if (this.#isDead || !ctx) return;

      // Draw sensing visualization for best or selected fish
      if (isSelected) {
        this.#drawSensingVisualization(ctx, shark, currentLevel);
        this.#drawVelocityVector(ctx);
      }

      // Draw selection indicator
      if (isSelected) {
        ctx.strokeStyle = 'rgba(255, 255, 0, 0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.pos.x, this.pos.y, this.#r * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      const angle = Math.atan2(this.vel.y, this.vel.x);
      const speed = this.vel.magnitude();
      const tailWag = Math.sin(performance.now() / 50 + this.pos.x) * 0.3;

      ctx.save();
      ctx.translate(this.pos.x, this.pos.y);
      ctx.rotate(angle);

      // Glow effect for best fish
      if (isBest) {
        ctx.shadowColor = 'rgba(0, 255, 100, 0.8)';
        ctx.shadowBlur = 15;
      }

      // Body gradient
      const gradient = ctx.createLinearGradient(-this.#r, 0, this.#r, 0);
      if (isBest) {
        gradient.addColorStop(0, '#a7f751');
        gradient.addColorStop(1, '#e3ff88');
      } else {
        gradient.addColorStop(0, '#13b5df');
        gradient.addColorStop(1, '#99faff');
      }
      ctx.fillStyle = gradient;

      // Draw body
      ctx.beginPath();
      ctx.moveTo(this.#r * 1.5, 0); // Nose
      ctx.lineTo(-this.#r, -this.#r * 0.6); // Top back
      ctx.lineTo(-this.#r * 0.5, 0); // Center back
      ctx.lineTo(-this.#r, this.#r * 0.6); // Bottom back
      ctx.closePath();
      ctx.fill();

      // Draw tail with animation
      ctx.beginPath();
      ctx.moveTo(-this.#r * 0.5, 0);
      const tailTipX = -this.#r * 1.8;
      const tailTipY = tailWag * this.#r;
      ctx.lineTo(tailTipX, tailTipY - this.#r * 0.4);
      ctx.lineTo(tailTipX - this.#r * 0.3, tailTipY);
      ctx.lineTo(tailTipX, tailTipY + this.#r * 0.4);
      ctx.closePath();
      ctx.fill();

      // Draw eye
      ctx.fillStyle = isBest ? 'rgba(0, 50, 20, 0.8)' : 'rgba(50, 50, 80, 0.8)';
      ctx.beginPath();
      ctx.arc(this.#r * 0.8, -this.#r * 0.15, this.#r * 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Draw fin
      ctx.fillStyle = isBest ? 'rgba(0, 180, 70, 0.7)' : 'rgba(180, 180, 220, 0.7)';
      ctx.beginPath();
      ctx.moveTo(0, -this.#r * 0.5);
      ctx.lineTo(-this.#r * 0.3, -this.#r * 1.2);
      ctx.lineTo(this.#r * 0.3, -this.#r * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    /**
     * Draws sensing visualization showing what the fish detects.
     * @private
     */
    #drawSensingVisualization(ctx, shark, currentLevel) {
      const PAD = SettingsManager.get('PAD');

      // Shark detection visualization
      if (currentLevel >= 2) {
        const dx = shark.pos.x - this.pos.x;
        const dy = shark.pos.y - this.pos.y;
        const distToShark = Math.hypot(dx, dy);
        const maxDist = Math.sqrt(width * width + height * height);
        const intensity = Math.max(0, 1 - distToShark / maxDist);

        // Draw line to shark with intensity-based opacity
        ctx.strokeStyle = 'rgba(255, 100, 100, ' + intensity * 0.5 + ')';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(this.pos.x, this.pos.y);
        ctx.lineTo(shark.pos.x, shark.pos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw distance indicator
        ctx.fillStyle = 'rgba(255, 100, 100, 0.8)';
        ctx.font = '10px monospace';
        ctx.fillText(
          Math.round(distToShark) + 'px',
          (this.pos.x + shark.pos.x) / 2,
          (this.pos.y + shark.pos.y) / 2,
        );
      }

      // Wall sensing visualization
      if (currentLevel >= 5) {
        const wallDist = 30;

        // Left wall
        const leftDist = this.pos.x - PAD;
        if (leftDist < wallDist) {
          const alpha = 1 - leftDist / wallDist;
          ctx.strokeStyle = 'rgba(255, 200, 100, ' + alpha + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(this.pos.x, this.pos.y);
          ctx.lineTo(PAD, this.pos.y);
          ctx.stroke();
        }

        // Right wall
        const rightDist = width - PAD - this.pos.x;
        if (rightDist < wallDist) {
          const alpha = 1 - rightDist / wallDist;
          ctx.strokeStyle = 'rgba(255, 200, 100, ' + alpha + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(this.pos.x, this.pos.y);
          ctx.lineTo(width - PAD, this.pos.y);
          ctx.stroke();
        }

        // Top wall
        const topDist = this.pos.y - PAD;
        if (topDist < wallDist) {
          const alpha = 1 - topDist / wallDist;
          ctx.strokeStyle = 'rgba(255, 200, 100, ' + alpha + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(this.pos.x, this.pos.y);
          ctx.lineTo(this.pos.x, PAD);
          ctx.stroke();
        }

        // Bottom wall
        const bottomDist = height - PAD - this.pos.y;
        if (bottomDist < wallDist) {
          const alpha = 1 - bottomDist / wallDist;
          ctx.strokeStyle = 'rgba(255, 200, 100, ' + alpha + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(this.pos.x, this.pos.y);
          ctx.lineTo(this.pos.x, height - PAD);
          ctx.stroke();
        }
      }

      // Direction to shark (X/Y)
      if (currentLevel >= 3) {
        const dx = shark.pos.x - this.pos.x;
        const dy = shark.pos.y - this.pos.y;

        // Draw X direction indicator
        ctx.strokeStyle = 'rgba(100, 200, 255, 0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(this.pos.x, this.pos.y);
        ctx.lineTo(this.pos.x + Math.sign(dx) * 20, this.pos.y);
        ctx.stroke();

        // Draw Y direction indicator
        ctx.beginPath();
        ctx.moveTo(this.pos.x, this.pos.y);
        ctx.lineTo(this.pos.x, this.pos.y + Math.sign(dy) * 20);
        ctx.stroke();
      }

      // Shark velocity visualization
      if (currentLevel >= 4) {
        const velScale = 10;
        ctx.strokeStyle = 'rgba(255, 150, 50, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(shark.pos.x, shark.pos.y);
        ctx.lineTo(shark.pos.x + shark.vel.x * velScale, shark.pos.y + shark.vel.y * velScale);
        ctx.stroke();

        // Arrow head
        const angle = Math.atan2(shark.vel.y, shark.vel.x);
        const arrowSize = 5;
        ctx.beginPath();
        ctx.moveTo(shark.pos.x + shark.vel.x * velScale, shark.pos.y + shark.vel.y * velScale);
        ctx.lineTo(
          shark.pos.x + shark.vel.x * velScale - arrowSize * Math.cos(angle - Math.PI / 6),
          shark.pos.y + shark.vel.y * velScale - arrowSize * Math.sin(angle - Math.PI / 6),
        );
        ctx.moveTo(shark.pos.x + shark.vel.x * velScale, shark.pos.y + shark.vel.y * velScale);
        ctx.lineTo(
          shark.pos.x + shark.vel.x * velScale - arrowSize * Math.cos(angle + Math.PI / 6),
          shark.pos.y + shark.vel.y * velScale - arrowSize * Math.sin(angle + Math.PI / 6),
        );
        ctx.stroke();
      }
    }

    /**
     * Draws velocity vector for the fish.
     * @private
     */
    #drawVelocityVector(ctx) {
      const velScale = 15;
      const speed = this.vel.magnitude();
      const normalizedSpeed = speed / this.maxSpeed;

      ctx.strokeStyle = 'rgba(0, 255, 200, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.pos.x, this.pos.y);
      ctx.lineTo(this.pos.x + this.vel.x * velScale, this.pos.y + this.vel.y * velScale);
      ctx.stroke();

      // Arrow head
      const angle = Math.atan2(this.vel.y, this.vel.x);
      const arrowSize = 5;
      ctx.beginPath();
      ctx.moveTo(this.pos.x + this.vel.x * velScale, this.pos.y + this.vel.y * velScale);
      ctx.lineTo(
        this.pos.x + this.vel.x * velScale - arrowSize * Math.cos(angle - Math.PI / 6),
        this.pos.y + this.vel.y * velScale - arrowSize * Math.sin(angle - Math.PI / 6),
      );
      ctx.moveTo(this.pos.x + this.vel.x * velScale, this.pos.y + this.vel.y * velScale);
      ctx.lineTo(
        this.pos.x + this.vel.x * velScale - arrowSize * Math.cos(angle + Math.PI / 6),
        this.pos.y + this.vel.y * velScale - arrowSize * Math.sin(angle + Math.PI / 6),
      );
      ctx.stroke();

      // Speed indicator
      ctx.fillStyle = 'rgba(0, 255, 200, 0.9)';
      ctx.font = '9px monospace';
      ctx.fillText(speed.toFixed(1) + '/' + this.maxSpeed.toFixed(1), this.pos.x + 10, this.pos.y - 10);
    }

    /**
     * Static factory method to create a fish with random brain.
     * @static
     * @param {number} x - Initial X position
     * @param {number} y - Initial Y position
     * @returns {Fish} New fish instance
     */
    static random(x, y) {
      return new Fish(x, y, null);
    }

    /**
     * Static factory method to create a fish with inherited brain.
     * @static
     * @param {number} x - Initial X position
     * @param {number} y - Initial Y position
     * @param {NeuralNetwork} brain - Brain to inherit
     * @returns {Fish} New fish instance
     */
    static withBrain(x, y, brain) {
      return new Fish(x, y, brain);
    }
  }

  /**
   * Predator entity that hunts fish using simple steering behavior.
   * The shark always targets the closest alive fish and moves toward it.
   * Unlike fish, the shark does not learn - it's a fixed predato.
   * @extends Entity
   * @class
   */
  class Shark extends Entity {
    /**
     * Creates a new Shark at the specified position.
     * @constructor
     * @param {number} x - Initial X position
     * @param {number} y - Initial Y position
     * @private
     */
    constructor(x, y) {
      super(x, y, SettingsManager.get('SHARK_MAX_SPEED'));
      /** @type {number} Collision radius for eating fish */
      this.#r = SettingsManager.get('SHARK_RADIUS');
    }

    /** @type {number} Collision radius */
    #r;

    /**
     * Gets the collision radius.
     * @returns {number} Radius
     */
    get r() {
      return this.#r;
    }

    /**
     * Hunts the closest fish and checks for collisions.
     *
     * Hunting Algorithm:
     * 1. Find the closest alive fish by iterating through all fish
     * 2. If a fish is within collision radius, mark it as dead (eaten)
     * 3. Steer toward the closest fish using Reynolds' steering behavior:
     *    - Desired velocity = vector to target normalized * maxSpeed
     *    - Steering force = desired - current velocity
     *    - Limit steering force to create smooth, realistic movement
     *
     * Uses functional reduce pattern for finding closest fish.
     *
     * @param {Fish[]} fishes - Array of fish entities to hunt
     */
    hunt(fishes) {
      if (!fishes || !Array.isArray(fishes)) return;
      // Filter alive fish and find closest using reduce
      const aliveFish = fishes.filter((f) => !f.isDead);

      if (aliveFish.length === 0) return;

      // Find closest fish using reduce
      const { closest, recordDist } = aliveFish.reduce(
        (acc, f) => {
          const d = this.pos.distSq(f.pos);
          // Check collision using squared distance (faster than sqrt)
          if (d < (this.#r + f.r) ** 2) {
            f.isDead = true;
            // Emit event for particle effects
            if (window.simulationParticleManager && SettingsManager.get('SHOW_PARTICLES')) {
              window.simulationParticleManager.emit(f.pos.x, f.pos.y, 'rgba(255, 100, 100, 0.8)', 15, 3);
            }
          }
          return d < acc.recordDist
            ? {
                closest: f,
                recordDist: d,
              }
            : acc;
        },
        {
          closest: null,
          recordDist: Infinity,
        },
      );

      if (closest !== null) {
        const dx = closest.pos.x - this.pos.x;
        const dy = closest.pos.y - this.pos.y;
        const dist = Math.hypot(dx, dy);
        const nx = dist > 0 ? dx / dist : 0;
        const ny = dist > 0 ? dy / dist : 0;
        const desiredX = nx * this.maxSpeed;
        const desiredY = ny * this.maxSpeed;
        const steerX = desiredX - this.vel.x;
        const steerY = desiredY - this.vel.y;
        const steerMag = Math.hypot(steerX, steerY);
        const maxSteer = SettingsManager.get('SHARK_STEERING_FORCE');
        if (steerMag > maxSteer) {
          const scale = maxSteer / steerMag;
          this.acc.x += steerX * scale;
          this.acc.y += steerY * scale;
        } else {
          this.acc.x += steerX;
          this.acc.y += steerY;
        }
      }
    }

    /**
     * Updates shark physics using inherited Entity.update().
     */
    update() {
      super.update();
    }

    /**
     * Renders the shark
     * @param {CanvasRenderingContext2D} ctx - Canvas rendering context
     */
    draw(ctx) {
      if (!ctx) return;
      const angle = Math.atan2(this.vel.y, this.vel.x);
      const tailWag = Math.sin(performance.now() / 80 + this.pos.x) * 0.2;

      ctx.save();
      ctx.translate(this.pos.x, this.pos.y);
      ctx.rotate(angle);

      // Menacing glow
      ctx.shadowColor = 'rgba(255, 50, 50, 0.6)';
      ctx.shadowBlur = 20;

      // Body gradient (yes I know sharks aren't this color but it looks cool)
      const gradient = ctx.createLinearGradient(-this.#r * 1.5, 0, this.#r * 2, 0);
      gradient.addColorStop(0, '#ee454e');
      gradient.addColorStop(0.5, '#ff6658');
      gradient.addColorStop(1, '#ffac77');
      ctx.fillStyle = gradient;

      // Draw main body
      ctx.beginPath();
      ctx.moveTo(this.#r * 2.5, 0); // Snout
      ctx.lineTo(-this.#r * 0.5, -this.#r * 0.8); // Top
      ctx.lineTo(-this.#r * 1.5, -this.#r * 0.3); // Top back
      ctx.lineTo(-this.#r * 1.8, 0); // Center back
      ctx.lineTo(-this.#r * 1.5, this.#r * 0.3); // Bottom back
      ctx.lineTo(-this.#r * 0.5, this.#r * 0.8); // Bottom
      ctx.closePath();
      ctx.fill();

      // Draw dorsal fin (top fin)
      ctx.fillStyle = 'rgba(200, 40, 40, 0.8)';
      ctx.beginPath();
      ctx.moveTo(-this.#r * 0.3, -this.#r * 0.6);
      ctx.lineTo(-this.#r * 0.8, -this.#r * 1.8);
      ctx.lineTo(-this.#r * 1.2, -this.#r * 0.5);
      ctx.closePath();
      ctx.fill();

      // Draw tail with animation
      ctx.fillStyle = 'rgba(180, 30, 30, 0.8)';
      ctx.beginPath();
      ctx.moveTo(-this.#r * 1.5, 0);
      const tailTipX = -this.#r * 2.5;
      const tailTipY = tailWag * this.#r;
      ctx.lineTo(tailTipX, tailTipY - this.#r * 0.6);
      ctx.lineTo(tailTipX - this.#r * 0.4, tailTipY);
      ctx.lineTo(tailTipX, tailTipY + this.#r * 0.6);
      ctx.closePath();
      ctx.fill();

      // Draw pectoral fins (side fins)
      ctx.fillStyle = 'rgba(200, 60, 60, 0.7)';
      // Left fin
      ctx.beginPath();
      ctx.moveTo(this.#r * 0.5, this.#r * 0.3);
      ctx.lineTo(-this.#r * 0.3, this.#r * 1.2);
      ctx.lineTo(this.#r * 0.2, this.#r * 0.5);
      ctx.closePath();
      ctx.fill();
      // Right fin (mirrored)
      ctx.beginPath();
      ctx.moveTo(this.#r * 0.5, -this.#r * 0.3);
      ctx.lineTo(-this.#r * 0.3, -this.#r * 1.2);
      ctx.lineTo(this.#r * 0.2, -this.#r * 0.5);
      ctx.closePath();
      ctx.fill();

      // Draw menacing eye
      ctx.fillStyle = 'rgba(255, 255, 200, 0.9)';
      ctx.beginPath();
      ctx.arc(this.#r * 1.5, -this.#r * 0.2, this.#r * 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.beginPath();
      ctx.arc(this.#r * 1.6, -this.#r * 0.2, this.#r * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Draw gills
      ctx.strokeStyle = 'rgba(100, 20, 20, 0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const gillX = this.#r * 0.3 - i * this.#r * 0.25;
        ctx.beginPath();
        ctx.moveTo(gillX, -this.#r * 0.4);
        ctx.lineTo(gillX, this.#r * 0.4);
        ctx.stroke();
      }

      ctx.restore();
    }

    /**
     * Static factory method to create a shark.
     * @static
     * @param {number} x - Initial X position
     * @param {number} y - Initial Y position
     * @returns {Shark} New shark instance
     */
    static create(x, y) {
      return new Shark(x, y);
    }
  }

  /**
   * CORE FUNCTIONS
   */

  /**
   * Main simulation controller managing the genetic algorithm and game loop.
   *
   * Genetic Algorithm Overview:
   * This simulation demonstrates neuroevolution - evolving neural networks through
   * natural selection rather than backpropagation. The process:
   *
   * 1. Population: 50 fish with random neural network brains
   * 2. Selection: Fish that survive longest (highest score) are selected as parents
   * 3. Fitness: Score is squared to emphasize survival time differences
   * 4. Reproduction: Parents are selected using fitness-proportionate selection
   * 5. Mutation: Child brains are copied from parents with 12% mutation rate
   * 6. Iteration: Process repeats, gradually improving survival behavior
   *
   * Over generations, fish learn to avoid the shark and walls through emergent behavior.
   *
   * @class
   */
  class Simulation {
    /**
     * Frozen enum for simulation states.
     * @static
     */
    static STATE = Object.freeze({
      INTRO: 'INTRO',
      SIMULATION: 'SIMULATION',
    });

    /**
     * Creates and initializes the simulation with a new population.
     * @constructor
     * @private
     */
    constructor(uiManager, graphManager, statisticsManager, particleManager) {
      /** @type {string} Current simulation state */
      this.#state = Simulation.STATE.INTRO;
      /** @type {number} Current sensory level for fish (1-5) */
      this.#currentLevel = 5;
      /** @type {Fish[]} Array of fish entities in the population */
      this.#fishes = [];
      /** @type {Shark} The shark predator entity */
      this.#shark = Shark.create(width / 2, height / 2);
      /** @type {number} Number of currently alive fish */
      this.#aliveCount = 0;
      /** @type {number} Current generation number */
      this.#generation = 1;
      /** @type {number} Best score achieved across all generations */
      this.#bestHistoricalScore = 0;
      /** @type {Fish|null} The fish with the highest score in current generation */
      this.#currentBestFish = null;
      /** @type {Fish|null} Selected fish for inspection */
      this.#selectedFish = null;
      /** @type {UIManager} UI manager for DOM updates */
      this.#uiManager = uiManager;
      /** @type {GraphManager} Graph manager for brain visualization */
      this.#graphManager = graphManager;
      /** @type {StatisticsManager} Statistics manager for tracking data */
      this.#statisticsManager = statisticsManager;
      /** @type {ParticleManager} Particle manager for visual effects */
      this.#particleManager = particleManager;
      /** @type {boolean} Whether to show fitness graphs */
      this.#showGraphs = false;

      // Initialize population using Array.from (functional pattern)
      const POPULATION_SIZE = SettingsManager.get('POPULATION_SIZE');
      const PAD = SettingsManager.get('PAD');
      this.#fishes = Array.from(
        {
          length: POPULATION_SIZE,
        },
        () => Fish.random(random(PAD, width - PAD), random(PAD, height - PAD)),
      );
    }

    /** @type {string} Current simulation state */
    #state;
    /** @type {number} Current sensory level */
    #currentLevel;
    /** @type {Fish[]} Fish population */
    #fishes;
    /** @type {Shark} Shark entity */
    #shark;
    /** @type {number} Alive fish count */
    #aliveCount;
    /** @type {number} Generation number */
    #generation;
    /** @type {number} Best historical score */
    #bestHistoricalScore;
    /** @type {Fish|null} Current best fish */
    #currentBestFish;
    /** @type {Fish|null} Selected fish for inspection */
    #selectedFish;
    /** @type {UIManager} UI manager */
    #uiManager;
    /** @type {GraphManager} Graph manager */
    #graphManager;
    /** @type {StatisticsManager} Statistics manager */
    #statisticsManager;
    /** @type {ParticleManager} Particle manager */
    #particleManager;
    /** @type {boolean} Whether to show fitness graphs */
    #showGraphs;

    /**
     * Gets the current simulation state.
     * @returns {string} State
     */
    get state() {
      return this.#state;
    }

    /**
     * Gets the current sensory level.
     * @returns {number} Level
     */
    set currentLevel(value) {
      this.#currentLevel = constrain(value, 1, 5);
    }
    get currentLevel() {
      return this.#currentLevel;
    }

    /**
     * Gets the fish population.
     * @returns {Fish[]} Fishes
     */
    get fishes() {
      return this.#fishes;
    }

    /**
     * Sets the fish population (for loading from saved brains).
     * @param {Fish[]} fishes - New fish population
     */
    set fishes(fishes) {
      this.#fishes = fishes;
    }

    /**
     * Gets the shark entity.
     * @returns {Shark} Shark
     */
    get shark() {
      return this.#shark;
    }

    /**
     * Gets the alive count.
     * @returns {number} Alive count
     */
    get aliveCount() {
      return this.#aliveCount;
    }

    /**
     * Gets the generation number.
     * @returns {number} Generation
     */
    get generation() {
      return this.#generation;
    }

    /**
     * Gets the best historical score.
     * @returns {number} Best score
     */
    get bestHistoricalScore() {
      return this.#bestHistoricalScore;
    }

    /**
     * Gets the current best fish.
     * @returns {Fish|null} Best fish
     */
    get currentBestFish() {
      return this.#currentBestFish;
    }

    /**
     * Gets the selected fish for inspection.
     * @returns {Fish|null} Selected fish
     */
    get selectedFish() {
      return this.#selectedFish;
    }

    /**
     * Selects a fish for inspection.
     * @param {Fish|null} fish - Fish to select, or null to deselect
     */
    selectFish(fish) {
      this.#selectedFish = fish;
    }

    /**
     * Creates the next generation using genetic selection.
     *
     * Selection Algorithm (Fitness-Proportionate / Roulette Wheel):
     * 1. Calculate fitness for each fish: fitness = score² (squared to emphasize differences)
     * 2. Sum all fitness values to create the "roulette wheel"
     * 3. To select a parent:
     *    - Generate random number in range [0, totalFitness]
     *    - Walk through fish, accumulating fitness
     *    - Return the fish where accumulated fitness exceeds random number
     * 4. Repeat for each new fish in the population
     *
     * This ensures better-performing fish are more likely to reproduce,
     * but some randomness remains to maintain genetic diversity.
     *
     */
    nextGeneration() {
      this.onGenerationEnd?.();
      // Calculate total fitness and best score using reduce (functional pattern)
      const { sumScore, genBest, totalScore } = this.#fishes.reduce(
        (acc, f) => {
          const fitness = f.score * f.score;
          acc.sumScore += fitness;
          acc.totalScore += f.score;
          acc.genBest = Math.max(acc.genBest, f.score);
          this.#bestHistoricalScore = Math.max(this.#bestHistoricalScore, f.score);
          return acc;
        },
        {
          sumScore: 0,
          genBest: 0,
          totalScore: 0,
        },
      );

      // Record generation statistics
      const averageFitness = totalScore / this.#fishes.length;
      this.#statisticsManager.recordGenerationStats(averageFitness, this.#aliveCount);
      this.#statisticsManager.incrementGeneration();
      this.#statisticsManager.resetCurrentBestScore();

      /**
       * Selects a parent fish using fitness-proportionate selection.
       * Uses linear search for O(n) selection.
       * @private
       * @returns {Fish} Selected parent fish
       */
      const pickParent = () => {
        const r = random(sumScore);
        let runningSum = 0;

        const len = this.#fishes.length;
        for (let i = 0; i < len; i++) {
          const f = this.#fishes[i];
          runningSum += f.score * f.score;
          if (runningSum > r) return f;
        }

        return this.#fishes[len - 1];
      };

      // Create new population using Array.from (functional pattern)
      const POPULATION_SIZE = SettingsManager.get('POPULATION_SIZE');
      const PAD = SettingsManager.get('PAD');
      const MUTATION_RATE = SettingsManager.get('MUTATION_RATE');
      this.#fishes = Array.from(
        {
          length: POPULATION_SIZE,
        },
        () => {
          const parent = pickParent();
          const childBrain = parent.brain.copy();
          childBrain.mutate(MUTATION_RATE);
          return Fish.withBrain(random(PAD, width - PAD), random(PAD, height - PAD), childBrain);
        },
      );

      this.#shark.pos.set(width / 2, height / 2);
      this.#shark.vel.set(0, 0);
      this.#generation++;
      this.#selectedFish = null;
      this.#currentBestFish = null;
    }

    /**
     * Main update loop called every frame.
     * Updates all entities, handles rendering, and triggers next generation when all fish die.
     * Uses optional chaining for safe property access.
     */
    update(render = true) {
      if (this.#state !== Simulation.STATE.SIMULATION || !ctx) return;

      this.#aliveCount = 0;
      let tempBestScore = -1;

      // Update all alive fish and find best using reduce
      for (const f of this.#fishes) {
        if (!f.isDead) {
          f.think(this.#shark, this.#currentLevel);
          f.update();
          const isBest = f === this.#currentBestFish;
          const isSelected = f === this.#selectedFish;
          if (render) f.draw(ctx, isBest, this.#shark, this.#currentLevel, isSelected);
          this.#aliveCount++;

          if (f.score > tempBestScore) {
            tempBestScore = f.score;
            this.#currentBestFish = f;
          }
        }
      }

      this.#shark.hunt(this.#fishes);
      this.#aliveCount = this.#fishes.filter((f) => !f.isDead).length;
      if (this.#selectedFish?.isDead) this.#selectedFish = null;
      this.#shark.update();
      if (render) this.#shark.draw(ctx);

      // Update UI via UIManager
      if (this.#uiManager) {
        this.#uiManager.updateStatistics(
          this.#generation,
          this.#bestHistoricalScore,
          this.#aliveCount,
          this.#currentLevel,
        );
        // Update live statistics overlay if visible
        this.#uiManager.updateGenerationStats(this.#statisticsManager, this.#aliveCount, tempBestScore);
      }

      // Draw particles
      if (render && this.#particleManager && SettingsManager.get('SHOW_PARTICLES')) {
        this.#particleManager.draw(ctx);
      }

      if (this.#aliveCount === 0) {
        this.nextGeneration();
      }
    }

    /**
     * Starts the simulation by transitioning from INTRO to SIMULATION state.
     */
    start() {
      this.#state = Simulation.STATE.SIMULATION;
      if (this.#uiManager) {
        this.#uiManager.showSimulationUI();
      }
    }

    /**
     * Increments the sensory level, constrained to range [1, 5].
     */
    incrementLevel() {
      this.#currentLevel = constrain(this.#currentLevel + 1, 1, 5);
    }

    /**
     * Decrements the sensory level, constrained to range [1, 5].
     */
    decrementLevel() {
      this.#currentLevel = constrain(this.#currentLevel - 1, 1, 5);
    }

    /**
     * Toggles the fitness graphs display.
     */
    toggleGraphs() {
      this.#showGraphs = !this.#showGraphs;
    }

    /**
     * Restarts the simulation with a fresh population.
     * Resets all statistics and entities.
     */
    restart() {
      this.onRestart?.();
      // Reset statistics
      this.#generation = 1;
      this.#bestHistoricalScore = 0;
      this.#currentBestFish = null;
      this.#selectedFish = null;
      this.#aliveCount = 0;

      // Reset shark position
      this.#shark.pos.set(width / 2, height / 2);
      this.#shark.vel.set(0, 0);
      // Create new population with random brains
      const POPULATION_SIZE = SettingsManager.get('POPULATION_SIZE');
      const PAD = SettingsManager.get('PAD');
      this.#fishes = Array.from(
        {
          length: POPULATION_SIZE,
        },
        () => Fish.random(random(PAD, width - PAD), random(PAD, height - PAD)),
      );

      // Reset statistics manager
      this.#statisticsManager.reset();
    }

    /**
     * Static factory method to create a simulation.
     * @static
     * @param {UIManager} uiManager - UI manager instance
     * @param {GraphManager} graphManager - Graph manager instance
     * @param {StatisticsManager} statisticsManager - Statistics manager instance
     * @param {ParticleManager} particleManager - Particle manager instance
     * @returns {Simulation} New simulation instance
     */
    static create(uiManager, graphManager, statisticsManager, particleManager) {
      return new Simulation(uiManager, graphManager, statisticsManager, particleManager);
    }
  }

  /**
   * BrainStorage handles persistence of saved brains using localStorage.
   * Abstracted to allow easy replacement with other storage backends.
   *
   * Provides CRUD operations for brain entries with metadata.
   * Uses JSON serialization for storage and includes error handling.
   */
  class BrainStorage {
    /**
     * Creates a new BrainStorage instance.
     * @constructor
     * @private
     */
    constructor() {
      this.#storageKey = 'neural_network_brains';
    }

    #storageKey;

    /**
     * Saves a brain with its metadata to storage.
     * @param {string} id - Unique identifier for the brain
     * @param {Object} brainData - Serialized brain data
     * @param {Object} metadata - Brain metadata
     * @returns {boolean} Success status
     */
    save(id, brainData, metadata) {
      try {
        const entry = {
          id,
          brainData,
          metadata,
          savedAt: new Date().toISOString(),
        };
        const library = this.#loadLibrary();
        library[id] = entry;
        localStorage.setItem(this.#storageKey, JSON.stringify(library));
        return true;
      } catch (e) {
        console.error('Failed to save brain:', e);
        return false;
      }
    }

    /**
     * Loads a brain from storage.
     * @param {string} id - Brain identifier
     * @returns {Object|null} Brain entry or null if not found
     */
    load(id) {
      const library = this.#loadLibrary();
      return library[id] || null;
    }

    /**
     * Deletes a brain from storage.
     * @param {string} id - Brain identifier
     * @returns {boolean} Success status
     */
    delete(id) {
      try {
        const library = this.#loadLibrary();
        delete library[id];
        localStorage.setItem(this.#storageKey, JSON.stringify(library));
        return true;
      } catch (e) {
        console.error('Failed to delete brain:', e);
        return false;
      }
    }

    /**
     * Gets all saved brains.
     * @returns {Object[]} Array of brain entries
     */
    getAll() {
      const library = this.#loadLibrary();
      return Object.values(library);
    }

    /**
     * Updates metadata for a brain.
     * @param {string} id - Brain identifier
     * @param {Object} metadata - New metadata
     * @returns {boolean} Success status
     */
    updateMetadata(id, metadata) {
      try {
        const library = this.#loadLibrary();
        if (library[id]) {
          library[id].metadata = {
            ...library[id].metadata,
            ...metadata,
          };
          localStorage.setItem(this.#storageKey, JSON.stringify(library));
          return true;
        }
        return false;
      } catch (e) {
        console.error('Failed to update metadata:', e);
        return false;
      }
    }

    /**
     * Clears all saved brains.
     * @returns {boolean} Success status
     */
    clearAll() {
      try {
        localStorage.removeItem(this.#storageKey);
        return true;
      } catch (e) {
        console.error('Failed to clear storage:', e);
        return false;
      }
    }

    /**
     * Loads the library from localStorage.
     * @private
     * @returns {Object} Library object
     */
    #loadLibrary() {
      try {
        const data = localStorage.getItem(this.#storageKey);
        if (!data) return {};
        const parsed = JSON.parse(data);
        return typeof parsed === 'object' && parsed !== null ? parsed : {};
      } catch (e) {
        console.error('Failed to load library:', e);
        return {};
      }
    }
  }

  /**
   * BrainMetadata manages metadata structure for saved brains.
   */
  class BrainMetadata {
    /**
     * Creates default metadata for a brain.
     * @static
     * @param {Object} options - Optional metadata overrides
     * @returns {Object} Metadata object
     */
    static create(options = {}) {
      return {
        name: options.name || 'Untitled Brain',
        dateCreated: options.dateCreated || new Date().toISOString(),
        generation: options.generation || 1,
        fitnessScore: options.fitnessScore || 0,
        survivalTime: options.survivalTime || 0,
        mutationRate: options.mutationRate || 0.1,
        populationSize: options.populationSize || 50,
        sensesLevel: options.sensesLevel || 5,
        notes: options.notes || '',
        version: options.version || '1.0',
        isFavorite: options.isFavorite || false,
        ...options,
      };
    }

    /**
     * Validates metadata structure.
     * @static
     * @param {Object} metadata - Metadata to validate
     * @returns {boolean} Valid status
     */
    static validate(metadata) {
      const required = ['name', 'dateCreated', 'generation', 'fitnessScore'];
      return required.every((field) => metadata.hasOwnProperty(field));
    }
  }

  /**
   * BrainStatistics calculates and displays statistics for neural networks.
   */
  class BrainStatistics {
    /**
     * Calculates statistics for a neural network.
     * @static
     * @param {NeuralNetwork} brain - The neural network to analyze
     * @returns {Object} Statistics object
     */
    static calculate(brain) {
      const stats = {
        architecture: {
          inputs: brain.inputNodes,
          hidden: brain.hiddenNodes,
          outputs: brain.outputNodes,
          totalParameters: 0,
        },
        weights: {
          total: 0,
          average: 0,
          sum: 0,
          max: -Infinity,
          min: Infinity,
          positive: 0,
          negative: 0,
          distribution: [],
        },
      };

      // Count input->hidden weights
      for (let i = 0; i < brain.hiddenNodes; i++) {
        for (let j = 0; j < brain.inputNodes + 1; j++) {
          const weight = brain.getWeightIH(i, j) ?? 0;
          stats.weights.total++;
          stats.weights.sum += weight;
          stats.weights.max = Math.max(stats.weights.max, weight);
          stats.weights.min = Math.min(stats.weights.min, weight);
          if (weight > 0) stats.weights.positive++;
          else if (weight < 0) stats.weights.negative++;
          stats.weights.distribution.push(weight);
        }
      }

      // Count hidden->output weights
      for (let i = 0; i < brain.outputNodes; i++) {
        for (let j = 0; j < brain.hiddenNodes + 1; j++) {
          const weight = brain.getWeightHO(i, j) ?? 0;
          stats.weights.total++;
          stats.weights.sum += weight;
          stats.weights.max = Math.max(stats.weights.max, weight);
          stats.weights.min = Math.min(stats.weights.min, weight);
          if (weight > 0) stats.weights.positive++;
          else if (weight < 0) stats.weights.negative++;
          stats.weights.distribution.push(weight);
        }
      }

      stats.weights.average = stats.weights.total > 0 ? stats.weights.sum / stats.weights.total : 0;
      stats.architecture.totalParameters = stats.weights.total;

      return stats;
    }

    /**
     * Formats statistics for display.
     * @static
     * @param {Object} stats - Statistics object
     * @returns {Object} Formatted statistics
     */
    static format(stats) {
      return {
        architecture: stats.architecture,
        weights: {
          ...stats.weights,
          average: stats.weights.average.toFixed(4),
          max: stats.weights.max.toFixed(4),
          min: stats.weights.min.toFixed(4),
          positivePercent: ((stats.weights.positive / stats.weights.total) * 100).toFixed(1) + '%',
          negativePercent: ((stats.weights.negative / stats.weights.total) * 100).toFixed(1) + '%',
        },
      };
    }
  }

  /**
   * BrainComparison provides side-by-side comparison of two brains.
   */
  class BrainComparison {
    /**
     * Compares two brains and returns comparison data.
     * @static
     * @param {NeuralNetwork} brain1 - First brain
     * @param {NeuralNetwork} brain2 - Second brain
     * @param {Object} metadata1 - First brain metadata
     * @param {Object} metadata2 - Second brain metadata
     * @returns {Object} Comparison data
     */
    static compare(brain1, brain2, metadata1, metadata2) {
      const stats1 = BrainStatistics.calculate(brain1);
      const stats2 = BrainStatistics.calculate(brain2);

      return {
        metadata: {
          name: {
            brain1: metadata1.name,
            brain2: metadata2.name,
          },
          generation: {
            brain1: metadata1.generation,
            brain2: metadata2.generation,
          },
          fitnessScore: {
            brain1: metadata1.fitnessScore,
            brain2: metadata2.fitnessScore,
          },
          survivalTime: {
            brain1: metadata1.survivalTime,
            brain2: metadata2.survivalTime,
          },
          mutationRate: {
            brain1: metadata1.mutationRate,
            brain2: metadata2.mutationRate,
          },
          dateCreated: {
            brain1: metadata1.dateCreated,
            brain2: metadata2.dateCreated,
          },
        },
        architecture: {
          inputs: {
            brain1: stats1.architecture.inputs,
            brain2: stats2.architecture.inputs,
          },
          hidden: {
            brain1: stats1.architecture.hidden,
            brain2: stats2.architecture.hidden,
          },
          outputs: {
            brain1: stats1.architecture.outputs,
            brain2: stats2.architecture.outputs,
          },
          totalParameters: {
            brain1: stats1.architecture.totalParameters,
            brain2: stats2.architecture.totalParameters,
          },
        },
        weights: {
          average: {
            brain1: stats1.weights.average,
            brain2: stats2.weights.average,
          },
          max: {
            brain1: stats1.weights.max,
            brain2: stats2.weights.max,
          },
          min: {
            brain1: stats1.weights.min,
            brain2: stats2.weights.min,
          },
          positive: {
            brain1: stats1.weights.positive,
            brain2: stats2.weights.positive,
          },
          negative: {
            brain1: stats1.weights.negative,
            brain2: stats2.weights.negative,
          },
        },
        differences: {
          fitnessScore: metadata2.fitnessScore - metadata1.fitnessScore,
          generation: metadata2.generation - metadata1.generation,
          averageWeight: stats2.weights.average - stats1.weights.average,
        },
      };
    }
  }

  /**
   * BrainManager orchestrates brain operations and integrates with simulation.
   */
  class BrainManager {
    constructor(storage) {
      this.#storage = storage;
      this.#autoSaveRecordBreakers = false;
    }

    #storage;
    #autoSaveRecordBreakers;

    /**
     * Gets the auto-save record breakers setting.
     * @returns {boolean} Auto-save setting
     */
    get autoSaveRecordBreakers() {
      return this.#autoSaveRecordBreakers;
    }

    /**
     * Sets the auto-save record breakers setting.
     * @param {boolean} value - Auto-save value
     */
    set autoSaveRecordBreakers(value) {
      this.#autoSaveRecordBreakers = value;
    }

    /**
     * Saves a brain with metadata.
     * @param {NeuralNetwork} brain - Brain to save
     * @param {Object} metadata - Metadata
     * @returns {string|null} Brain ID or null if failed
     */
    saveBrain(brain, metadata) {
      const id = this.#generateId();
      const brainData = BrainSerializer.serialize(brain);
      const success = this.#storage.save(id, brainData, metadata);
      return success ? id : null;
    }

    /**
     * Loads a brain by ID.
     * @param {string} id - Brain ID
     * @returns {Object|null} Brain entry or null
     */
    loadBrain(id) {
      return this.#storage.load(id);
    }

    /**
     * Deletes a brain.
     * @param {string} id - Brain ID
     * @returns {boolean} Success status
     */
    deleteBrain(id) {
      return this.#storage.delete(id);
    }

    /**
     * Gets all saved brains.
     * @returns {Object[]} Array of brain entries
     */
    getAllBrains() {
      return this.#storage.getAll();
    }

    /**
     * Updates brain metadata.
     * @param {string} id - Brain ID
     * @param {Object} metadata - New metadata
     * @returns {boolean} Success status
     */
    updateBrainMetadata(id, metadata) {
      return this.#storage.updateMetadata(id, metadata);
    }

    /**
     * Duplicates a brain.
     * @param {string} id - Brain ID to duplicate
     * @returns {string|null} New brain ID or null if failed
     */
    duplicateBrain(id) {
      const entry = this.#storage.load(id);
      if (!entry) return null;

      const newId = this.#generateId();
      const newMetadata = {
        ...entry.metadata,
        name: entry.metadata.name + ' (Copy)',
        dateCreated: new Date().toISOString(),
      };

      const success = this.#storage.save(newId, entry.brainData, newMetadata);
      return success ? newId : null;
    }

    /**
     * Generates a unique ID for a brain.
     * @private
     * @returns {string} Unique ID
     */
    #generateId() {
      return 'brain_' + Date.now() + '_' + Math.random().toString(36).substring(2, 11);
    }
  }

  /**
   * BrainLibrary is the main management interface for saved brains.
   * Handles UI rendering, search, sort, and brain operations.
   */
  class BrainLibrary {
    constructor(brainManager) {
      this.#brainManager = brainManager;
      this.#brains = [];
      this.#filteredBrains = [];
      this.#searchQuery = '';
      this.#sortBy = 'dateCreated';
      this.#sortOrder = 'desc';
      this.#selectedBrainId = null;
      this.#comparisonMode = false;
      this.#comparisonIds = [];
    }

    #brainManager;
    #brains;
    #filteredBrains;
    #searchQuery;
    #sortBy;
    #sortOrder;
    #selectedBrainId;
    #comparisonMode;
    #comparisonIds;

    /**
     * Loads all brains from storage.
     */
    loadBrains() {
      this.#brains = this.#brainManager.getAllBrains();
      this.#applyFilters();
    }

    /**
     * Refreshes the brain list.
     */
    refresh() {
      this.loadBrains();
      this.render();
    }

    /**
     * Sets the search query.
     * @param {string} query - Search query
     */
    setSearchQuery(query) {
      this.#searchQuery = query;
      this.#applyFilters();
      this.render();
    }

    /**
     * Sets the sort field.
     * @param {string} field - Sort field
     */
    setSortBy(field) {
      if (this.#sortBy === field) {
        this.#sortOrder = this.#sortOrder === 'asc' ? 'desc' : 'asc';
      } else {
        this.#sortBy = field;
        this.#sortOrder = 'desc';
      }
      this.#applyFilters();
      this.render();
    }

    /**
     * Applies search and sort filters.
     * @private
     */
    #applyFilters() {
      this.#filteredBrains = this.#brains.filter((brain) => {
        const metadata = brain.metadata;
        return (
          metadata.name.toLowerCase().includes(this.#searchQuery.toLowerCase()) ||
          metadata.notes?.toLowerCase().includes(this.#searchQuery.toLowerCase())
        );
      });

      this.#filteredBrains.sort((a, b) => {
        const aVal = a.metadata[this.#sortBy];
        const bVal = b.metadata[this.#sortBy];
        const comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        return this.#sortOrder === 'asc' ? comparison : -comparison;
      });
    }

    /**
     * Selects a brain for viewing.
     * @param {string} id - Brain ID
     */
    selectBrain(id) {
      this.#selectedBrainId = id;
      this.render();
    }

    /**
     * Toggles comparison mode.
     * @param {string} id - Brain ID to add/remove from comparison
     */
    toggleComparison(id) {
      const index = this.#comparisonIds.indexOf(id);
      if (index > -1) {
        this.#comparisonIds.splice(index, 1);
      } else if (this.#comparisonIds.length < 2) {
        this.#comparisonIds.push(id);
      }
      this.#comparisonMode = this.#comparisonIds.length === 2;
      this.render();
    }

    /**
     * Gets the current sort field.
     * @returns {string} Sort field
     */
    get sortBy() {
      return this.#sortBy;
    }

    /**
     * Gets the selected brain ID.
     * @returns {string|null} Selected brain ID
     */
    get selectedBrainId() {
      return this.#selectedBrainId;
    }

    /**
     * Gets the comparison IDs.
     * @returns {string[]} Comparison IDs
     */
    get comparisonIds() {
      return this.#comparisonIds;
    }

    /**
     * Renders the brain library UI.
     */
    render() {
      const container = document.getElementById('brain-library-container');
      if (!container) return;

      container.innerHTML = this.#renderHeader() + this.#renderControls() + this.#renderBrainList();

      // Trigger animation for detail panel if visible
      const detailPanel = container.querySelector('.brain-detail-panel');
      if (detailPanel) {
        requestAnimationFrame(() => {
          detailPanel.classList.add('visible');
        });
      }
    }

    /**
     * Renders the header.
     * @private
     */
    #renderHeader() {
      return `
		<div class="brain-library-header">
			
			<p class="brain-count">${this.#filteredBrains.length} brain${this.#filteredBrains.length !== 1 ? 's' : ''} saved</p>
		</div>
	`;
    }

    /**
     * Renders the controls.
     * @private
     */
    #renderControls() {
      return `
		<div class="brain-library-controls">
			<div class="search-box">
				<input type="text" id="brain-search" placeholder="Search brains..." aria-label="Search brains" value="${escapeText(this.#searchQuery)}">
			</div>
			<div class="sort-controls">
				<select id="brain-sort" aria-label="Sort saved brains by">
					<option value="dateCreated" ${this.#sortBy === 'dateCreated' ? 'selected' : ''}>Date Saved</option>
					<option value="name" ${this.#sortBy === 'name' ? 'selected' : ''}>Name</option>
					<option value="generation" ${this.#sortBy === 'generation' ? 'selected' : ''}>Generation</option>
					<option value="fitnessScore" ${this.#sortBy === 'fitnessScore' ? 'selected' : ''}>Fitness Score</option>
				</select>
				<button id="sort-order" aria-label="Reverse sort order" class="icon-button">${this.#sortOrder === 'asc' ? '↑' : '↓'}</button>
			</div>
		</div>
	`;
    }

    /**
     * Renders the brain list.
     * @private
     */
    #renderBrainList() {
      if (this.#comparisonMode) {
        return this.#renderComparison();
      }

      if (this.#filteredBrains.length === 0) {
        return this.#brains.length
          ? '<div class="empty-state">No brains match your search.</div>'
          : '<div class="empty-state"><div class="empty-icon"><svg viewBox="0 0 80 60" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M11 10L40 17 11 50 40 43 11 10M11 30L40 17 69 30 40 43 11 30M11 30H69"/><g fill="#0a2130"><circle cx="11" cy="10" r="5"/><circle cx="11" cy="30" r="5"/><circle cx="11" cy="50" r="5"/><circle cx="40" cy="17" r="5"/><circle cx="40" cy="43" r="5"/><circle cx="69" cy="30" r="5"/></g></svg></div><h2>Save your first brain</h2><p>Pick a fish in the simulation and choose Save brain. Come back here to compare its network with later generations.</p><a class="launch" href="#simulation">Open simulation →</a></div>';
      }

      return `
		<div class="brain-grid">
			${this.#filteredBrains.map((brain) => this.#renderBrainCard(brain)).join('')}
		</div>
		${this.#selectedBrainId ? this.#renderBrainDetail(this.#selectedBrainId) : ''}
	`;
    }

    /**
     * Renders a brain card.
     * @private
     */
    #renderBrainCard(brain) {
      const isSelected = brain.id === this.#selectedBrainId;
      const isInComparison = this.#comparisonIds.includes(brain.id);
      const metadata = brain.metadata;

      return `
		<div class="brain-card ${isSelected ? 'selected' : ''}" data-id="${brain.id}">
			<div class="brain-card-header">
				<div class="brain-name">${escapeText(metadata.name)}</div>
				${metadata.isFavorite ? '<svg class="favorite-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" stroke="none" width="18" height="18"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' : ''}
			</div>
			<div class="brain-card-stats">
				<div class="stat">
					<span class="label">Generation:</span>
					<span class="value">${metadata.generation}</span>
				</div>
				<div class="stat">
					<span class="label">Fitness:</span>
					<span class="value">${metadata.fitnessScore.toFixed(1)}</span>
				</div>
				<div class="stat">
					<span class="label">Saved:</span>
					<span class="value">${new Date(brain.savedAt).toLocaleDateString()}</span>
				</div>
			</div>
			<div class="brain-card-actions">
				<button class="action-button view" data-action="view" title="View Details">
					<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
				</button>
				<button class="action-button compare ${isInComparison ? 'active' : ''}" data-action="compare" title="Compare">
					<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M18 21V8a2 2 0 0 0-2-2H5"/><path d="M16 3v5"/><path d="M8 3v5"/><path d="M3 3h18"/><path d="M18 21H3"/></svg>
				</button>
				<button class="action-button duplicate" data-action="duplicate" title="Duplicate">
					<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
				</button>
				<button class="action-button rename" data-action="rename" title="Rename">
					<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
				</button>
				<button class="action-button delete" data-action="delete" title="Delete">
					<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
				</button>
			</div>
		</div>
	`;
    }

    /**
     * Renders brain detail view.
     * @private
     */
    #renderBrainDetail(id) {
      const brain = this.#brains.find((b) => b.id === id);
      if (!brain) return '';

      const metadata = brain.metadata;
      const stats = BrainStatistics.format(
        BrainStatistics.calculate(BrainSerializer.deserialize(brain.brainData)),
      );

      return `
		<div class="brain-detail-panel">
			<div class="detail-header">
				<h3>${escapeText(metadata.name)}</h3>
				<button class="close-button" data-action="close-detail">×</button>
			</div>
			<div class="detail-content">
				<div class="detail-section">
					<h4>Metadata</h4>
					<table class="detail-table">
						<tr><td>Generation</td><td>${metadata.generation}</td></tr>
						<tr><td>Fitness Score</td><td>${metadata.fitnessScore.toFixed(2)}</td></tr>
						<tr><td>Survival Time</td><td>${metadata.survivalTime.toFixed(2)}s</td></tr>
						<tr><td>Mutation Rate</td><td>${(metadata.mutationRate * 100).toFixed(1)}%</td></tr>
						<tr><td>Population Size</td><td>${metadata.populationSize}</td></tr>
						<tr><td>Senses Level</td><td>${metadata.sensesLevel}</td></tr>
						<tr><td>Date Created</td><td>${new Date(metadata.dateCreated).toLocaleString()}</td></tr>
						<tr><td>Notes</td><td>${escapeText(metadata.notes || 'None')}</td></tr>
					</table>
				</div>
				<div class="detail-section">
					<h4>Architecture</h4>
					<table class="detail-table">
						<tr><td>Input Neurons</td><td>${stats.architecture.inputs}</td></tr>
						<tr><td>Hidden Neurons</td><td>${stats.architecture.hidden}</td></tr>
						<tr><td>Output Neurons</td><td>${stats.architecture.outputs}</td></tr>
						<tr><td>Total Parameters</td><td>${stats.architecture.totalParameters}</td></tr>
					</table>
				</div>
				<div class="detail-section">
					<h4>Weights</h4>
					<table class="detail-table">
						<tr><td>Total Weights</td><td>${stats.weights.total}</td></tr>
						<tr><td>Average Weight</td><td>${stats.weights.average}</td></tr>
						<tr><td>Max Weight</td><td>${stats.weights.max}</td></tr>
						<tr><td>Min Weight</td><td>${stats.weights.min}</td></tr>
						<tr><td>Positive</td><td>${stats.weights.positive} (${stats.weights.positivePercent})</td></tr>
						<tr><td>Negative</td><td>${stats.weights.negative} (${stats.weights.negativePercent})</td></tr>
					</table>
				</div>
				<div class="detail-actions">
					<button class="primary-button" data-action="load-to-sim">Load to Simulation</button>
					<button class="primary-button" data-action="spawn-population">Spawn Population</button>
					<button class="secondary-button" data-action="toggle-favorite">
						${
              metadata.isFavorite
                ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" stroke="none" class="icon-inline"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>Unfavorite'
                : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon-inline"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>Favorite'
            }
					</button>
				</div>
			</div>
		</div>
	`;
    }

    /**
     * Renders comparison view.
     * @private
     */
    #renderComparison() {
      const brain1 = this.#brains.find((b) => b.id === this.#comparisonIds[0]);
      const brain2 = this.#brains.find((b) => b.id === this.#comparisonIds[1]);

      if (!brain1 || !brain2) {
        this.#comparisonMode = false;
        this.#comparisonIds = [];
        return this.#renderBrainList();
      }

      const comparison = BrainComparison.compare(
        BrainSerializer.deserialize(brain1.brainData),
        BrainSerializer.deserialize(brain2.brainData),
        brain1.metadata,
        brain2.metadata,
      );

      return `
		<div class="comparison-panel">
			<div class="comparison-header">
				<h3>Brain Comparison</h3>
				<button class="close-button" data-action="close-comparison">×</button>
			</div>
			<div class="comparison-content">
				<div class="comparison-brain">
					<h4>${escapeText(brain1.metadata.name)}</h4>
					<table class="comparison-table">
						<tr><th>Field</th><th>Value</th></tr>
						<tr><td>Generation</td><td>${comparison.metadata.generation.brain1}</td></tr>
						<tr><td>Fitness</td><td>${comparison.metadata.fitnessScore.brain1.toFixed(2)}</td></tr>
						<tr><td>Inputs</td><td>${comparison.architecture.inputs.brain1}</td></tr>
						<tr><td>Hidden</td><td>${comparison.architecture.hidden.brain1}</td></tr>
						<tr><td>Outputs</td><td>${comparison.architecture.outputs.brain1}</td></tr>
						<tr><td>Parameters</td><td>${comparison.architecture.totalParameters.brain1}</td></tr>
						<tr><td>Avg Weight</td><td>${comparison.weights.average.brain1.toFixed(4)}</td></tr>
					</table>
				</div>
				<div class="comparison-differences">
					<h4>Differences</h4>
					<table class="comparison-table">
						<tr><td>Fitness</td><td class="${comparison.differences.fitnessScore > 0 ? 'positive' : 'negative'}">${comparison.differences.fitnessScore > 0 ? '+' : ''}${comparison.differences.fitnessScore.toFixed(2)}</td></tr>
						<tr><td>Generation</td><td>${comparison.differences.generation > 0 ? '+' : ''}${comparison.differences.generation}</td></tr>
						<tr><td>Avg Weight</td><td class="${comparison.differences.averageWeight > 0 ? 'positive' : 'negative'}">${comparison.differences.averageWeight > 0 ? '+' : ''}${comparison.differences.averageWeight.toFixed(4)}</td></tr>
					</table>
				</div>
				<div class="comparison-brain">
					<h4>${escapeText(brain2.metadata.name)}</h4>
					<table class="comparison-table">
						<tr><th>Field</th><th>Value</th></tr>
						<tr><td>Generation</td><td>${comparison.metadata.generation.brain2}</td></tr>
						<tr><td>Fitness</td><td>${comparison.metadata.fitnessScore.brain2.toFixed(2)}</td></tr>
						<tr><td>Inputs</td><td>${comparison.architecture.inputs.brain2}</td></tr>
						<tr><td>Hidden</td><td>${comparison.architecture.hidden.brain2}</td></tr>
						<tr><td>Outputs</td><td>${comparison.architecture.outputs.brain2}</td></tr>
						<tr><td>Parameters</td><td>${comparison.architecture.totalParameters.brain2}</td></tr>
						<tr><td>Avg Weight</td><td>${comparison.weights.average.brain2.toFixed(4)}</td></tr>
					</table>
				</div>
			</div>
		</div>
	`;
    }
  }

  /**
   * INITIALIZATION
   * Wire up managers and initialize the simulation.
   */

  // Create managers
  const eventBus = new EventBus();
  const uiManager = new UIManager();
  const graphManager = new GraphManager(ctx);
  const statisticsManager = new StatisticsManager();
  const performanceMonitor = new PerformanceMonitor();
  const particleManager = new ParticleManager();

  // Create brain library managers
  const brainStorage = new BrainStorage();
  const brainManager = new BrainManager(brainStorage);
  const brainLibrary = new BrainLibrary(brainManager);

  // Create animation manager with update callback
  // Cap drawing only. A slower display must preserve the fixed physics step.
  const frameLimit = document.querySelector('#page-settings select');
  let lastDraw = -Infinity;
  const animationManager = new AnimationManager((render) => {
    if (!document.getElementById('page-simulation').classList.contains('active')) return;
    const now = performance.now();
    const interval = 1000 / (Number(frameLimit.value) || Infinity);
    render = render && now - lastDraw >= interval - 1;
    if (render) {
      lastDraw = now;
      ctx.clearRect(0, 0, width, height);
      lab.paint();
    }
    simulation.update(render);
    particleManager.update();
    if (!render) return;
    performanceMonitor.update();
    uiManager.updateFPS(performanceMonitor.fps);
    lab.refresh();
  });

  // Create input manager with all dependencies
  const inputManager = new InputManager(eventBus, uiManager, animationManager, statisticsManager);

  // Create simulation with managers
  const simulation = Simulation.create(uiManager, graphManager, statisticsManager, particleManager);

  // Make particle manager globally accessible for shark to emit particles
  window.simulationParticleManager = particleManager;

  // Wire up event bus listeners
  eventBus.on('simulation:start', () => {
    simulation.start();
  });

  eventBus.on('simulation:restart', () => {
    simulation.restart();
  });

  // Add mouse move listener for brain visualization hover
  canvas.addEventListener('mousemove', (e) => {
    const coords = displayToCanvasCoords(e.clientX, e.clientY);
    graphManager.handleMouseMove(coords.x, coords.y);
  });

  // Add click listener for fish selection
  canvas.addEventListener('click', (e) => {
    const coords = displayToCanvasCoords(e.clientX, e.clientY);

    // Find closest fish to click
    let closestFish = null;
    let closestDist = 30; // Click radius

    for (const fish of simulation.fishes) {
      if (fish.isDead) continue;
      const dist = Math.sqrt((coords.x - fish.pos.x) ** 2 + (coords.y - fish.pos.y) ** 2);
      if (dist < closestDist) {
        closestDist = dist;
        closestFish = fish;
      }
    }

    // Select or deselect fish
    if (closestFish) {
      simulation.selectFish(closestFish);
    } else {
      simulation.selectFish(null);
    }
    if (animationManager.isPaused) lab.refresh(true);
  });

  // Brain Library Navigation
  const btnBrainLibrary = document.getElementById('btn-brain-library');

  if (btnBrainLibrary) {
    btnBrainLibrary.addEventListener('click', () => {
      brainLibrary.loadBrains();
      brainLibrary.render();
      navigateTo('brain-library');
    });
  }

  // Save buttons - these are on the brain library page
  // We need to attach listeners after DOM is ready
  /**
   * Attaches event listeners to save buttons in the brain library.
   * Uses clone-and-replace technique to avoid duplicate listeners.
   */
  const attachSaveButtonListeners = () => {
    const btnSaveCurrent = document.getElementById('btn-save-current');
    if (btnSaveCurrent) {
      // Remove existing listener to avoid duplicates
      btnSaveCurrent.replaceWith(btnSaveCurrent.cloneNode(true));
      const newBtnSaveCurrent = document.getElementById('btn-save-current');
      newBtnSaveCurrent.addEventListener('click', () => {
        showSaveDialog('current');
      });
    }

    const btnSaveChampion = document.getElementById('btn-save-champion');
    if (btnSaveChampion) {
      // Remove existing listener to avoid duplicates
      btnSaveChampion.replaceWith(btnSaveChampion.cloneNode(true));
      const newBtnSaveChampion = document.getElementById('btn-save-champion');
      newBtnSaveChampion.addEventListener('click', () => {
        showSaveDialog('champion');
      });
    }
  };

  // Load brains when navigating to brain library page
  // This must be done after navigateTo is defined on window
  /**
   * Wraps the navigateTo function to trigger brain library refresh
   * when navigating to the brain library page.
   */
  const setupBrainLibraryNavigation = () => {
    if (window.navigateTo) {
      const originalNavigateTo = window.navigateTo;
      window.navigateTo = function (pageId) {
        originalNavigateTo(pageId);
        if (pageId === 'brain-library') {
          brainLibrary.loadBrains();
          brainLibrary.render();
          // Re-attach save button listeners after rendering
          setTimeout(() => attachSaveButtonListeners(), 0);
        }
      };
    }
  };

  // Setup brain library navigation after it's defined
  setupBrainLibraryNavigation();

  // Initialize brain library if on brain-library page on load
  if (document.getElementById('page-brain-library').classList.contains('active')) {
    brainLibrary.loadBrains();
    brainLibrary.render();
    setTimeout(() => attachSaveButtonListeners(), 0);
  }

  // Brain Library Event Delegation
  const brainLibraryContainer = document.getElementById('brain-library-container');
  if (brainLibraryContainer) {
    brainLibraryContainer.addEventListener('click', (e) => {
      const brainCard = e.target.closest('.brain-card');
      const actionButton = e.target.closest('.action-button');
      const detailPanel = e.target.closest('.brain-detail-panel');
      const comparisonPanel = e.target.closest('.comparison-panel');

      // Handle brain card clicks
      if (brainCard && !actionButton) {
        const id = brainCard.dataset.id;
        brainLibrary.selectBrain(id);
        return;
      }

      // Handle action buttons
      if (actionButton) {
        const action = actionButton.dataset.action;
        const card = actionButton.closest('.brain-card');
        const id = card?.dataset.id;

        switch (action) {
          case 'view':
            brainLibrary.selectBrain(id);
            break;
          case 'compare':
            brainLibrary.toggleComparison(id);
            break;
          case 'duplicate':
            brainManager.duplicateBrain(id);
            brainLibrary.refresh();
            break;
          case 'rename':
            showRenameDialog(id);
            break;
          case 'delete':
            showDeleteDialog(id);
            break;
        }
        return;
      }

      // Handle detail panel actions
      if (detailPanel) {
        if (e.target.dataset.action === 'close-detail') {
          brainLibrary.selectBrain(null);
        } else if (e.target.dataset.action === 'load-to-sim') {
          loadBrainToSimulation(brainLibrary.selectedBrainId);
        } else if (e.target.dataset.action === 'spawn-population') {
          spawnPopulationFromBrain(brainLibrary.selectedBrainId);
        } else if (e.target.dataset.action === 'toggle-favorite') {
          toggleFavorite(brainLibrary.selectedBrainId);
        }
        return;
      }

      // Handle comparison panel actions
      if (comparisonPanel) {
        if (e.target.dataset.action === 'close-comparison') {
          brainLibrary.toggleComparison(brainLibrary.comparisonIds[0]);
          brainLibrary.toggleComparison(brainLibrary.comparisonIds[0]);
        }
        return;
      }
    });
  }

  // Controls are recreated when the brain library is filtered or sorted.
  brainLibraryContainer.addEventListener('input', (e) => {
    if (e.target.id !== 'brain-search') return;
    const caret = e.target.selectionStart;
    brainLibrary.setSearchQuery(e.target.value);
    const input = document.getElementById('brain-search');
    input.focus();
    input.setSelectionRange(caret, caret);
  });
  brainLibraryContainer.addEventListener('change', (e) => {
    if (e.target.id === 'brain-sort') brainLibrary.setSortBy(e.target.value);
  });
  brainLibraryContainer.addEventListener('click', (e) => {
    if (e.target.closest('#sort-order')) brainLibrary.setSortBy(brainLibrary.sortBy);
  });

  // Attach listeners immediately
  attachSaveButtonListeners();

  // Modal handling
  const modalOverlay = document.getElementById('modal-overlay');
  const modalClose = document.getElementById('modal-close');
  const modalCancel = document.getElementById('modal-cancel');
  const modalConfirm = document.getElementById('modal-confirm');
  let modalCallback = null;

  if (modalClose) modalClose.addEventListener('click', hideModal);
  if (modalCancel) modalCancel.addEventListener('click', hideModal);
  if (modalConfirm)
    modalConfirm.addEventListener('click', () => {
      const action = modalCallback;
      hideModal();
      if (action) action();
    });

  // Help overlay handling - use event delegation since elements are in hidden containers
  const helpOverlay = document.getElementById('help-overlay');

  // Use event delegation for both help button and close button
  document.addEventListener('click', (e) => {
    const btnHelp = e.target.closest('#btn-help');
    const btnCloseHelp = e.target.closest('#btn-close-help');

    if (btnHelp && helpOverlay) {
      const isVisible = helpOverlay.classList.contains('visible');
      if (isVisible) {
        helpOverlay.classList.remove('visible');
        setTimeout(() => {
          helpOverlay.style.display = 'none';
        }, 300);
      } else {
        helpOverlay.style.display = 'block';
        requestAnimationFrame(() => {
          helpOverlay.classList.add('visible');
        });
      }
    }

    if (btnCloseHelp && helpOverlay) {
      helpOverlay.classList.remove('visible');
      setTimeout(() => {
        helpOverlay.style.display = 'none';
      }, 300);
    }
  });

  // Global keyboard shortcuts for help
  document.addEventListener('keydown', (e) => {
    // Ignore if typing in an input field
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.key === 'h' || e.key === 'H') {
      if (helpOverlay) {
        const isVisible = helpOverlay.classList.contains('visible');
        if (isVisible) {
          helpOverlay.classList.remove('visible');
          setTimeout(() => {
            helpOverlay.style.display = 'none';
          }, 300);
        } else {
          helpOverlay.style.display = 'block';
          requestAnimationFrame(() => {
            helpOverlay.classList.add('visible');
          });
        }
      }
    }
  });

  /**
   * Displays a modal dialog with the specified title and content.
   * @param {string} title - Modal title text
   * @param {string} content - HTML content for the modal body
   * @param {Function|null} callback - Optional callback function to execute on confirmation
   */
  function showModal(title, content, callback) {
    const modalTitle = document.getElementById('modal-title');
    const modalContent = document.getElementById('modal-content');
    const modalDialog = document.querySelector('.modal-dialog');
    if (modalTitle) modalTitle.textContent = title;
    if (modalContent) modalContent.innerHTML = content;
    modalCallback = callback;
    modalOverlay.classList.remove('hidden');

    // Trigger animation
    requestAnimationFrame(() => {
      if (modalDialog) {
        modalDialog.style.opacity = '1';
        modalDialog.style.transform = 'translate(-50%, -50%) scale(1)';
      }
    });
  }

  /**
   * Hides the modal dialog and clears the callback.
   */
  function hideModal() {
    const modalDialog = document.querySelector('.modal-dialog');
    if (modalDialog) {
      modalDialog.style.opacity = '0';
      modalDialog.style.transform = 'translate(-50%, -48%) scale(0.95)';
    }

    setTimeout(() => {
      modalOverlay.classList.add('hidden');
      modalCallback = null;
    }, 300);
  }

  /**
   * Shows a dialog to rename a saved brain.
   * @param {string} id - Brain ID to rename
   */
  function showRenameDialog(id) {
    const brain = brainManager.loadBrain(id);
    if (!brain) return;

    const content = `
	<label>Brain Name:</label>
	<input type="text" id="rename-input" value="${escapeText(brain.metadata.name)}">
`;

    showModal('Rename Brain', content, () => {
      const newName = document.getElementById('rename-input').value;
      if (newName) {
        brainManager.updateBrainMetadata(id, {
          name: newName,
        });
        brainLibrary.refresh();
      }
    });
  }

  /**
   * Shows a confirmation dialog to delete a saved brain.
   * @param {string} id - Brain ID to delete
   */
  function showDeleteDialog(id) {
    const brain = brainManager.loadBrain(id);
    if (!brain) return;

    const content = `
	<p>Are you sure you want to delete "${escapeText(brain.metadata.name)}"?</p>
	<p class="danger-text">This action cannot be undone.</p>
`;

    showModal('Delete Brain', content, () => {
      brainManager.deleteBrain(id);
      brainLibrary.selectBrain(null);
      brainLibrary.refresh();
    });
  }

  /**
   * Shows a dialog to save a brain with custom name and notes.
   * @param {string} type - Either 'champion' (best fish) or 'current' (selected or best)
   */
  function showSaveDialog(type) {
    let fish;
    if (type === 'champion') {
      fish = simulation.currentBestFish;
    } else if (type === 'current') {
      fish = simulation.selectedFish || simulation.currentBestFish;
    }

    if (!fish) {
      showModal(
        'Start a run first',
        '<p>Launch the simulation and then select a fish to save its brain.</p>',
        null,
      );
      return;
    }

    const content = `
	<label>Brain Name:</label>
	<input type="text" id="save-name-input" value="${type === 'champion' ? 'Champion Gen ' + simulation.generation : 'Custom Brain'}">
	<label class="modal-label">Notes:</label>
	<textarea id="save-notes-input" placeholder="Add notes about this brain..."></textarea>
`;

    showModal('Save Brain', content, () => {
      const name = document.getElementById('save-name-input').value;
      const notes = document.getElementById('save-notes-input').value;
      if (name) {
        const metadata = BrainMetadata.create({
          name,
          notes,
          generation: simulation.generation,
          fitnessScore: fish.score,
          mutationRate: SettingsManager.get('MUTATION_RATE'),
          populationSize: SettingsManager.get('POPULATION_SIZE'),
          sensesLevel: simulation.currentLevel,
        });
        const id = brainManager.saveBrain(fish.brain, metadata);
        if (id) {
          brainLibrary.refresh();
          showModal('Success', '<p>Brain saved successfully!</p>', null);
        } else {
          showModal('Error', '<p>Failed to save brain.</p>', null);
        }
      }
    });
  }

  /**
   * Loads a saved brain into the current simulation.
   * Replaces the current best fish's brain with the loaded brain.
   * @param {string} id - Brain ID to load
   */
  function loadBrainToSimulation(id) {
    const entry = brainManager.loadBrain(id);
    if (!entry) return;

    const brain = BrainSerializer.deserialize(entry.brainData);
    simulation.selectFish(null);

    // Replace current best fish with loaded brain
    const target = simulation.fishes.find((f) => !f.isDead);
    if (target) {
      target.brain = brain;
      simulation.selectFish(target);
    }

    // Navigate to simulation page
    window.navigateTo('simulation');
    if (animationManager.isPaused) document.getElementById('btn-pause').click();

    // Ensure simulation UI is visible
    if (animationManager.isPaused) document.getElementById('btn-pause').click();
    if (simulation.state === Simulation.STATE.INTRO) {
      simulation.start();
    }
  }

  /**
   * Creates a new population where all fish have the loaded brain.
   * Useful for testing a specific brain's performance across the entire population.
   * @param {string} id - Brain ID to spawn population from
   */
  function spawnPopulationFromBrain(id) {
    const entry = brainManager.loadBrain(id);
    if (!entry) return;

    const brain = BrainSerializer.deserialize(entry.brainData);
    const POPULATION_SIZE = SettingsManager.get('POPULATION_SIZE');
    const PAD = SettingsManager.get('PAD');

    // Create new population with the loaded brain
    simulation.restart();
    simulation.fishes = Array.from(
      {
        length: POPULATION_SIZE,
      },
      () => Fish.withBrain(random(PAD, width - PAD), random(PAD, height - PAD), brain.copy()),
    );

    // Reset shark position
    simulation.shark.pos.set(width / 2, height / 2);

    // Navigate to simulation page
    window.navigateTo('simulation');

    // Ensure simulation UI is visible
    if (simulation.state === Simulation.STATE.INTRO) {
      simulation.start();
    }
  }

  /**
   * Toggles the favorite status of a saved brain.
   * @param {string} id - Brain ID to toggle favorite status
   */
  function toggleFavorite(id) {
    const brain = brainManager.loadBrain(id);
    if (!brain) return;

    brainManager.updateBrainMetadata(id, {
      isFavorite: !brain.metadata.isFavorite,
    });
    brainLibrary.refresh();
  }

  // Auto-save record-breaking brains
  const autoSaveCheckbox = document.getElementById('auto-save-record');
  if (autoSaveCheckbox) {
    autoSaveCheckbox.addEventListener('change', (e) => {
      brainManager.autoSaveRecordBreakers = e.target.checked;
    });
  }

  // Settings controls
  const settingPopulation = document.getElementById('setting-population');
  if (settingPopulation) {
    settingPopulation.addEventListener('input', (e) => {
      SettingsManager.set('POPULATION_SIZE', parseInt(e.target.value));
    });
  }

  const settingMutation = document.getElementById('setting-mutation');
  if (settingMutation) {
    settingMutation.addEventListener('input', (e) => {
      SettingsManager.set('MUTATION_RATE', parseInt(e.target.value) / 100);
    });
  }

  const settingSenses = document.getElementById('setting-senses');
  if (settingSenses) {
    settingSenses.addEventListener('input', (e) => {
      simulation.currentLevel = parseInt(e.target.value);
    });
  }

  const settingBrainViz = document.getElementById('setting-brain-viz');
  if (settingBrainViz) {
    settingBrainViz.addEventListener('change', (e) => {
      SettingsManager.set('SHOW_BRAIN_VIZ', e.target.checked);
    });
  }

  const settingFitnessGraphs = document.getElementById('setting-fitness-graphs');
  if (settingFitnessGraphs) {
    settingFitnessGraphs.addEventListener('change', (e) => {
      SettingsManager.set('SHOW_FITNESS_GRAPHS', e.target.checked);
      document.getElementById('fitness').hidden = !e.target.checked;
    });
  }

  const settingParticles = document.getElementById('setting-particles');
  if (settingParticles) {
    settingParticles.addEventListener('change', (e) => {
      SettingsManager.set('SHOW_PARTICLES', e.target.checked);
    });
  }

  eventBus.on('level:increment', () => {
    simulation.incrementLevel();
  });

  eventBus.on('level:decrement', () => {
    simulation.decrementLevel();
  });

  eventBus.on('graphs:toggle', () => {
    document.getElementById('fitness').toggleAttribute('hidden');
  });

  const escapeText = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const lab = createLab({
    simulation,
    animationManager,
    SettingsManager,
    canvas,
    ctx,
    brainManager,
    BrainMetadata,
    showSaveDialog,
  });
  setupExperience();
  simulation.start();

  // Start the animation loop
  animationManager.start();
})();
