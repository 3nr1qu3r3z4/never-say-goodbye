"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { validatePhoto } from "@/lib/profile-photo";
import { validCalendarDate } from "@/lib/family-calendar";
import { profileEditorMessages, type ProfileEditorMessages } from "@/lib/locales/profile-editor";
import { profileSetupMessages } from "@/lib/locales/profile-setup";

export type ProfileSaveResult = {
  error?: string;
  success?: string;
};

function validateProfileDetails(
  displayName: string,
  descriptors: string[],
  location: string,
  personalMotto: string,
  messages: ProfileEditorMessages,
): string | undefined {
  if (displayName.length < 1 || displayName.length > 120) {
    return messages.nameLength;
  }
  if (descriptors.some((descriptor) => descriptor.length > 40)) {
    return messages.descriptorLength;
  }
  if (location.length > 120 || personalMotto.length > 120) {
    return messages.fieldLength;
  }
}

export async function saveProfilePhoto(
  value: string,
): Promise<ProfileSaveResult> {
  console.info("[profile-photo] server save received");
  const user = await requireUser();
  const messages = profileEditorMessages[user.preferredLanguage];
  const photoData = validatePhoto(value, { tooLarge: messages.photoTooLarge, wrongType: messages.photoType, invalid: messages.photoInvalid });
  if (typeof photoData !== "string") {
    console.warn("[profile-photo] server validation rejected photo");
    return photoData;
  }

  const sql = getSql();
  console.info("[profile-photo] database save started");
  await sql`
    UPDATE users
    SET profile_photo_data = ${photoData},
        updated_at = ${new Date().toISOString()}
    WHERE id = ${user.id}
  `;
  console.info("[profile-photo] database save completed");
  revalidatePath("/my-profile");
  revalidatePath("/my-profile/preview");
  revalidatePath("/dashboard");

  return { success: messages.photoSaved };
}

export async function saveProfile(
  formData: FormData,
): Promise<ProfileSaveResult> {
  const user = await requireUser();
  const messages = profileEditorMessages[user.preferredLanguage];
  const displayNameField = formData.get("displayName");
  const descriptorOneField = formData.get("descriptorOne");
  const descriptorTwoField = formData.get("descriptorTwo");
  const descriptorThreeField = formData.get("descriptorThree");
  const bioField = formData.get("bio");
  const locationField = formData.get("location");
  const mottoField = formData.get("personalMotto");
  const photoField = formData.get("photoData");

  if (
    typeof displayNameField !== "string" ||
    typeof descriptorOneField !== "string" ||
    typeof descriptorTwoField !== "string" ||
    typeof descriptorThreeField !== "string" ||
    typeof bioField !== "string" ||
    typeof locationField !== "string" ||
    typeof mottoField !== "string"
  ) {
    return { error: messages.incomplete };
  }

  const displayName = displayNameField.trim();
  const descriptorOne = descriptorOneField.trim();
  const descriptorTwo = descriptorTwoField.trim();
  const descriptorThree = descriptorThreeField.trim();
  const bio = bioField.trim();
  const location = locationField.trim();
  const personalMotto = mottoField.trim();
  const validationError = validateProfileDetails(
    displayName, [descriptorOne, descriptorTwo, descriptorThree], location, personalMotto, messages,
  );
  if (validationError) return { error: validationError };
  if (bio.length > 1000) {
    return { error: messages.fieldLength };
  }

  let photoData: string | null = null;
  if (photoField !== null && photoField !== "") {
    const validatedPhoto = validatePhoto(photoField, { tooLarge: messages.photoTooLarge, wrongType: messages.photoType, invalid: messages.photoInvalid });
    if (typeof validatedPhoto !== "string") return validatedPhoto;
    photoData = validatedPhoto;
  }

  const sql = getSql();
  await sql`
    UPDATE users
    SET display_name = ${displayName},
        bio = ${bio},
        descriptor_one = ${descriptorOne},
        descriptor_two = ${descriptorTwo},
        descriptor_three = ${descriptorThree},
        location = ${location || null},
        personal_motto = ${personalMotto || null},
        profile_photo_data = COALESCE(${photoData}, profile_photo_data),
        updated_at = ${new Date().toISOString()}
    WHERE id = ${user.id}
  `;
  revalidatePath("/my-profile");
  revalidatePath("/my-profile/preview");
  revalidatePath("/my-profile/setup");
  revalidatePath("/dashboard");

  return { success: messages.profileSaved };
}

export async function saveProfileSetup(formData: FormData): Promise<ProfileSaveResult> {
  const user = await requireUser();
  const m = profileSetupMessages[user.preferredLanguage];
  const birthdayField = formData.get("birthDate");
  if (birthdayField !== null && typeof birthdayField !== "string") return { error: m.birthdayInvalid };
  const birthday = typeof birthdayField === "string" ? birthdayField.trim() : null;
  if (birthday && (!validCalendarDate(birthday) || Number(birthday.slice(0, 4)) < 1000)) {
    return { error: m.birthdayInvalid };
  }
  const fields = [
    "displayName", "descriptorOne", "descriptorTwo", "descriptorThree",
    "birthplace", "location", "personalMotto", "discoverability",
  ] as const;
  const values = fields.map((field) => formData.get(field));
  if (!values.every((value): value is string => typeof value === "string")) {
    return { error: m.fieldsInvalid };
  }

  const [
    displayName, descriptorOne, descriptorTwo, descriptorThree,
    birthplace, location, personalMotto, discoverability,
  ] = values.map((value) => value.trim());
  const validationError = validateProfileDetails(
    displayName, [descriptorOne, descriptorTwo, descriptorThree], location, personalMotto, profileEditorMessages[user.preferredLanguage],
  );
  if (validationError) return { error: validationError };
  if (birthplace.length > 120) {
    return { error: m.birthplaceInvalid };
  }
  if (!["private", "searchable", "public"].includes(discoverability)) {
    return { error: m.visibilityInvalid };
  }

  const sql = getSql();
  const [updated] = await sql`
    UPDATE users
    SET display_name = ${displayName},
        descriptor_one = ${descriptorOne},
        descriptor_two = ${descriptorTwo},
        descriptor_three = ${descriptorThree},
        birthplace = ${birthplace || null},
        location = ${location || null},
        personal_motto = ${personalMotto || null},
        discoverability = ${discoverability},
        birth_date = CASE WHEN ${birthdayField !== null} THEN ${birthday || null}::date ELSE birth_date END,
        updated_at = ${new Date().toISOString()}
    WHERE id = ${user.id}
      AND (${birthdayField === null} OR ${birthday || null}::date IS NOT DISTINCT FROM birth_date OR (
        (${birthday || null}::date IS NULL OR birth_year IS NULL OR EXTRACT(YEAR FROM ${birthday || null}::date) = birth_year)
        AND (${birthday || null}::date IS NULL OR memorial_date IS NULL OR ${birthday || null}::date <= memorial_date)
        AND NOT EXISTS (
          SELECT 1 FROM family_tree_milestones m JOIN legacy_tree_members member
            ON member.tree_id = m.tree_id AND member.user_id = m.user_id
          WHERE m.user_id = ${user.id} AND m.kind = 'birthday'
        )
      ))
    RETURNING id
  `;
  if (!updated) return { error: m.conflict };
  revalidatePath("/my-profile");
  revalidatePath("/my-profile/setup");
  revalidatePath("/my-profile/preview");
  revalidatePath("/dashboard");
  revalidatePath("/legacy-controls");
  revalidatePath("/search");
  revalidatePath("/family-calendar");
  revalidatePath("/legacy-tree");
  return { success: m.saved };
}
