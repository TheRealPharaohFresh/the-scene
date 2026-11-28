import type { PublicProfile } from "../../../types/profile";
import type { EntertainmentCategory } from "../../../data/entertainmentRoles";

export type MockLocation = { latitude: number; longitude: number };
export type MockMember = {
  profile: PublicProfile;
  location: MockLocation;
  sharing: boolean;
};

function member(
  userId: string,
  displayName: string,
  category: EntertainmentCategory,
  role: string,
  city: string,
  latitude: number,
  longitude: number,
  bio: string,
  sharing = true,
): MockMember {
  return {
    profile: {
      userId,
      displayName,
      entertainmentCategory: category,
      entertainmentCategories: [category],
      roles: [role],
      bio,
      stateCode: "GA",
      city,
      lookingFor: ["Networking"],
      discoverable: true,
      shared: ["bio", "location", "lookingFor"],
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    location: { latitude, longitude },
    sharing,
  };
}

// Fictional people and approximate Atlanta-area coordinates, never Firebase data.
export const mockMembers: readonly MockMember[] = [
  member("mock-viewer", "Jordan Brooks", "Film", "Director", "Atlanta", 33.7490, -84.3880, "Independent filmmaker looking for collaborators."),
  member("mock-actor", "Amara Ellis", "Film", "Actor", "Atlanta", 33.7635, -84.3880, "Actor drawn to stories with heart."),
  member("mock-musician", "Kai Rivers", "Music", "Artist", "Atlanta", 33.7925, -84.3880, "Musician building a new live set."),
  member("mock-producer", "Drew Carter", "Music", "Producer", "Brookhaven", 33.8430, -84.3630, "Producer interested in new sounds."),
  member("mock-model", "Nia Bennett", "Fashion", "Model", "Sandy Springs", 33.9228, -84.3880, "Model collaborating with local designers."),
  member("mock-photographer", "Sam Ortiz", "Photography", "Photographer", "Roswell", 34.0230, -84.3420, "Portrait photographer exploring visual storytelling."),
  member("mock-director", "Morgan Reed", "Film", "Director", "Canton", 34.2368, -84.4908, "Director developing a short film."),
  member("mock-writer", "Taylor Grant", "Film", "Writer", "Dahlonega", 34.5326, -83.9849, "Writer seeking film and theater collaborators."),
  member("mock-private", "Alex Monroe", "Fashion", "Stylist", "Atlanta", 33.7750, -84.4000, "Stylist interested in creative projects.", false),
];
