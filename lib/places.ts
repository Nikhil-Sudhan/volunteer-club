import data from "./places.json";

export type Place = {
  id: string;
  name: string;
  type: "country" | "state" | "city";
  within?: string;
  country: string;
  lat: number;
  lng: number;
};
export type LatLng = { lat: number; lng: number };

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const abroad = (id: string, name: string, type: Place["type"], country: string, lat: number, lng: number, within?: string): Place => ({
  id, name, type, country, lat, lng, within,
});

export const places: Place[] = [
  { id: "in", name: "India", type: "country", country: "India", lat: 22, lng: 79 },
  ...(data.states as [string, number, number][]).map(
    ([name, lat, lng]): Place => ({ id: `in-${slug(name)}`, name, type: "state", within: "India", country: "India", lat, lng }),
  ),
  ...(data.cities as [string, number, number, string][]).map(
    ([name, lat, lng, within]): Place => ({ id: `in-city-${slug(name)}`, name, type: "city", within, country: "India", lat, lng }),
  ),
  abroad("gb", "United Kingdom", "country", "United Kingdom", 54, -2),
  abroad("gb-city-birmingham", "Birmingham", "city", "United Kingdom", 52.4862, -1.8904, "England"),
  abroad("gb-city-london", "London", "city", "United Kingdom", 51.5072, -0.1276, "England"),
  abroad("us", "United States", "country", "United States", 39.8, -98.6),
  abroad("us-texas", "Texas", "state", "United States", 31, -99, "United States"),
  abroad("ca-city-toronto", "Toronto", "city", "Canada", 43.6532, -79.3832, "Ontario"),
  abroad("ae-city-dubai", "Dubai", "city", "United Arab Emirates", 25.2048, 55.2708, "Dubai"),
  abroad("sg", "Singapore", "country", "Singapore", 1.3521, 103.8198),
];

export function placeLabel(p: Pick<Place, "name" | "within" | "country" | "type">) {
  const parts = [p.name];
  if (p.within && p.within !== p.name && p.within !== p.country) parts.push(p.within);
  if (p.type !== "country") parts.push(p.country);
  return parts.join(", ");
}

export function searchPlaces(text: string, limit = 6): Place[] {
  const s = text.trim().toLowerCase();
  if (s.length < 2) return [];
  const starts = places.filter((p) => p.name.toLowerCase().startsWith(s));
  const contains = places.filter((p) => !p.name.toLowerCase().startsWith(s) && p.name.toLowerCase().includes(s));
  return [...starts, ...contains].slice(0, limit);
}

export const findPlace = (name?: string | null) => (name ? places.find((p) => p.name.toLowerCase() === name.trim().toLowerCase()) : undefined);
export const findCity = (name?: string | null) =>
  name ? (places.find((p) => p.type === "city" && p.name.toLowerCase() === name.trim().toLowerCase()) ?? findPlace(name)) : undefined;
const stateOf = (city: string) => places.find((p) => p.type === "city" && p.name === city)?.within;

type Located = {
  mode: "venue" | "area" | "online";
  city?: string;
  country?: string;
  area?: Pick<Place, "name" | "type" | "country" | "within">;
  distanceKm?: number;
};

/** Does this post happen in (or reach) the chosen place? */
export function matchesPlace(item: Located, place: Place) {
  if (item.mode === "online") return true;
  if (item.mode === "area") {
    const a = item.area;
    if (!a) return true;
    if (a.type === "country") return a.name === place.country;
    if (a.type === "state") return place.name === a.name || place.within === a.name;
    return place.name === a.name || (place.type !== "city" && stateOf(a.name) === place.name);
  }
  if (!item.city) return false;
  if (place.type === "country") return (item.country ?? "India") === place.name;
  if (place.type === "state") return item.city === place.name || stateOf(item.city) === place.name;
  return item.city === place.name || (item.distanceKm !== undefined && item.distanceKm <= 50);
}

const roughly = (a: LatLng, b: LatLng) => (a.lat - b.lat) ** 2 + (a.lng - b.lng) ** 2;

export function nearestCity(at: LatLng): Place {
  const cities = places.filter((p) => p.type === "city");
  return cities.reduce((best, c) => (roughly(c, at) < roughly(best, at) ? c : best), cities[0]);
}

export function sortByNearest<T>(from: LatLng | null, items: T[], where: (item: T) => LatLng | undefined): T[] {
  if (!from) return items;
  const d = (item: T) => {
    const at = where(item);
    return at ? roughly(at, from) : Infinity;
  };
  return [...items].sort((a, b) => {
    const [x, y] = [d(a), d(b)];
    return x === y ? 0 : x - y;
  });
}

export function kmBetween(a: LatLng, b: LatLng) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
