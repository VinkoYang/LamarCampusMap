# Vehicles

Cars come from the "Cars Bundle" by Quaternius (CC0). Pickups and vans are cut from its SUV. The buses, the campus shuttle and the bikes are modelled by our own code.

| File | Content | Author | Source | Licence | What we changed | Used in | Checked |
|---|---|---|---|---|---|---|---|
| Cars Bundle | car models | Quaternius | https://quaternius.com/packs/cars.html (we took it from poly.pizza; exact page to be confirmed) | CC0 | converted to our format; pickup and van cut from the SUV; parked-car colours from the aerial photo | `data/walk/vehicles.bin`, `vehicles.json`, `js/walk/vehicles.js`, `traffic.js` | 2026-12-25 |
| City bus, campus shuttle, other car shapes, bikes | vehicles | this project | `tools/build_vehicles.py`, `tools/build_cars.py`, `js/walk/bikes.js` | MIT (code) | — | same, and `js/walk/bikes.js` | 2026-12-25 |
