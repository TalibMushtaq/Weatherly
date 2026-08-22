function removeAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function toLocationKey(name: string, countryCode: string): string {
  const normalized = removeAccents(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  const code = countryCode.toLowerCase().trim();

  return `${normalized}-${code}`;
}
