/** Category fallbacks when a record has no image_url yet. */
const CATEGORY_IMAGES = {
  Property: '/project-images/property-quarters.jpg',
  'Structural Work': '/project-images/slab-shuttering.jpg',
  'Site Development': '/project-images/compound-wall.jpg',
  Foundation: '/project-images/formwork-deck.jpg',
  Handover: '/project-images/property-office.jpg',
};

export const IMAGE_CATEGORIES = [
  'Property',
  'Structural Work',
  'Site Development',
];

export function getProjectImageSrc(image) {
  if (!image) return CATEGORY_IMAGES.Property;
  if (image.file_url) return image.file_url;
  if (image.image_url) return image.image_url;
  const category = String(image.category || '').trim();
  return CATEGORY_IMAGES[category] || CATEGORY_IMAGES['Structural Work'];
}
