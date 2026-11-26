export function ratingFor({ title, year }) {
  const query = [title, year].filter(Boolean).join(' ');
  return { url: 'https://www.rottentomatoes.com/search?search=' + encodeURIComponent(query) };
}
