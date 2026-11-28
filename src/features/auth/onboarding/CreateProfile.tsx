import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  entertainmentRoles,
  rolesForCategories,
  type EntertainmentCategory,
} from "../../../data/entertainmentRoles";
import { usStates } from "../../../data/usStates";
import { fetchUserProfile, saveUserProfile } from "../../../services/firebase";
import { deletePhoto, photoList } from "../../../services/photos";
import PhotoManager from "../../photos/PhotoManager";
import {
  getCurrentUserId,
  hasCompletedProfile,
  markProfileComplete,
} from "../authService";
import type {
  GenderOption,
  LookingForOption,
  ShareableField,
  UserProfile,
} from "../../../types/profile";
import { SubmitButton } from "../../../components/ui/Button";
import {
  NicknameInput,
  BioInput,
  PortfolioInput,
  SocialMediaInput,
} from "../../../components/ui/Input";
import { GenderSelect } from "../../../components/ui/Select";
import {
  CheckboxItem,
  LookingForCheckbox,
} from "../../../components/ui/Checkbox";
import { DEFAULT_SHARED_FIELDS, fetchPublicSettings } from "../../../services/publicProfiles";
import "./profile-setup.css";

const lookingForOptions: LookingForOption[] = [
  "Friends",
  "Networking",
  "Relationship",
];
const socialFields = [
  {
    key: "instagram",
    label: "Instagram",
    placeholder: "instagram.com/yourname",
  },
  { key: "tiktok", label: "TikTok", placeholder: "tiktok.com/@yourname" },
  { key: "youtube", label: "YouTube", placeholder: "youtube.com/channel/.." },
  { key: "twitter", label: "Twitter", placeholder: "twitter.com/yourhandle" },
  { key: "website", label: "Website", placeholder: "https://" },
] as const;

type SocialFieldKey = (typeof socialFields)[number]["key"];

type CreateProfileProps = {
  editMode?: boolean;
};

const shareOptions: { field: ShareableField; label: string }[] = [
  { field: "bio", label: "My bio" },
  { field: "location", label: "My city" },
  { field: "lookingFor", label: "What I'm looking for" },
  { field: "links", label: "My portfolio and social links" },
];

export default function CreateProfile({ editMode = false }: CreateProfileProps) {
  const navigate = useNavigate();
  const [nickname, setNickname] = useState("");
  const [gender, setGender] = useState<GenderOption>("Prefer not to say");
  const [categories, setCategories] = useState<EntertainmentCategory[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [city, setCity] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [socialMedia, setSocialMedia] = useState<
    Record<SocialFieldKey, string>
  >({
    instagram: "",
    tiktok: "",
    youtube: "",
    twitter: "",
    website: "",
  });
  const [lookingFor, setLookingFor] = useState<LookingForOption[]>([]);
  const [discoverable, setDiscoverable] = useState(true);
  const [shared, setShared] = useState<ShareableField[]>([...DEFAULT_SHARED_FIELDS]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(editMode);
  const [message, setMessage] = useState("");
  const [profileLoadError, setProfileLoadError] = useState("");
  const [profileLoadAttempt, setProfileLoadAttempt] = useState(0);
  const [existingProfile, setExistingProfile] = useState<UserProfile | null>(null);

  const currentRoles = useMemo(() => rolesForCategories(categories), [categories]);

  const selectedState = useMemo(
    () => usStates.find((state) => state.isoCode === stateCode),
    [stateCode],
  );

  useEffect(() => {
    const userId = getCurrentUserId();
    if (!userId) {
      navigate("/login");
      return;
    }

    if (!editMode && hasCompletedProfile(userId)) {
      navigate("/discover");
      return;
    }

    if (!editMode) return;

    let mounted = true;
    void Promise.all([fetchUserProfile(userId), fetchPublicSettings(userId)])
      .then(([profile, savedSettings]) => {
        if (!mounted) return;
        if (!profile) {
          setMessage("No saved profile was found to edit. Create your profile first.");
          return;
        }

        setProfileLoadError("");
        setExistingProfile(profile);
        // Profiles saved before discovery existed have no public copy; keep them hidden until the owner opts in.
        setDiscoverable(savedSettings?.discoverable ?? false);
        if (savedSettings) setShared(savedSettings.shared);
        setNickname(profile.nickname ?? profile.displayName ?? "");
        setGender(profile.gender);
        setCategories(
          profile.entertainmentCategories?.length
            ? profile.entertainmentCategories
            : profile.entertainmentCategory
              ? [profile.entertainmentCategory]
              : [],
        );
        setRoles(profile.roles ?? []);
        setBio(profile.bio ?? "");
        setStateCode(profile.stateCode ?? "");
        setCity(profile.city ?? "");
        setPortfolioUrl(profile.portfolioUrl ?? "");
        setSocialMedia({
          instagram: profile.socialMedia?.instagram ?? "",
          tiktok: profile.socialMedia?.tiktok ?? "",
          youtube: profile.socialMedia?.youtube ?? "",
          twitter: profile.socialMedia?.twitter ?? "",
          website: profile.socialMedia?.website ?? "",
        });
        setLookingFor(profile.lookingFor ?? []);
        setPhotos(photoList(profile));
      })
      .catch((error: unknown) => {
        if (mounted) {
          setProfileLoadError(error instanceof Error ? error.message : "Unable to load your profile.");
        }
      })
      .finally(() => {
        if (mounted) setLoadingProfile(false);
      });

    return () => {
      mounted = false;
    };
  }, [editMode, navigate, profileLoadAttempt]);

  const handleRoleToggle = (role: string) => {
    setRoles((current) =>
      current.includes(role)
        ? current.filter((selected) => selected !== role)
        : [...current, role],
    );
  };

  const handleCategoryToggle = (category: EntertainmentCategory) => {
    const next = categories.includes(category)
      ? categories.filter((item) => item !== category)
      : [...categories, category];
    setCategories(next);
    const availableRoles = new Set(rolesForCategories(next));
    setRoles((current) => current.filter((role) => availableRoles.has(role)));
  };

  const handleSocialChange = (key: SocialFieldKey, value: string) => {
    setSocialMedia((current) => ({ ...current, [key]: value }));
  };

  const handleLookingForToggle = (option: LookingForOption) => {
    setLookingFor((current) =>
      current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option],
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");

    const userId = getCurrentUserId();
    if (!userId) {
      setMessage("No user session found. Please log in again.");
      navigate("/login");
      return;
    }

    if (!categories.length) {
      setMessage("Please select at least one entertainment field.");
      return;
    }
    if (saving) return;

    const profile: UserProfile = {
      ...existingProfile,
      userId,
      displayName: nickname || "",
      nickname: nickname || undefined,
      gender,
      entertainmentCategory: categories[0],
      entertainmentCategories: categories,
      roles,
      bio,
      location: [city.trim(), selectedState?.isoCode].filter(Boolean).join(", "),
      city: city.trim(),
      stateCode: selectedState?.isoCode ?? "",
      portfolioUrl,
      socialMedia,
      lookingFor,
      photos,
      createdAt: existingProfile?.createdAt || new Date().toISOString(),
    };

    try {
      setSaving(true);
      await saveUserProfile(userId, profile, { discoverable, shared });
      await Promise.all(removedPhotos.filter((url) => !photos.includes(url)).map(deletePhoto));
      setRemovedPhotos([]);
      markProfileComplete();
      setMessage(editMode ? "Profile updated." : "Profile saved. Taking you to Discover...");
      if (!editMode) {
        setTimeout(() => navigate("/discover"), 750);
      }
    } catch (error) {
      console.error("CreateProfile save error:", error);
      setMessage(error instanceof Error ? error.message : "Unable to save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loadingProfile) {
    return <div className="profile-setup-state" role="status">Loading profile…</div>;
  }

  if (editMode && !existingProfile) {
    return (
      <div className="profile-setup-state">
        <p role={profileLoadError ? "alert" : "status"}>
          {profileLoadError || message || "Your profile could not be loaded."}
        </p>
        {profileLoadError ? (
          <button
            type="button"
            onClick={() => {
              setProfileLoadError("");
              setMessage("");
              setLoadingProfile(true);
              setProfileLoadAttempt((attempt) => attempt + 1);
            }}
          >
            Retry
          </button>
        ) : null}
        <button type="button" onClick={() => navigate("/discover")}>Back to Discover</button>
      </div>
    );
  }

  return (
    <div className="profile-setup-page">
      <div className="profile-setup-card">
        <header className="profile-setup-header">
          <p className="profile-setup-eyebrow">THE SCENE / YOUR CREATIVE IDENTITY</p>
          <h1>
            {editMode ? "Edit your profile" : "Create your profile"}
          </h1>
          <p>
            Add a nickname, select your entertainment path, and tell the
            community what you are looking for.
          </p>
        </header>

        <form className="profile-setup-form" onSubmit={handleSubmit}>
          <section className="profile-setup-section profile-setup-fields profile-setup-identity">
            <NicknameInput
              label="Nickname (optional)"
              value={nickname}
              onChange={setNickname}
              placeholder="Preferred name"
              maxLength={50}
            />
            <PhotoManager
              photos={photos}
              onChange={setPhotos}
              onRemove={(url) => setRemovedPhotos((current) => [...current, url])}
            />

            <GenderSelect
              value={gender}
              onChange={(value) => setGender(value as GenderOption)}
            />
            <fieldset className="profile-category-picker">
              <legend>Fields you work in</legend>
              <p className="profile-setup-help">
                Choose every field that fits. You can be a music artist and an actor, for example.
              </p>
              <div className="profile-category-grid">
                {(Object.keys(entertainmentRoles) as EntertainmentCategory[]).map((category) => {
                  const selected = categories.includes(category);
                  return (
                    <label
                      key={category}
                      className={`profile-choice${selected ? " profile-choice--selected" : ""}`}
                    >
                      <input
                        type="checkbox"
                        name="entertainment-categories"
                        value={category}
                        checked={selected}
                        onChange={() => handleCategoryToggle(category)}
                      />
                      <span>{category}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </section>

          <section className="profile-setup-section">
            <div className="profile-section-heading">
              <h2>Choose your roles</h2>
              <span>{roles.length} selected</span>
            </div>
            <p className="profile-setup-help">Role options combine the fields you selected above.</p>
            <div className="profile-role-grid">
              {categories.length ? (
                currentRoles.map((role) => (
                  <label
                    key={role}
                    className={`profile-choice${roles.includes(role) ? " profile-choice--selected" : ""}`}
                  >
                    <input
                      type="checkbox"
                      name="profile-roles"
                      value={role}
                      checked={roles.includes(role)}
                      onChange={() => handleRoleToggle(role)}
                    />
                    <span>{role}</span>
                  </label>
                ))
              ) : (
                <p className="profile-setup-help">Choose one or more fields to see relevant roles.</p>
              )}
            </div>
          </section>

          <section className="profile-setup-section profile-setup-fields profile-setup-details">
            <BioInput
              label="Bio (max 1500 characters)"
              value={bio}
              onChange={(value) => {
                if (value.length <= 1500) setBio(value);
              }}
              placeholder="Tell people who you are, what you do, and what you are looking for."
              maxLength={1500}
            />

            <div className="profile-location-and-portfolio">
              <div className="profile-location-fields">
                <label className="profile-form-label">
                  State or territory
                  <select
                    value={stateCode}
                    onChange={(e) => {
                      setStateCode(e.target.value);
                      setCity("");
                    }}
                  >
                    <option value="">Select State</option>

                    {usStates.map((state) => (
                      <option key={state.isoCode} value={state.isoCode}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="profile-form-label">
                  City
                  <input
                    type="text"
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    disabled={!stateCode}
                    maxLength={100}
                    placeholder="Enter a city"
                    aria-label="City"
                  />
                </label>
              </div>

              <PortfolioInput
                label="Portfolio link"
                value={portfolioUrl}
                onChange={setPortfolioUrl}
                placeholder="https://yourportfolio.com"
                maxLength={2048}
              />
            </div>
          </section>

          <section className="profile-setup-section">
            <h2>Social media</h2>
            <div className="profile-social-grid">
              {socialFields.map(({ key, label, placeholder }) => (
                <SocialMediaInput
                  key={key}
                  name={`social-${key}-input`}
                  label={label}
                  value={socialMedia[key]}
                  onChange={(value) => handleSocialChange(key, value)}
                  placeholder={placeholder}
                  maxLength={2048}
                />
              ))}
            </div>
          </section>

          <section className="profile-setup-section">
            <h2>What are you looking for?</h2>
            <div className="profile-toggle-list">
              {lookingForOptions.map((option) => (
                <LookingForCheckbox
                  key={option}
                  label={option}
                  checked={lookingFor.includes(option)}
                  onChange={() => handleLookingForToggle(option)}
                  className="profile-setup-check"
                />
              ))}
            </div>
          </section>

          <section className="profile-setup-section">
            <h2>Visibility</h2>
            <CheckboxItem
              name="discoverable-checkbox"
              label="Let other members find me in Discover"
              checked={discoverable}
              onChange={() => setDiscoverable((current) => !current)}
              className="profile-setup-check"
            />
            {discoverable ? (
              <div className="profile-visibility-options">
                <p>
                  Always shown: nickname, fields, roles, and state. Choose what else members can see:
                </p>
                {shareOptions.map(({ field, label }) => (
                  <CheckboxItem
                    key={field}
                    name={`share-${field}`}
                    label={label}
                    checked={shared.includes(field)}
                    onChange={() =>
                      setShared((current) =>
                        current.includes(field) ? current.filter((item) => item !== field) : [...current, field],
                      )
                    }
                    className="profile-setup-check"
                  />
                ))}
              </div>
            ) : null}
            <p className="profile-setup-help profile-privacy-note">
              Your email and gender always stay private. You can change this any time.
            </p>
          </section>

          <div className="profile-setup-actions">
            <SubmitButton disabled={saving}>{saving ? "Saving..." : editMode ? "Save changes" : "Save profile"}</SubmitButton>
            {saving ? (
              <span>Saving profile...</span>
            ) : null}
            {message ? <span role="status">{message}</span> : null}
          </div>
        </form>
      </div>
    </div>
  );
}
