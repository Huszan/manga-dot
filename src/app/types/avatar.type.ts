/** The profile picture a user built. */
export interface AvatarType {
  /** Background, as #rrggbb in lower case. */
  color: string;
  /** One of AVATAR_PATTERNS. */
  pattern: string;
  /** Id of an AvatarFaceType. */
  face: string;
}

export interface AvatarFaceType {
  /** Path of the image in public/avatars, without the extension. */
  id: string;
  name: string;
}

export interface AvatarTitleType {
  title: string;
  faces: AvatarFaceType[];
}
