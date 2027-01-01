# Vehicle audit (dev only, not deployed)

Serve `dist/` (`cd dist && python3 -m http.server 8765`), then:

- `node run_audit.js <place> [seconds] [port]` runs the traffic for N simulated seconds and counts
  vehicle overlaps, people touched by a vehicle, vehicle corners off the asphalt (footpath),
  sudden jumps and spins, red-light runs, and why stopped vehicles are stopped.
- `./final.sh <port> <label>` runs 60 s on oldcity, camp and deccan.
- `node perf.js <place>` times one `update()` call; `node prof.js` profiles 600 updates.
- `node roots.js <place>` follows chains of waiting vehicles to their root cause (gridlock rings etc.).

Needs Playwright with Chromium.
