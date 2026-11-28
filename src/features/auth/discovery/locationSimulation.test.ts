import { describe, expect, it } from "vitest";
import { distanceInMiles, nearbyMockMembers } from "./locationMath";
import { mockMembers } from "./locationSimulationData";

describe("location discovery simulation", () => {
  const viewer = mockMembers[0];

  it("calculates known distances, including identical and antipodal points", () => {
    const origin = { latitude: 0, longitude: 0 };
    expect(distanceInMiles(origin, origin)).toBe(0);
    expect(distanceInMiles(origin, { latitude: 0, longitude: 1 })).toBeCloseTo(69.09, 1);
    expect(distanceInMiles(origin, { latitude: 0, longitude: 180 })).toBeCloseTo(12436.82, 0);
    expect(distanceInMiles(viewer.location, mockMembers[1].location)).toBeCloseTo(1, 1);
  });

  it("provides realistic distances and sorts sharing users ahead of opted-out profiles", () => {
    const results = nearbyMockMembers(mockMembers, viewer, null);
    expect(results).toHaveLength(8);
    const distances = results.slice(0, 7).map(({ distance }) => distance!);
    [1, 3, 7, 12, 20, 35, 60].forEach((expected, index) => {
      expect(distances[index]).toBeGreaterThan(expected - 1.5);
      expect(distances[index]).toBeLessThan(expected + 1.5);
    });
    expect(results[7].member.profile.userId).toBe("mock-private");
    expect(results[7].distance).toBeUndefined();
  });

  it("uses unrounded distances for each radius and excludes opted-out users", () => {
    for (const [radius, count] of [[5, 2], [10, 3], [25, 5], [50, 6], [100, 7]] as const) {
      const results = nearbyMockMembers(mockMembers, viewer, radius);
      expect(results).toHaveLength(count);
      expect(results.every(({ distance }) => distance !== undefined && distance <= radius)).toBe(true);
    }
    const boundary = distanceInMiles(viewer.location, mockMembers[1].location);
    expect(nearbyMockMembers(mockMembers, viewer, boundary - 0.00001)).toHaveLength(0);
    expect(nearbyMockMembers(mockMembers, viewer, boundary)).toHaveLength(1);
  });

  it("recalculates when the viewer changes and respects viewer opt-out", () => {
    const otherViewer = mockMembers[2];
    const results = nearbyMockMembers(mockMembers, otherViewer, 5);
    expect(results.map(({ member }) => member.profile.userId)).toEqual(["mock-actor", "mock-viewer", "mock-producer"]);
    const privateViewer = mockMembers[8];
    expect(nearbyMockMembers(mockMembers, privateViewer, 100)).toEqual([]);
    expect(nearbyMockMembers(mockMembers, privateViewer, null).every(({ distance }) => distance === undefined)).toBe(true);
  });
});
