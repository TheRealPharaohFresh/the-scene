import { useState } from "react";
import { Link } from "react-router-dom";
import { BaseSelect } from "../../../components/ui/Select";
import SwipeCard from "./SwipeCard";
import { nearbyMockMembers } from "./locationMath";
import { mockMembers } from "./locationSimulationData";
import "./location-simulation.css";

export default function LocationSimulation() {
  const [members, setMembers] = useState(() => mockMembers.map((member) => ({ ...member })));
  const [viewerId, setViewerId] = useState(mockMembers[0].profile.userId);
  const [radius, setRadius] = useState("");
  const viewer = members.find((member) => member.profile.userId === viewerId)!;
  const results = nearbyMockMembers(members, viewer, radius ? Number(radius) : null);

  return (
    <main className="location-simulation">
      <header>
        <p className="location-simulation__eyebrow">DEVELOPMENT SIMULATION</p>
        <h1>Nearby creatives</h1>
        <p>Fictional Atlanta-area profiles only. No device location or Firebase data is used.</p>
        <Link to="/">Return to The Scene</Link>
      </header>
      <section className="location-simulation__controls" aria-label="Simulation controls">
        <BaseSelect
          name="mock-viewer"
          label="Browsing as"
          value={viewerId}
          onChange={setViewerId}
          options={members.map((member) => ({ value: member.profile.userId, label: member.profile.displayName }))}
        />
        <BaseSelect
          name="mock-radius"
          label="Distance"
          value={radius}
          onChange={setRadius}
          options={[
            { value: "", label: "Any distance" },
            ...[5, 10, 25, 50, 100].map((miles) => ({ value: String(miles), label: `Within ${miles} miles` })),
          ]}
        />
        <label className="location-simulation__sharing">
          <input
            type="checkbox"
            checked={viewer.sharing}
            onChange={(event) => {
              const sharing = event.target.checked;
              setMembers((current) => current.map((member) =>
                member.profile.userId === viewerId ? { ...member, sharing } : member,
              ));
            }}
          />
          Share this mock user's location
        </label>
      </section>
      {!viewer.sharing ? (
        <p role="status">Location sharing is off for this viewer, so distance results are unavailable.</p>
      ) : null}
      <p>Profiles with shared locations are sorted nearest first. Distances are approximate.</p>
      {results.length ? (
        <section className="location-simulation__grid" aria-label="Mock discovery results">
          {results.map(({ member, distance }) => (
            <div className="location-simulation__card" key={member.profile.userId}>
              <SwipeCard profile={member.profile} interactive={false} exiting={null} onSwipe={() => undefined} distanceMiles={distance} />
            </div>
          ))}
        </section>
      ) : (
        <p role="status">No mock profiles match this distance filter.</p>
      )}
    </main>
  );
}
