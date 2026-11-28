export const entertainmentRoles = {
  Music: [
    "Producer",
    "Songwriter",
    "Artist",
    "DJ",
    "Audio Engineer",
    "Mix Engineer",
    "Mastering Engineer",
    "Music Supervisor",
    "A&R",
    "Manager",
    "Publisher",
  ],
  Television: [
    "Actor",
    "Director",
    "Writer",
    "Producer",
    "Editor",
    "Cinematographer",
    "Showrunner",
  ],
  Film: [
    "Actor",
    "Director",
    "Writer",
    "Producer",
    "Editor",
    "Cinematographer",
    "Composer",
    "Production Designer",
    "VFX Artist",
    "Casting Director",
  ],
  Comedy: [
    "Stand Up Comedian",
    "Writer",
    "Actor",
    "Creator",
    "Podcast Host",
  ],
  "Social Media": [
    "Creator",
    "Influencer",
    "Content Strategist",
    "Community Manager",
    "Video Editor",
    "Social Media Manager",
  ],
  Gaming: [
    "Streamer",
    "Game Developer",
    "Esports Athlete",
    "Game Designer",
    "Community Manager",
    "Caster",
    "Content Creator",
  ],
  Theater: [
    "Actor",
    "Director",
    "Playwright",
    "Stage Manager",
    "Lighting Designer",
    "Costume Designer",
    "Choreographer",
  ],
  Fashion: [
    "Model",
    "Designer",
    "Stylist",
    "Photographer",
    "Makeup Artist",
    "Brand Strategist",
    "Fashion Blogger",
  ],
  Dance: [
    "Dancer",
    "Choreographer",
    "Instructor",
    "Creative Director",
    "Movement Coach",
  ],
  Photography: [
    "Photographer",
    "Photo Editor",
    "Producer",
    "Creative Director",
    "Retoucher",
  ],
  Other: [
    "Creative Consultant",
    "Talent Manager",
    "Event Producer",
    "Publicist",
    "Writer",
  ],
} as const;

export type EntertainmentCategory = keyof typeof entertainmentRoles;
export type EntertainmentRole = (typeof entertainmentRoles)[EntertainmentCategory][number];

export function rolesForCategories(categories: readonly EntertainmentCategory[]): string[] {
  const roles = new Set<string>();
  for (const category of categories) {
    for (const role of entertainmentRoles[category]) roles.add(role);
  }
  return [...roles];
}
