import type { MockLocation, MockMember } from "./locationSimulationData";

const EARTH_RADIUS_MILES = 3958.7613;

export function distanceInMiles(a: MockLocation, b: MockLocation): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = radians(b.latitude - a.latitude);
  const longitudeDelta = radians(b.longitude - a.longitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude))
    * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function nearbyMockMembers(members: readonly MockMember[], viewer: MockMember, radius: number | null) {
  return members
    .filter((member) => member.profile.userId !== viewer.profile.userId)
    .map((member) => ({
      member,
      distance: viewer.sharing && member.sharing ? distanceInMiles(viewer.location, member.location) : undefined,
    }))
    .filter(({ distance }) => radius === null || (distance !== undefined && distance <= radius))
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
}
