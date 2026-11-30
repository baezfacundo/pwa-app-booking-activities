const AVATAR_COLORS = [
  '#2A4D7A', '#4A90E2', '#50C878', '#FF6B9D', '#FFA500',
  '#8A2BE2', '#DC143C', '#00CED1', '#32CD32', '#FF1493',
];

export function getUserInitials(firstName: string, lastName: string): string {
  const firstInitial = firstName.trim().charAt(0).toUpperCase();
  const lastInitial = lastName.trim().charAt(0).toUpperCase();

  if (!firstInitial && !lastInitial) {
    return '??';
  }

  return `${firstInitial}${lastInitial}` || firstInitial || lastInitial;
}

export function getAvatarColor(firstName: string, lastName: string): string {
  const seed = `${firstName.trim().toLowerCase()}|${lastName.trim().toLowerCase()}`;
  const hash = Array.from(seed).reduce((accumulator, character) => accumulator + character.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}