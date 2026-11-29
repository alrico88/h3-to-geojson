import { describe, it, expect } from "vite-plus/test";
import {
  getH3Resolution,
  coordToH3,
  h3ToCoord,
  h3ToPointFeature,
  h3ToPointGeometry,
  h3ToPolygonFeature,
  h3ToPolygonGeometry,
  getH3BBox,
  getH3InsideGeoJSON,
} from "../src/index";
import type { Feature, MultiPolygon, Polygon } from "geojson";

const sampleH3Cell = "89390cb1b27ffff"; // H3 cell at resolution 9
const sampleCoord = [-3.6886, 40.4201]; // Madrid [longitude, latitude]
const sampleResolution = 9;

describe("H3 Utilities", () => {
  it("should return the correct resolution of an H3 cell", () => {
    const resolution = getH3Resolution(sampleH3Cell);
    expect(resolution).toBe(sampleResolution);
  });

  it("should convert a geographic coordinate to an H3 cell", () => {
    const h3Cell = coordToH3(sampleCoord, sampleResolution);
    expect(h3Cell).toBe(sampleH3Cell);
  });

  it("should convert an H3 cell to a geographic coordinate", () => {
    const coord = h3ToCoord(sampleH3Cell);
    expect(coord).toHaveLength(2);
    expect(coord[0]).toBeCloseTo(sampleCoord[0], 2); // Longitude
    expect(coord[1]).toBeCloseTo(sampleCoord[1], 2); // Latitude
  });

  it("should convert an H3 cell to a GeoJSON Point feature", () => {
    const pointFeature = h3ToPointFeature(sampleH3Cell, {
      h3: sampleH3Cell,
    });
    expect(pointFeature.type).toBe("Feature");
    expect(pointFeature.geometry.type).toBe("Point");
    expect(pointFeature.properties?.h3).toBe(sampleH3Cell);
  });

  it("should convert an H3 cell to a GeoJSON Point geometry", () => {
    const pointGeometry = h3ToPointGeometry(sampleH3Cell);
    expect(pointGeometry.type).toBe("Point");
    expect(pointGeometry.coordinates).toHaveLength(2);
  });

  it("should convert an H3 cell to a GeoJSON Polygon feature", () => {
    const polygonFeature = h3ToPolygonFeature(sampleH3Cell);
    expect(polygonFeature.type).toBe("Feature");
    expect(polygonFeature.geometry.type).toBe("Polygon");
  });

  it("should convert an H3 cell to a GeoJSON Polygon geometry", () => {
    const polygonGeometry = h3ToPolygonGeometry(sampleH3Cell);
    expect(polygonGeometry.type).toBe("Polygon");
    expect(polygonGeometry.coordinates[0]).toBeInstanceOf(Array);
  });

  it("should calculate the bounding box (BBox) of an H3 cell", () => {
    const bbox = getH3BBox(sampleH3Cell);
    expect(bbox).toHaveLength(4);
    expect(bbox[0]).toBeLessThan(bbox[2]); // minX < maxX
    expect(bbox[1]).toBeLessThan(bbox[3]); // minY < maxY
  });

  it("should retrieve H3 cells inside a GeoJSON Polygon", () => {
    const samplePolygon: Feature<Polygon> = {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-3.689806973163799, 40.41811157752021],
            [-3.689806973163799, 40.421815052498246],
            [-3.685341087477263, 40.421815052498246],
            [-3.685341087477263, 40.41811157752021],
            [-3.689806973163799, 40.41811157752021],
          ],
        ],
      },
      properties: {},
    };

    const h3Cells = getH3InsideGeoJSON(samplePolygon.geometry, sampleResolution);
    expect(h3Cells).toBeInstanceOf(Array);
    expect(h3Cells.length).toBeGreaterThan(0);
    expect(h3Cells.includes(sampleH3Cell)).toBe(true);
    h3Cells.forEach((cell) => {
      expect(getH3Resolution(cell)).toBe(sampleResolution);
    });
  });

  it("should round-trip between coordinates and cells", () => {
    expect(coordToH3(h3ToCoord(sampleH3Cell), sampleResolution)).toBe(sampleH3Cell);
  });

  it("should return coarser parent cells for lower resolutions", () => {
    const cell = coordToH3(sampleCoord, 5);

    expect(getH3Resolution(cell)).toBe(5);
    expect(cell).not.toBe(sampleH3Cell);
  });

  it("should throw for an invalid resolution", () => {
    expect(() => coordToH3(sampleCoord, 16)).toThrowError();
  });

  it("should default Point feature properties to an empty object", () => {
    const pointFeature = h3ToPointFeature(sampleH3Cell);

    expect(pointFeature.properties).toEqual({});
    expect(pointFeature.geometry.coordinates).toEqual(h3ToCoord(sampleH3Cell));
    expect(h3ToPointGeometry(sampleH3Cell)).toEqual(pointFeature.geometry);
  });

  it("should build a closed hexagon ring in [lng, lat] order", () => {
    const polygonFeature = h3ToPolygonFeature(sampleH3Cell, { id: 1 });
    const [ring] = polygonFeature.geometry.coordinates;

    expect(polygonFeature.properties).toEqual({ id: 1 });
    expect(polygonFeature.geometry.coordinates).toHaveLength(1);
    // 6 vertices plus the closing position
    expect(ring).toHaveLength(7);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    ring.forEach(([lng, lat]) => {
      expect(lng).toBeCloseTo(sampleCoord[0], 2);
      expect(lat).toBeCloseTo(sampleCoord[1], 2);
    });
    expect(h3ToPolygonGeometry(sampleH3Cell)).toEqual(polygonFeature.geometry);
  });

  it("should build a pentagon ring for pentagon cells", () => {
    const [ring] = h3ToPolygonGeometry("8009fffffffffff").coordinates;

    expect(ring).toHaveLength(6);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });

  it("should compute a BBox enclosing the cell boundary and center", () => {
    const [minX, minY, maxX, maxY] = getH3BBox(sampleH3Cell);
    const [ring] = h3ToPolygonGeometry(sampleH3Cell).coordinates;
    const lngs = ring.map(([lng]) => lng);
    const lats = ring.map(([, lat]) => lat);
    const [centerLng, centerLat] = h3ToCoord(sampleH3Cell);

    expect(minX).toBe(Math.min(...lngs));
    expect(maxX).toBe(Math.max(...lngs));
    expect(minY).toBe(Math.min(...lats));
    expect(maxY).toBe(Math.max(...lats));
    expect(centerLng).toBeGreaterThan(minX);
    expect(centerLng).toBeLessThan(maxX);
    expect(centerLat).toBeGreaterThan(minY);
    expect(centerLat).toBeLessThan(maxY);
  });

  it("should retrieve H3 cells inside a GeoJSON MultiPolygon", () => {
    const square = (lng: number, lat: number, size: number): number[][][] => [
      [
        [lng, lat],
        [lng + size, lat],
        [lng + size, lat + size],
        [lng, lat + size],
        [lng, lat],
      ],
    ];
    const first = square(-3.69, 40.418, 0.005);
    const second = square(-3.6, 40.45, 0.005);
    const multiPolygon: MultiPolygon = {
      type: "MultiPolygon",
      coordinates: [first, second],
    };

    const cells = getH3InsideGeoJSON(multiPolygon, sampleResolution);
    const firstCells = getH3InsideGeoJSON(
      { type: "Polygon", coordinates: first },
      sampleResolution,
    );
    const secondCells = getH3InsideGeoJSON(
      { type: "Polygon", coordinates: second },
      sampleResolution,
    );

    expect(new Set(cells)).toEqual(new Set([...firstCells, ...secondCells]));
    expect(firstCells.length).toBeGreaterThan(0);
    expect(secondCells.length).toBeGreaterThan(0);
  });

  it("should return no cells for a polygon smaller than a cell at low resolution", () => {
    const tiny: Polygon = {
      type: "Polygon",
      coordinates: [
        [
          [-3.6886, 40.4201],
          [-3.6885, 40.4201],
          [-3.6885, 40.4202],
          [-3.6886, 40.4201],
        ],
      ],
    };

    expect(getH3InsideGeoJSON(tiny, 3)).toEqual([]);
  });
});
