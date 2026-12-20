# h3-to-geojson

A lightweight utility library for converting H3 cells to GeoJSON features and geometries, along with additional tools for working with the [H3 geoindexing system](https://h3geo.org/).

## Features

- Convert H3 cells to GeoJSON Point and Polygon features or geometries.
- Convert coordinates to H3 cells and vice versa.
- Unwrap antimeridian-crossing cell polygons and bounding boxes so rings stay closed and continuous.
- Retrieve deduplicated H3 cells contained within a GeoJSON `Polygon` or `MultiPolygon`.
- Calculate the bounding box (`BBox`) of an H3 cell.
- Get the resolution of an H3 cell.

## Installation

```bash
npm install h3-to-geojson
```

or

```bash
bun add h3-to-geojson
```

## Usage

```ts
import {
  coordToH3,
  h3ToCoord,
  h3ToPointFeature,
  h3ToPolygonFeature,
  getH3InsideGeoJSON,
} from 'h3-to-geojson';

// Convert coordinates to an H3 cell
const coord = [-3.6886, 40.4201]; // Madrid [longitude, latitude]
const resolution = 9;
const h3Cell = coordToH3(coord, resolution);

// Convert an H3 cell back to coordinates
const backToCoord = h3ToCoord(h3Cell);

// Convert an H3 cell to GeoJSON Point / Polygon features
const pointFeature = h3ToPointFeature(h3Cell);
const polygonFeature = h3ToPolygonFeature(h3Cell);

// Retrieve all H3 cells inside a GeoJSON Polygon or MultiPolygon
const geojsonPolygon = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [-3.700647, 40.404397],
      [-3.700647, 40.43498],
      [-3.667943, 40.43498],
      [-3.667943, 40.404397],
      [-3.700647, 40.404397],
    ],
  ],
};
const h3Cells = getH3InsideGeoJSON(geojsonPolygon, resolution);
```

## API

### `getH3Resolution(cell: string): number`

Returns the H3 resolution of `cell`.

### `coordToH3(coord: Position, resolution: number): string`

Converts a GeoJSON coordinate (`[longitude, latitude]`) to an H3 cell index at `resolution`.

### `h3ToCoord(cell: string): Position`

Converts an H3 cell index to its center coordinate in GeoJSON `[longitude, latitude]` order.

### `h3ToPointFeature(cell: string, properties?: GeoJsonProperties): Feature<Point>`

Converts an H3 cell index to a GeoJSON `Point` `Feature`, optionally attaching `properties` (defaults to `{}`).

### `h3ToPointGeometry(cell: string): Point`

Converts an H3 cell index to a GeoJSON `Point` geometry.

### `h3ToPolygonFeature(cell: string, properties?: GeoJsonProperties): Feature<Polygon>`

Converts an H3 cell index to a GeoJSON `Polygon` `Feature`, optionally attaching `properties` (defaults to `{}`). Longitudes are unwrapped relative to the cell center so antimeridian-crossing cells produce narrow, continuous, closed rings.

### `h3ToPolygonGeometry(cell: string): Polygon`

Converts an H3 cell index to a GeoJSON `Polygon` geometry (with the same antimeridian unwrapping as `h3ToPolygonFeature`).

### `getH3BBox(cell: string): BBox`

Returns the bounding box `[minX, minY, maxX, maxY]` of `cell`, derived from `h3ToPolygonFeature` so antimeridian-crossing cells produce continuous bounds with `minX < maxX`.

### `getH3InsideGeoJSON(geojson: Polygon | MultiPolygon, resolution: number): string[]`

Returns all H3 cells at `resolution` inside a GeoJSON `Polygon` or `MultiPolygon`. For `MultiPolygon`, each constituent polygon is queried individually and the resulting cells are deduplicated.

## Development

```bash
bun install
bun run check
bun run coverage
bun run build
```

## License

This project is licensed under the [MIT License](LICENSE).

## Acknowledgements

- Built on top of the [H3-js](https://github.com/uber/h3-js) library.
- GeoJSON utilities powered by [@turf/helpers](https://turfjs.org/).
