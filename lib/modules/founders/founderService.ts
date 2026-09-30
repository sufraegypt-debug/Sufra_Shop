export interface SocialLinks {
  facebook?: string;
  email?: string;
  linkedin?: string;
  medium?: string;
  twitter?: string;
  instagram?: string;
}

export interface Founder {
  id: string;
  name: string;
  title: string;
  bio: string;
  imageUrl: string;
  socialLinks: SocialLinks;
}

export const foundersData: Founder[] = [
  {
    id: "adam-amr",
    name: "Adam Amr",
    title: "Ceo",
    bio: "Lorem ipsum dolor sit amet consectetur adipiscing elit Ut et massa mi. Aliquam in hendrerit urna. Pellentesque sit amet sapien fringilla, mattis ligula consectetur, ultrices mauris. Maecenas vitae mattis tellus. Nullam quis imperdiet augue. Vestibulum auctor ornare leo, non suscipit magna interdum eu. Curabitur pellentesque nibh nibh, at maximus ante.",
    imageUrl: "/founder/Group 231.svg",
    socialLinks: {
      facebook: "https://facebook.com",
      email: "mailto:adam@sufra.eg",
      linkedin: "https://linkedin.com/company/sufra-egypt/",
    },
  },
];

export async function getFounders(): Promise<Founder[]> {
  return foundersData;
}

export async function getFounderById(id: string): Promise<Founder | null> {
  const found = foundersData.find(
    (f) => f.id.toLowerCase() === id.toLowerCase() || f.id === "1"
  );
  if (found) return found;
  // Fallback to first founder if default ID or match
  if (id === "1" || id === "adam" || id === "adam-amr") {
    return foundersData[0];
  }
  return null;
}
