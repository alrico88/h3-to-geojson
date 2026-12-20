import { describe, it, expect } from 'vitest';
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
} from '../src/index.ts';
import type { Feature, MultiPolygon, Polygon } from 'geojson';

const sampleH3Cell = '89390cb1b27ffff'; // H3 cell at resolution 9
const sampleCoord = [-3.6886, 40.4201]; // Madrid [longitude, latitude]
const sampleResolution = 9;

describe('H3 Utilities', () => {
  it('should return the correct resolution of an H3 cell', () => {
    const resolution = getH3Resolution(sampleH3Cell);
    expect(resolution).toBe(sampleResolution);
  });

  it('should convert a geographic coordinate to an H3 cell', () => {
    const h3Cell = coordToH3(sampleCoord, sampleResolution);
    expect(h3Cell).toBe(sampleH3Cell);
  });

  it('should convert an H3 cell to a geographic coordinate', () => {
    const coord = h3ToCoord(sampleH3Cell);
    expect(coord).toHaveLength(2);
    expect(coord[0]).toBeCloseTo(sampleCoord[0], 2); // Longitude
    expect(coord[1]).toBeCloseTo(sampleCoord[1], 2); // Latitude
  });

  it('should convert an H3 cell to a GeoJSON Point feature', () => {
    const pointFeature = h3ToPointFeature(sampleH3Cell, {
      h3: sampleH3Cell,
    });
    expect(pointFeature.type).toBe('Feature');
    expect(pointFeature.geometry.type).toBe('Point');
    expect(pointFeature.properties?.h3).toBe(sampleH3Cell);
  });

  it('should convert an H3 cell to a GeoJSON Point geometry', () => {
    const pointGeometry = h3ToPointGeometry(sampleH3Cell);
    expect(pointGeometry.type).toBe('Point');
    expect(pointGeometry.coordinates).toHaveLength(2);
  });

  it('should convert an H3 cell to a GeoJSON Polygon feature', () => {
    const polygonFeature = h3ToPolygonFeature(sampleH3Cell);
    expect(polygonFeature.type).toBe('Feature');
    expect(polygonFeature.geometry.type).toBe('Polygon');
  });

  it('should convert an H3 cell to a GeoJSON Polygon geometry', () => {
    const polygonGeometry = h3ToPolygonGeometry(sampleH3Cell);
    expect(polygonGeometry.type).toBe('Polygon');
    expect(polygonGeometry.coordinates[0]).toBeInstanceOf(Array);
  });

  it('should calculate the bounding box (BBox) of an H3 cell', () => {
    const bbox = getH3BBox(sampleH3Cell);
    expect(bbox).toHaveLength(4);
    expect(bbox[0]).toBeLessThan(bbox[2]); // minX < maxX
    expect(bbox[1]).toBeLessThan(bbox[3]); // minY < maxY
  });

  it('should retrieve H3 cells inside a GeoJSON Polygon', () => {
    const samplePolygon: Feature<Polygon> = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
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

  it('should retrieve deduplicated H3 cells inside a GeoJSON MultiPolygon', () => {
    const polygonA: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [-3.689806973163799, 40.41811157752021],
          [-3.689806973163799, 40.421815052498246],
          [-3.685341087477263, 40.421815052498246],
          [-3.685341087477263, 40.41811157752021],
          [-3.689806973163799, 40.41811157752021],
        ],
      ],
    };
    const polygonB: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [-3.688, 40.419],
          [-3.688, 40.423],
          [-3.683, 40.423],
          [-3.683, 40.419],
          [-3.688, 40.419],
        ],
      ],
    };
    const multiPolygon: MultiPolygon = {
      type: 'MultiPolygon',
      coordinates: [polygonA.coordinates, polygonB.coordinates],
    };

    const cellsA = getH3InsideGeoJSON(polygonA, sampleResolution);
    const cellsB = getH3InsideGeoJSON(polygonB, sampleResolution);
    const expected = new Set([...cellsA, ...cellsB]);
    const h3Cells = getH3InsideGeoJSON(multiPolygon, sampleResolution);

    expect(new Set(h3Cells).size).toBe(h3Cells.length);
    expect(new Set(h3Cells)).toEqual(expected);
  });

  it('should unwrap antimeridian-crossing cell polygons and return canonical RFC 7946 bounding boxes', () => {
    for (const [coord, resolution] of [
      [[179.99, 0], 4],
      [[179.99, 0], 5],
      [[-179.99, -7.6], 5],
    ] as [number[], number][]) {
      const antimeridianCell = coordToH3(coord, resolution);
      const feature = h3ToPolygonFeature(antimeridianCell);
      const ring = feature.geometry.coordinates[0];
      const lons = ring.map(([lon]) => lon);
      const span = Math.max(...lons) - Math.min(...lons);
      const bbox = getH3BBox(antimeridianCell);

      expect(span).toBeLessThan(2);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      expect(bbox[0]).toBeGreaterThanOrEqual(-180);
      expect(bbox[0]).toBeLessThanOrEqual(180);
      expect(bbox[2]).toBeGreaterThanOrEqual(-180);
      expect(bbox[2]).toBeLessThanOrEqual(180);
      expect(bbox[0]).toBeGreaterThan(bbox[2]);
      expect(bbox[2] + 360 - bbox[0]).toBeLessThan(2);
    }
  });

  it('should return full-longitude polar bounding boxes reaching ±90° latitude', () => {
    const northPoleCell = coordToH3([0, 90], 0);
    const northBBox = getH3BBox(northPoleCell);

    expect(northBBox[0]).toBe(-180);
    expect(northBBox[1]).toBeGreaterThan(0);
    expect(northBBox[2]).toBe(180);
    expect(northBBox[3]).toBe(90);

    const southPoleCell = coordToH3([0, -90], 0);
    const southBBox = getH3BBox(southPoleCell);

    expect(southBBox[0]).toBe(-180);
    expect(southBBox[1]).toBe(-90);
    expect(southBBox[2]).toBe(180);
    expect(southBBox[3]).toBeLessThan(0);
  });

  it('should validate resolution in getH3InsideGeoJSON even for empty MultiPolygon', () => {
    const emptyMultiPolygon: MultiPolygon = {
      type: 'MultiPolygon',
      coordinates: [],
    };

    expect(getH3InsideGeoJSON(emptyMultiPolygon, 5)).toEqual([]);

    for (const invalidResolution of [-1, 16, 1.5, NaN]) {
      expect(() => getH3InsideGeoJSON(emptyMultiPolygon, invalidResolution)).toThrow(
        'Resolution should be an integer between 0 and 15'
      );
    }
  });
});
