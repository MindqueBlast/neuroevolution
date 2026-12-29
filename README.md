# Neuroevolution

A browser-based predator–prey simulation. Each fish has a 9–8–2 neural network that steers it around a tank. A shark hunts the closest fish. Fish earn points for survival and a bonus for staying away from walls. When a generation ends, the simulator selects parents in proportion to squared fitness and mutates copies of their networks.

## Explore

- Click a fish to inspect its network. Click empty water to follow the leading fish again.
- Press Space to pause, 1, 2 or 3 for 1×, 2× or 4× speed, and + or − to adjust the available senses.
- Change population and mutation in Settings. Restart for a fresh run. The next population uses the new values.
- Save brains in the Brain Library to inspect, compare or breed them. Storage is local to the browser and site.
- Export CSV before restarting. Each row contains generation, best and mean fitness, population, sensory level, mutation probability and completion status. A zero in the last column marks a partial generation. Settings reflect their values at sampling time.

## Run locally

From the repository directory run `python -m http.server 8000` and open [localhost](http://localhost:8000/). No build step or package installation is required.

Simulation logic, neural networks, storage and navigation live in simulation.js. The dashboard, run history and canvas charts live in lab.js. Edit lab.css for the dashboard and base.css for shared styles.

## License

MIT. See [LICENSE](LICENSE).
