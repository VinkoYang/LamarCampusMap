# About this model

This is a model of the Lamar University campus in Beaumont, Texas, built for learning and exploring. It is not an official map of the university, and it is not a guide for emergencies. The people you meet, their names and what they say are fictional.

## What is measured

- Ground height, building heights, roof slopes, and the position, height and spread of trees: USGS lidar survey (Texas Statewide 2024; the northern edge of campus from the 2016 Neches survey).
- Ground colour, paved areas and the parked cars: USDA NAIP aerial photo taken on 2024-10-17.
- Building outlines, streets and footpaths: OpenStreetMap.
- Number of steps at the main entrances, worked out from lidar height differences. The 45 covered walkways are placed from lidar.

## What is estimated

- The walls of the buildings, modelled by eye from photographs.
- Interiors, traced from published floor plans where we found one, otherwise sketched.
- Benches, lamps, signs, hydrants, flagpoles, bus stops and their routes.
- Traffic, crowds, animals, weather, the times lights go off, and all conversations.

## Licences of this project

- Code of this project: MIT licence.
- Map data built from OpenStreetMap (for example `data/buildings.geojson`, `data/walk/world.json`): Open Database License (ODbL) 1.0, as OpenStreetMap requires.
- Our own 360 photos in `data/panos/`: licence to be confirmed.
